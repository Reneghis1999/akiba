"""Deposits and withdrawals: the only code allowed to change a wallet balance.

Each operation runs in one database transaction:
  1. lock the wallet row (SELECT ... FOR UPDATE) so concurrent operations queue,
  2. replay a previous result if the same Idempotency-Key was already used,
  3. check the business rules against the locked balance,
  4. write the new balance and the transaction record together.
A refused operation raises before anything is written.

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

from .models import Transaction, TransactionType

# Largest value of Wallet.balance (max_digits=14, decimal_places=2).
MAX_BALANCE = Decimal("999999999999.99")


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


def _check_request(transaction_type: str, amount: Decimal) -> None:
    """Rules that do not depend on the wallet."""
    if transaction_type not in TransactionType.values:
        raise BusinessError("Type d'opération inconnu.", code="invalid_type")
    if amount <= 0:
        raise BusinessError("Le montant doit être strictement positif.", code="invalid_amount")
    limit = Decimal(settings.AKIBA_MAX_OPERATION_AMOUNT)
    if amount > limit:
        raise BusinessError(f"Le plafond par opération est de {format_fcfa(limit)}.", code="amount_above_limit")


def _balance_after(wallet: Wallet, transaction_type: str, amount: Decimal) -> Decimal:
    """The only place where a new balance is calculated."""
    if not wallet.client.is_active:
        raise BusinessError("Ce client est désactivé : aucune opération n'est possible.", code="client_inactive")
    if transaction_type == TransactionType.DEPOSIT:
        after = wallet.balance + amount
        if after > MAX_BALANCE:
            raise BusinessError("Ce dépôt dépasserait le solde maximal d'un wallet.", code="amount_too_large")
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


def preview_operation(*, actor: User, client_id: UUID, transaction_type: str, amount: Decimal) -> OperationPreview:
    """What the operation would do right now. Writes nothing and reserves nothing."""
    _check_request(transaction_type, amount)
    client = _get_client(actor, client_id)
    wallet = Wallet.objects.select_related("client").get(client_id=client.pk)
    after = _balance_after(wallet, transaction_type, amount)
    return OperationPreview(client, transaction_type, amount, wallet.balance, after)


def _replay(existing: Transaction, *, wallet_id, transaction_type: str, amount: Decimal) -> OperationResult:
    same = (
        existing.wallet_id == wallet_id
        and existing.transaction_type == transaction_type
        and existing.amount == amount
    )
    if not same:
        raise BusinessError(
            "Cette clé d'idempotence a déjà servi pour une autre opération.",
            code="idempotency_conflict",
            status_code=409,
        )
    return OperationResult(existing, replayed=True)


def perform_operation(
    *,
    actor: User,
    client_id: UUID,
    transaction_type: str,
    amount: Decimal,
    idempotency_key: UUID | None = None,
) -> OperationResult:
    _check_request(transaction_type, amount)
    client = _get_client(actor, client_id)

    try:
        with transaction.atomic():
            # The client row is locked too: a deactivation cannot slip in before the balance is written.
            wallet = (
                Wallet.objects.select_for_update(of=("self", "client")).select_related("client").get(client_id=client.pk)
            )

            if idempotency_key is not None:
                existing = Transaction.objects.filter(performed_by=actor, idempotency_key=idempotency_key).first()
                if existing:
                    return _replay(existing, wallet_id=wallet.pk, transaction_type=transaction_type, amount=amount)

            before = wallet.balance
            after = _balance_after(wallet, transaction_type, amount)
            wallet.balance = after
            wallet.save(update_fields=["balance", "updated_at"])
            record = Transaction.objects.create(
                wallet=wallet,
                performed_by=actor,
                transaction_type=transaction_type,
                amount=amount,
                balance_before=before,
                balance_after=after,
                idempotency_key=idempotency_key,
            )
            return OperationResult(record, replayed=False)
    except IntegrityError:
        # Same key raced on another wallet: the unique constraint stopped the duplicate.
        if idempotency_key is None:
            raise
        existing = Transaction.objects.filter(performed_by=actor, idempotency_key=idempotency_key).first()
        if existing is None:
            raise
        wallet_id = Wallet.objects.values_list("pk", flat=True).get(client_id=client.pk)
        return _replay(existing, wallet_id=wallet_id, transaction_type=transaction_type, amount=amount)
