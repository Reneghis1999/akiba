import uuid
from decimal import Decimal

from django.db import models


class Wallet(models.Model):
    """One wallet per client. Its balance only changes through transactions.services."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    client = models.OneToOneField("clients.Client", on_delete=models.PROTECT, related_name="wallet")
    balance = models.DecimalField("solde", max_digits=14, decimal_places=2, default=Decimal("0.00"))
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "wallet"
        verbose_name_plural = "wallets"
        constraints = [
            models.CheckConstraint(condition=models.Q(balance__gte=0), name="wallet_balance_non_negative"),
        ]

    def __str__(self):
        return f"Wallet {self.client} — {self.balance} FCFA"
