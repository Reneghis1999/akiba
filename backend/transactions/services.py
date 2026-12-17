"""Deposits and withdrawals: the only code allowed to change a wallet balance.

Each operation runs in one database transaction:
  1. lock the wallet row (SELECT ... FOR UPDATE) so concurrent operations queue,
  2. replay a previous result if the same Idempotency-Key was already used,
  3. check the business rules against the locked balance,
  4. write the new balance and the transaction record together.
A refused operation raises before anything is written.
"""

from dataclasses import dataclass
from decimal import Decimal
from uuid import UUID

from django.conf import settings
from django.db import IntegrityError, transaction
from rest_framework.exceptions import NotFound

from clients.selectors import clients_for
from core.exceptions import BusinessError
from users.models import User
from wallets.models import Wallet

from .models import Transaction, TransactionType


@dataclass(frozen=True)
class OperationResult:
    transaction: Transaction
    replayed: bool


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
    if transaction_type not in TransactionType.values:
        raise BusinessError("Type d'opération inconnu.", code="invalid_type")
    if amount <= 0:
        raise BusinessError("Le montant doit être strictement positif.", code="invalid_amount")
    if amount > Decimal(settings.AKIBA_MAX_OPERATION_AMOUNT):
        raise BusinessError("Montant supérieur au plafond autorisé par opération.", code="amount_above_limit")

    client = clients_for(actor).filter(pk=client_id).first()
    if client is None:
        raise NotFound("Client introuvable.")

    try:
        with transaction.atomic():
            wallet = Wallet.objects.select_for_update().get(client_id=client.pk)

            if idempotency_key is not None:
                existing = Transaction.objects.filter(performed_by=actor, idempotency_key=idempotency_key).first()
                if existing:
                    return _replay(existing, wallet_id=wallet.pk, transaction_type=transaction_type, amount=amount)

            if not client.is_active:
                raise BusinessError("Ce client est désactivé : aucune opération n'est possible.", code="client_inactive")

            before = wallet.balance
            if transaction_type == TransactionType.DEPOSIT:
                after = before + amount
            else:
                after = before - amount
                if after < 0:
                    raise BusinessError(
                        f"Solde insuffisant : {before} FCFA disponibles.", code="insufficient_funds"
                    )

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
