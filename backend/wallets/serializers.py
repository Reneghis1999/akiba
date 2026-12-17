from rest_framework import serializers

from clients.serializers import ClientSummarySerializer

from .models import Wallet


class WalletSerializer(serializers.ModelSerializer):
    client = ClientSummarySerializer(read_only=True)

    class Meta:
        model = Wallet
        fields = ["id", "client", "balance", "created_at", "updated_at"]
        read_only_fields = fields
