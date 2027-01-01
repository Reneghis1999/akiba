import secrets
import uuid

from django.conf import settings
from django.db import models

REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I


def generate_reference() -> str:
    return "AKB-" + "".join(secrets.choice(REFERENCE_ALPHABET) for _ in range(10))


class TransactionType(models.TextChoices):
    DEPOSIT = "DEPOSIT", "Dépôt"
    WITHDRAWAL = "WITHDRAWAL", "Retrait"
    TRANSFER_OUT = "TRANSFER_OUT", "Transfert envoyé"
    TRANSFER_IN = "TRANSFER_IN", "Transfert reçu"


MONEY_IN = (TransactionType.DEPOSIT, TransactionType.TRANSFER_IN)
MONEY_OUT = (TransactionType.WITHDRAWAL, TransactionType.TRANSFER_OUT)
TRANSFERS = (TransactionType.TRANSFER_OUT, TransactionType.TRANSFER_IN)


class ImmutableTransactionError(Exception):
    pass


class TransactionQuerySet(models.QuerySet):
    def update(self, **kwargs):
        raise ImmutableTransactionError("Les transactions enregistrées ne sont pas modifiables.")

    def delete(self):
        raise ImmutableTransactionError("Les transactions enregistrées ne sont pas supprimables.")


class Transaction(models.Model):
    """A completed balance movement. Written once by transactions.services, never changed.

    A transfer between two clients is two movements, one per wallet, that share one
    reference: PostgreSQL refuses to record either of them without the other.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reference = models.CharField("référence", max_length=20, default=generate_reference, editable=False)
    wallet = models.ForeignKey("wallets.Wallet", on_delete=models.PROTECT, related_name="transactions")
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="transactions", verbose_name="effectuée par"
    )
    transaction_type = models.CharField("type", max_length=12, choices=TransactionType.choices)
    counterparty_wallet = models.ForeignKey(
        "wallets.Wallet", on_delete=models.PROTECT, related_name="+", null=True, blank=True,
        verbose_name="autre wallet du transfert",
    )
    amount = models.DecimalField("montant", max_digits=14, decimal_places=2)
    balance_before = models.DecimalField("solde avant", max_digits=14, decimal_places=2)
    balance_after = models.DecimalField("solde après", max_digits=14, decimal_places=2)
    idempotency_key = models.UUIDField("clé d'idempotence", null=True, blank=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    objects = TransactionQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "transaction"
        verbose_name_plural = "transactions"
        indexes = [
            models.Index(fields=["wallet", "-created_at"]),
            models.Index(fields=["performed_by", "-created_at"]),
            models.Index(fields=["transaction_type", "-created_at"]),
        ]
        constraints = [
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="transaction_amount_positive"),
            models.CheckConstraint(condition=models.Q(balance_after__gte=0), name="transaction_balance_after_non_negative"),
            models.CheckConstraint(
                condition=(
                    models.Q(transaction_type__in=MONEY_IN, balance_after=models.F("balance_before") + models.F("amount"))
                    | models.Q(transaction_type__in=MONEY_OUT, balance_after=models.F("balance_before") - models.F("amount"))
                ),
                name="transaction_balance_arithmetic",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(transaction_type__in=TRANSFERS, counterparty_wallet__isnull=False)
                    & ~models.Q(counterparty_wallet=models.F("wallet"))
                )
                | (~models.Q(transaction_type__in=TRANSFERS) & models.Q(counterparty_wallet__isnull=True)),
                name="transaction_counterparty_only_for_transfers",
            ),
            # One reference per operation; the received side of a transfer carries the reference of the sent side.
            models.UniqueConstraint(
                fields=["reference"],
                condition=~models.Q(transaction_type="TRANSFER_IN"),
                name="transaction_reference_unique",
            ),
            models.UniqueConstraint(
                fields=["reference"],
                condition=models.Q(transaction_type="TRANSFER_IN"),
                name="transaction_received_reference_unique",
            ),
            models.UniqueConstraint(
                fields=["performed_by", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="transaction_idempotency_unique",
            ),
        ]

    def __str__(self):
        return f"{self.reference} {self.transaction_type} {self.amount}"

    @property
    def is_money_in(self) -> bool:
        return self.transaction_type in MONEY_IN

    @property
    def counterparty(self):
        """The other client of a transfer."""
        return self.counterparty_wallet.client if self.counterparty_wallet_id else None

    @property
    def description(self) -> str:
        """ "Dépôt", "Retrait", "Transfert à Afi Mensah" or "Transfert de Kodjo Ade"."""
        if self.transaction_type not in TRANSFERS:
            return self.get_transaction_type_display()
        return f"Transfert {'de' if self.is_money_in else 'à'} {self.counterparty.full_name}"

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ImmutableTransactionError("Les transactions enregistrées ne sont pas modifiables.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ImmutableTransactionError("Les transactions enregistrées ne sont pas supprimables.")
