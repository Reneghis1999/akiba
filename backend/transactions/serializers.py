from decimal import Decimal

from rest_framework import serializers

from clients.serializers import ClientSummarySerializer
from users.serializers import UserSummarySerializer

from .models import Transaction, TransactionType
from .services import REQUESTED_TYPES


class CounterpartySerializer(serializers.Serializer):
    """The other client of a transfer, who may belong to another agent: a name and the end of the phone number."""

    full_name = serializers.CharField(read_only=True)
    phone_ending = serializers.SerializerMethodField(help_text="Quatre derniers chiffres du téléphone.")

    def get_phone_ending(self, client) -> str:
        return client.phone_number[-4:]


class TransactionSerializer(serializers.ModelSerializer):
    client = ClientSummarySerializer(source="wallet.client", read_only=True)
    performed_by = UserSummarySerializer(read_only=True)
    wallet = serializers.UUIDField(source="wallet_id", read_only=True)
    counterparty = CounterpartySerializer(read_only=True, allow_null=True, help_text="L'autre client, pour un transfert.")

    class Meta:
        model = Transaction
        fields = [
            "id", "reference", "transaction_type", "amount", "balance_before", "balance_after",
            "client", "counterparty", "wallet", "performed_by", "created_at",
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


class TransferSerializer(OperationSerializer):
    recipient_id = serializers.UUIDField(
        help_text="Client qui reçoit l'argent.", error_messages={"required": "Choisissez le bénéficiaire."}
    )


class PreviewRequestSerializer(OperationSerializer):
    transaction_type = serializers.ChoiceField(choices=[(kind.value, kind.label) for kind in REQUESTED_TYPES])
    recipient_id = serializers.UUIDField(required=False, help_text="Obligatoire pour TRANSFER_OUT.")

    def validate(self, attrs):
        if attrs["transaction_type"] == TransactionType.TRANSFER_OUT and "recipient_id" not in attrs:
            raise serializers.ValidationError({"recipient_id": ["Choisissez le bénéficiaire."]})
        return attrs


class OperationPreviewSerializer(serializers.Serializer):
    """Figures of the confirmation screen. Nothing has been recorded."""

    client = ClientSummarySerializer(read_only=True)
    counterparty = CounterpartySerializer(read_only=True, allow_null=True)
    transaction_type = serializers.ChoiceField(choices=TransactionType.choices, read_only=True)
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    balance_before = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    balance_after = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
