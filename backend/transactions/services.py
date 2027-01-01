"""Deposits, withdrawals and transfers: the only code allowed to change a wallet balance.

Each operation runs in one database transaction:
  1. lock the wallet row (SELECT ... FOR UPDATE) so concurrent operations queue,
  2. replay a previous result if the same Idempotency-Key was already used,
  3. check the business rules against the locked balance,
  4. write the new balance and the transaction record together.
A refused operation raises before anything is written.

A transfer is the same operation on two wallets: both are locked, checked and
written in that one database transaction, so the money is never in between.

``preview_operation`` applies the same rules without locking or writing, so the
recap shown to the operator always comes from the server.
"""

from dataclasses import dataclass
from decimal import Decimal
from uuid import UUID

from django.conf import settings
from django.db import IntegrityError, transaction
from rest_framework.exceptions import NotFound

from clients.models import Client
from clients.selectors import clients_for
from core.exceptions import BusinessError
from core.money import format_fcfa
from users.models import User
from wallets.models import Wallet

from .models import MONEY_IN, Transaction, TransactionType

# Largest value of Wallet.balance (max_digits=14, decimal_places=2).
MAX_BALANCE = Decimal("999999999999.99")

# What an operator can ask for. The received side of a transfer is only ever written with the sent side.
REQUESTED_TYPES = (TransactionType.DEPOSIT, TransactionType.WITHDRAWAL, TransactionType.TRANSFER_OUT)


@dataclass(frozen=True)
class OperationResult:
    transaction: Transaction
    replayed: bool


@dataclass(frozen=True)
class OperationPreview:
    client: Client
    transaction_type: str
    amount: Decimal
    balance_before: Decimal
    balance_after: Decimal
    counterparty: Client | None = None


def _check_request(transaction_type: str, amount: Decimal) -> None:
    """Rules that do not depend on the wallet."""
    if transaction_type not in REQUESTED_TYPES:
        raise BusinessError("Type d'opération inconnu.", code="invalid_type")
    if amount <= 0:
        raise BusinessError("Le montant doit être strictement positif.", code="invalid_amount")
    limit = Decimal(settings.AKIBA_MAX_OPERATION_AMOUNT)
    if amount > limit:
        raise BusinessError(f"Le plafond par opération est de {format_fcfa(limit)}.", code="amount_above_limit")


def _balance_after(wallet: Wallet, transaction_type: str, amount: Decimal) -> Decimal:
    """The only place where a new balance is calculated."""
    received = transaction_type == TransactionType.TRANSFER_IN
    if not wallet.client.is_active:
        if received:
            raise BusinessError("Le bénéficiaire est désactivé : le transfert est impossible.", code="recipient_inactive")
        raise BusinessError("Ce client est désactivé : aucune opération n'est possible.", code="client_inactive")
    if transaction_type in MONEY_IN:
        after = wallet.balance + amount
        if after > MAX_BALANCE:
            what = "transfert" if received else "dépôt"
            raise BusinessError(f"Ce {what} dépasserait le solde maximal d'un wallet.", code="amount_too_large")
        return after
    if amount > wallet.balance:
        raise BusinessError(
            f"Solde insuffisant : {format_fcfa(wallet.balance)} disponibles.", code="insufficient_funds"
        )
    return wallet.balance - amount


def _get_client(actor: User, client_id: UUID) -> Client:
    client = clients_for(actor).filter(pk=client_id).first()
    if client is None:
        raise NotFound("Client introuvable.")
    return client


def _get_recipient(client: Client, transaction_type: str, recipient_id: UUID | None) -> Client | None:
    """Any AKIBA client may receive a transfer, whoever registered them."""
    if transaction_type != TransactionType.TRANSFER_OUT:
        return None
    if recipient_id == client.pk:
        raise BusinessError("Le bénéficiaire doit être un autre client.", code="same_client")
    recipient = Client.objects.filter(pk=recipient_id).first()
    if recipient is None:
        raise NotFound("Bénéficiaire introuvable.")
    return recipient


