"""Operational statistics. All "today" figures use the Africa/Lome calendar day."""

from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, DecimalField, Max, Q, Sum, Value
from django.db.models.functions import Coalesce, TruncDate
from django.utils import timezone

from clients.models import Client
from clients.serializers import ClientSerializer
from core.dates import day_bounds, local_today
from transactions.models import Transaction, TransactionType
from transactions.serializers import TransactionSerializer
from users.models import User
from wallets.models import Wallet

ZERO = Value(Decimal("0.00"), output_field=DecimalField(max_digits=16, decimal_places=2))
DEPOSIT = Q(transaction_type=TransactionType.DEPOSIT)
WITHDRAWAL = Q(transaction_type=TransactionType.WITHDRAWAL)
SENT = Q(transaction_type=TransactionType.TRANSFER_OUT)
RECEIVED = Q(transaction_type=TransactionType.TRANSFER_IN)
CHART_DAYS = 14


def _money(value) -> str:
    return f"{(value or Decimal('0')):.2f}"


def one_row_each(user: User | None = None) -> Q:
    """Counts a transfer once: its sent side, or its received side when the sender is outside ``user``'s portfolio."""
    if user is None or user.is_admin:
        return ~RECEIVED
    return ~RECEIVED | ~Q(counterparty_wallet__client__created_by=user)


def _flows(qs, once: Q, extra: Q = Q()) -> dict:
    return qs.aggregate(
        deposits=Coalesce(Sum("amount", filter=DEPOSIT & extra), ZERO),
        withdrawals=Coalesce(Sum("amount", filter=WITHDRAWAL & extra), ZERO),
        deposits_count=Count("id", filter=DEPOSIT & extra),
        withdrawals_count=Count("id", filter=WITHDRAWAL & extra),
        transfers=Coalesce(Sum("amount", filter=(SENT | RECEIVED) & once & extra), ZERO),
        transfers_count=Count("id", filter=(SENT | RECEIVED) & once & extra),
        sent=Coalesce(Sum("amount", filter=SENT & extra), ZERO),
        received=Coalesce(Sum("amount", filter=RECEIVED & extra), ZERO),
        count=Count("id", filter=once & extra),
    )


def scoped_querysets(user: User):
    clients = Client.objects.all()
    wallets = Wallet.objects.all()
    transactions = Transaction.objects.all()
    if not user.is_admin:
        clients = clients.filter(created_by=user)
        wallets = wallets.filter(client__created_by=user)
        transactions = transactions.filter(wallet__client__created_by=user)
    return clients, wallets, transactions


def daily_series(transactions, once: Q, days: int = CHART_DAYS) -> list[dict]:
    today = local_today()
    first = today - timedelta(days=days - 1)
    start, _ = day_bounds(first)
    rows = (
        transactions.filter(created_at__gte=start)
        .annotate(day=TruncDate("created_at", tzinfo=timezone.get_current_timezone()))
        .values("day")
        .annotate(
            deposits=Coalesce(Sum("amount", filter=DEPOSIT), ZERO),
            withdrawals=Coalesce(Sum("amount", filter=WITHDRAWAL), ZERO),
            transfers=Coalesce(Sum("amount", filter=(SENT | RECEIVED) & once), ZERO),
            count=Count("id", filter=once),
        )
    )
    by_day = {row["day"]: row for row in rows}
    series = []
    for offset in range(days):
        day = first + timedelta(days=offset)
        row = by_day.get(day, {})
        series.append({
            "date": day.isoformat(),
            "deposits": _money(row.get("deposits")),
            "withdrawals": _money(row.get("withdrawals")),
            "transfers": _money(row.get("transfers")),
            "count": row.get("count", 0),
        })
    return series


def dashboard_for(user: User) -> dict:
    clients, wallets, transactions = scoped_querysets(user)
    once = one_row_each(user)
    today_start, today_end = day_bounds(local_today())
    today = Q(created_at__gte=today_start, created_at__lt=today_end)

    client_stats = clients.aggregate(total=Count("id"), active=Count("id", filter=Q(is_active=True)))
    wallet_stats = wallets.aggregate(total=Count("id"), balance=Coalesce(Sum("balance"), ZERO))
    totals = _flows(transactions, once)
    day = _flows(transactions, once, today)

    # Transfers only move the total of a portfolio when the other client belongs to another agent.
    net_transfers = day["received"] - day["sent"]
    # What the wallets held at midnight: today's movements taken back from the current balance.
    opening_balance = wallet_stats["balance"] - day["deposits"] + day["withdrawals"] - net_transfers

    recent_clients = clients.select_related("created_by", "wallet").order_by("-created_at")[:5]
    recent_transactions = transactions.select_related(
        "wallet__client", "counterparty_wallet__client", "performed_by"
    ).order_by("-created_at")[:8]

    return {
        "scope": "global" if user.is_admin else "agent",
        "generated_at": timezone.now().isoformat(),
        "business_date": local_today().isoformat(),
        "total_clients": client_stats["total"],
        "active_clients": client_stats["active"],
        "total_wallets": wallet_stats["total"],
        "total_balance": _money(wallet_stats["balance"]),
        "total_transactions": totals["count"],
        "total_deposits": _money(totals["deposits"]),
        "total_withdrawals": _money(totals["withdrawals"]),
        "total_transfers": _money(totals["transfers"]),
        "today_opening_balance": _money(opening_balance),
        "today_deposits": _money(day["deposits"]),
        "today_withdrawals": _money(day["withdrawals"]),
        "today_deposits_count": day["deposits_count"],
        "today_withdrawals_count": day["withdrawals_count"],
        "today_net_transfers": _money(net_transfers),
        "today_transactions": day["count"],
        "daily_activity": daily_series(transactions, once),
        "recent_clients": ClientSerializer(recent_clients, many=True).data,
        "recent_transactions": TransactionSerializer(recent_transactions, many=True).data,
    }


def agent_activity(user: User) -> dict:
    """What an operator did: clients registered and operations performed."""
    performed = Transaction.objects.filter(performed_by=user)
    today_start, today_end = day_bounds(local_today())
    once = one_row_each()
    totals = _flows(performed, once)
    day = _flows(performed, once, Q(created_at__gte=today_start, created_at__lt=today_end))
    last = performed.aggregate(last=Max("created_at"))["last"]
    return {
        "user_id": str(user.pk),
        "clients_created": Client.objects.filter(created_by=user).count(),
        "transactions_count": totals["count"],
        "deposits_count": totals["deposits_count"],
        "withdrawals_count": totals["withdrawals_count"],
        "transfers_count": totals["transfers_count"],
        "deposits_total": _money(totals["deposits"]),
        "withdrawals_total": _money(totals["withdrawals"]),
        "transfers_total": _money(totals["transfers"]),
        "today_transactions": day["count"],
        "today_deposits": _money(day["deposits"]),
        "today_withdrawals": _money(day["withdrawals"]),
        "today_transfers": _money(day["transfers"]),
        "last_transaction_at": last.isoformat() if last else None,
        "last_login": user.last_login.isoformat() if user.last_login else None,
        "daily_activity": daily_series(performed, once),
    }
