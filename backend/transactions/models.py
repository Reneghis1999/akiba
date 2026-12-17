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


class ImmutableTransactionError(Exception):
    pass


class TransactionQuerySet(models.QuerySet):
    def update(self, **kwargs):
        raise ImmutableTransactionError("Les transactions enregistrées ne sont pas modifiables.")

    def delete(self):
        raise ImmutableTransactionError("Les transactions enregistrées ne sont pas supprimables.")


class Transaction(models.Model):
    """A completed balance movement. Written once by transactions.services, never changed."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reference = models.CharField("référence", max_length=20, unique=True, default=generate_reference, editable=False)
    wallet = models.ForeignKey("wallets.Wallet", on_delete=models.PROTECT, related_name="transactions")
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="transactions", verbose_name="effectuée par"
    )
    transaction_type = models.CharField("type", max_length=10, choices=TransactionType.choices)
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
                    models.Q(transaction_type="DEPOSIT", balance_after=models.F("balance_before") + models.F("amount"))
                    | models.Q(transaction_type="WITHDRAWAL", balance_after=models.F("balance_before") - models.F("amount"))
                ),
                name="transaction_balance_arithmetic",
            ),
            models.UniqueConstraint(
                fields=["performed_by", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="transaction_idempotency_unique",
            ),
        ]

    def __str__(self):
        return f"{self.reference} {self.transaction_type} {self.amount}"

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ImmutableTransactionError("Les transactions enregistrées ne sont pas modifiables.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ImmutableTransactionError("Les transactions enregistrées ne sont pas supprimables.")
