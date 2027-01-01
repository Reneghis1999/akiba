from rest_framework import serializers

from clients.serializers import ClientSerializer
from transactions.serializers import TransactionSerializer


def money(**kwargs):
    return serializers.DecimalField(max_digits=16, decimal_places=2, **kwargs)


class DailyActivitySerializer(serializers.Serializer):
    date = serializers.DateField()
    deposits = money()
    withdrawals = money()
    transfers = money()
    count = serializers.IntegerField()


class DashboardSerializer(serializers.Serializer):
    """Shape of ``GET /dashboard/``."""

    scope = serializers.ChoiceField(choices=["global", "agent"])
    generated_at = serializers.DateTimeField()
    business_date = serializers.DateField(help_text="Jour comptable, Africa/Lome.")
    total_clients = serializers.IntegerField()
    active_clients = serializers.IntegerField()
    total_wallets = serializers.IntegerField()
    total_balance = money()
    total_transactions = serializers.IntegerField()
    total_deposits = money()
    total_withdrawals = money()
    total_transfers = money()
    today_opening_balance = money(
        help_text="Total des wallets à minuit. Ouverture + dépôts − retraits + transferts nets = total_balance."
    )
    today_deposits = money()
    today_withdrawals = money()
    today_deposits_count = serializers.IntegerField()
    today_withdrawals_count = serializers.IntegerField()
    today_net_transfers = money(
        help_text="Reçus moins envoyés. Zéro pour ADMIN ; pour un agent, l'effet des transferts avec les clients d'autres agents."
    )
    today_transactions = serializers.IntegerField()
    daily_activity = DailyActivitySerializer(many=True, help_text="14 derniers jours, du plus ancien au plus récent.")
    recent_clients = ClientSerializer(many=True)
    recent_transactions = TransactionSerializer(many=True)


class AgentActivitySerializer(serializers.Serializer):
    """Shape of ``GET /users/{id}/activity/``."""

    user_id = serializers.UUIDField()
    clients_created = serializers.IntegerField()
    transactions_count = serializers.IntegerField()
    deposits_count = serializers.IntegerField()
    withdrawals_count = serializers.IntegerField()
    transfers_count = serializers.IntegerField()
    deposits_total = money()
    withdrawals_total = money()
    transfers_total = money()
    today_transactions = serializers.IntegerField()
    today_deposits = money()
    today_withdrawals = money()
    today_transfers = money()
    last_transaction_at = serializers.DateTimeField(allow_null=True)
    last_login = serializers.DateTimeField(allow_null=True)
    daily_activity = DailyActivitySerializer(many=True)
