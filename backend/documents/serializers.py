from datetime import timedelta

from rest_framework import serializers

from clients.serializers import ClientSummarySerializer
from core.dates import local_today
from transactions.serializers import TransactionSerializer
from users.serializers import UserSummarySerializer

MAX_PERIOD = timedelta(days=366)


class StatementQuerySerializer(serializers.Serializer):
    date_from = serializers.DateField(help_text="Premier jour inclus (AAAA-MM-JJ, Africa/Lome).")
    date_to = serializers.DateField(help_text="Dernier jour inclus. 366 jours au maximum, jamais dans le futur.")

    def validate(self, attrs):
        if attrs["date_from"] > attrs["date_to"]:
            raise serializers.ValidationError({"date_to": "La fin de période doit suivre le début."})
        if attrs["date_to"] > local_today():
            raise serializers.ValidationError({"date_to": "La période ne peut pas dépasser aujourd'hui."})
        if attrs["date_to"] - attrs["date_from"] >= MAX_PERIOD:
            raise serializers.ValidationError({"date_from": "Un relevé couvre 366 jours au maximum."})
        return attrs


class StatementSerializer(serializers.Serializer):
    client = ClientSummarySerializer()
    wallet = serializers.UUIDField(source="wallet.pk")
    date_from = serializers.DateField()
    date_to = serializers.DateField()
    opening_balance = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_deposits = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_withdrawals = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_transfers_in = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_transfers_out = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_in = serializers.DecimalField(max_digits=16, decimal_places=2, help_text="Dépôts et transferts reçus.")
    total_out = serializers.DecimalField(max_digits=16, decimal_places=2, help_text="Retraits et transferts envoyés.")
    closing_balance = serializers.DecimalField(max_digits=16, decimal_places=2)
    in_count = serializers.IntegerField()
    out_count = serializers.IntegerField()
    count = serializers.IntegerField(help_text="Nombre total d'opérations : la liste est toujours complète.")
    generated_at = serializers.DateTimeField()
    generated_by = UserSummarySerializer()
    transactions = TransactionSerializer(many=True, help_text="De la plus ancienne à la plus récente.")
