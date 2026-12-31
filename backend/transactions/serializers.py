from decimal import Decimal

from rest_framework import serializers

from clients.serializers import ClientSummarySerializer
from users.serializers import UserSummarySerializer

from .models import Transaction, TransactionType


class TransactionSerializer(serializers.ModelSerializer):
    client = ClientSummarySerializer(source="wallet.client", read_only=True)
    performed_by = UserSummarySerializer(read_only=True)
    wallet = serializers.UUIDField(source="wallet_id", read_only=True)

    class Meta:
        model = Transaction
        fields = [
            "id", "reference", "transaction_type", "amount", "balance_before", "balance_after",
            "client", "wallet", "performed_by", "created_at",
        ]
        read_only_fields = fields


class OperationSerializer(serializers.Serializer):
    client_id = serializers.UUIDField()
    amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        min_value=Decimal("0.01"),
        error_messages={
            "min_value": "Le montant doit être strictement positif.",
            "invalid": "Montant invalide.",
            "max_decimal_places": "Deux décimales au maximum.",
            "max_digits": "Montant trop élevé.",
        },
    )


class PreviewRequestSerializer(OperationSerializer):
    transaction_type = serializers.ChoiceField(choices=TransactionType.choices)


class OperationPreviewSerializer(serializers.Serializer):
    """Figures of the confirmation screen. Nothing has been recorded."""

    client = ClientSummarySerializer(read_only=True)
    transaction_type = serializers.ChoiceField(choices=TransactionType.choices, read_only=True)
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    balance_before = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    balance_after = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