def preview_operation(
    *, actor: User, client_id: UUID, transaction_type: str, amount: Decimal, recipient_id: UUID | None = None
) -> OperationPreview:
    """What the operation would do right now. Writes nothing and reserves nothing."""
    _check_request(transaction_type, amount)
    client = _get_client(actor, client_id)
    recipient = _get_recipient(client, transaction_type, recipient_id)
    wallets = Wallet.objects.select_related("client")
    wallet = wallets.get(client_id=client.pk)
    after = _balance_after(wallet, transaction_type, amount)
    if recipient:
        _balance_after(wallets.get(client_id=recipient.pk), TransactionType.TRANSFER_IN, amount)
    return OperationPreview(client, transaction_type, amount, wallet.balance, after, recipient)


def _already_recorded(actor: User, key: UUID | None, request: dict) -> OperationResult | None:
    """The result of an earlier submission of the same request, if there is one."""
    existing = key and Transaction.objects.filter(performed_by=actor, idempotency_key=key).first()
    if not existing:
        return None
    if any(getattr(existing, field) != value for field, value in request.items()):
        raise BusinessError(
            "Cette clé d'idempotence a déjà servi pour une autre opération.",
            code="idempotency_conflict",
            status_code=409,
        )
    return OperationResult(existing, replayed=True)


def _write(wallet: Wallet, *, transaction_type: str, amount: Decimal, after: Decimal, **fields) -> Transaction:
    """New balance and record of one wallet. Only called with the wallet locked."""
    before = wallet.balance
    wallet.balance = after
    wallet.save(update_fields=["balance", "updated_at"])
    return Transaction.objects.create(
        wallet=wallet,
        transaction_type=transaction_type,
        amount=amount,
        balance_before=before,
        balance_after=after,
        **fields,
    )


def perform_operation(
    *,
    actor: User,
    client_id: UUID,
    transaction_type: str,
    amount: Decimal,
    recipient_id: UUID | None = None,
    idempotency_key: UUID | None = None,
) -> OperationResult:
    """Records the operation. For a transfer, the result is the sender's side."""
    _check_request(transaction_type, amount)
    client = _get_client(actor, client_id)
    recipient = _get_recipient(client, transaction_type, recipient_id)
    client_ids = [client.pk, recipient.pk] if recipient else [client.pk]
    wallet_ids = dict(Wallet.objects.filter(client_id__in=client_ids).values_list("client_id", "pk"))
    request = {
        "wallet_id": wallet_ids[client.pk],
        "transaction_type": transaction_type,
        "amount": amount,
        "counterparty_wallet_id": wallet_ids[recipient.pk] if recipient else None,
    }

    try:
        with transaction.atomic():
            # The client rows are locked too: a deactivation cannot slip in before the balance is written.
            # Always in the order of the wallet ids: two opposite transfers queue instead of blocking each other.
            locked = {
                wallet.client_id: wallet
                for wallet in Wallet.objects.select_for_update(of=("self", "client"))
                .select_related("client")
                .filter(client_id__in=client_ids)
                .order_by("pk")
            }
            if previous := _already_recorded(actor, idempotency_key, request):
                return previous

            wallet = locked[client.pk]
            after = _balance_after(wallet, transaction_type, amount)
            if not recipient:
                record = _write(
                    wallet, transaction_type=transaction_type, amount=amount, after=after,
                    performed_by=actor, idempotency_key=idempotency_key,
                )
                return OperationResult(record, replayed=False)

            other = locked[recipient.pk]
            other_after = _balance_after(other, TransactionType.TRANSFER_IN, amount)
            record = _write(
                wallet, transaction_type=transaction_type, amount=amount, after=after,
                performed_by=actor, idempotency_key=idempotency_key, counterparty_wallet=other,
            )
            _write(
                other, transaction_type=TransactionType.TRANSFER_IN, amount=amount, after=other_after,
                performed_by=actor, reference=record.reference, counterparty_wallet=wallet,
            )
            return OperationResult(record, replayed=False)
    except IntegrityError:
        # Same key raced on another wallet: the unique constraint stopped the duplicate.
        if previous := _already_recorded(actor, idempotency_key, request):
            return previous
        raise
