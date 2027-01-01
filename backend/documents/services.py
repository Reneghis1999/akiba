"""Account statements. Every figure is read from recorded transactions."""

import csv
import io
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal

from django.utils import timezone

from clients.models import Client
from core.dates import day_bounds
from core.exceptions import BusinessError
from transactions.models import Transaction, TransactionType
from users.models import User
from wallets.models import Wallet

ZERO = Decimal("0.00")


@dataclass(frozen=True)
class Statement:
    client: Client
    wallet: Wallet
    date_from: date
    date_to: date
    opening_balance: Decimal
    total_deposits: Decimal
    total_withdrawals: Decimal
    total_transfers_in: Decimal
    total_transfers_out: Decimal
    closing_balance: Decimal
    in_count: int
    out_count: int
    transactions: list[Transaction]
    generated_at: datetime
    generated_by: User

    @property
    def count(self) -> int:
        return len(self.transactions)

    @property
    def total_in(self) -> Decimal:
        return self.total_deposits + self.total_transfers_in

    @property
    def total_out(self) -> Decimal:
        return self.total_withdrawals + self.total_transfers_out

    @property
    def filename(self) -> str:
        return f"releve-{str(self.wallet.pk)[:8]}-{self.date_from}-{self.date_to}"


def build_statement(*, client: Client, generated_by: User, date_from: date, date_to: date) -> Statement:
    """All the operations of the period, inclusive of both days (Africa/Lome).

    The opening balance is the one written on the last operation before the period
    (zero if there is none). Each operation must start from the balance the previous
    one ended with: if the chain is broken, no statement is issued.
    """
    wallet = client.wallet
    start, _ = day_bounds(date_from)
    _, end = day_bounds(date_to)
    history = Transaction.objects.filter(wallet=wallet).select_related(
        "performed_by", "wallet__client", "counterparty_wallet__client"
    )

    previous = history.filter(created_at__lt=start).order_by("-created_at").first()
    opening = previous.balance_after if previous else ZERO
    records = list(history.filter(created_at__gte=start, created_at__lt=end).order_by("created_at"))

    totals = dict.fromkeys(TransactionType.values, ZERO)
    running = opening
    for record in records:
        if record.balance_before != running:
            raise BusinessError(
                f"Relevé non émis : l'historique est incohérent à partir de {record.reference}.",
                code="statement_inconsistent",
                status_code=409,
            )
        running = record.balance_after
        totals[record.transaction_type] += record.amount

    return Statement(
        client=client,
        wallet=wallet,
        date_from=date_from,
        date_to=date_to,
        opening_balance=opening,
        total_deposits=totals[TransactionType.DEPOSIT],
        total_withdrawals=totals[TransactionType.WITHDRAWAL],
        total_transfers_in=totals[TransactionType.TRANSFER_IN],
        total_transfers_out=totals[TransactionType.TRANSFER_OUT],
        closing_balance=running,
        in_count=sum(record.is_money_in for record in records),
        out_count=sum(not record.is_money_in for record in records),
        transactions=records,
        generated_at=timezone.now(),
        generated_by=generated_by,
    )


def _text(value: str) -> str:
    """Neutralises spreadsheet formulas: a client named ``=1+1`` stays text."""
    return f"'{value}" if value[:1] in {"=", "+", "-", "@", "\t", "\r"} else value


def _number(value: Decimal) -> str:
    return f"{value:.2f}".replace(".", ",")


def statement_csv(statement: Statement) -> str:
    """Semicolons and decimal commas, as French spreadsheets expect."""
    out = io.StringIO()
    writer = csv.writer(out, delimiter=";", lineterminator="\r\n")
    client = statement.client
    writer.writerows([
        ["Relevé de compte AKIBA"],
        ["Client", _text(client.full_name)],
        ["Téléphone", _text(client.phone_number)],
        ["Wallet", str(statement.wallet.pk)],
        ["Du", statement.date_from.strftime("%d/%m/%Y")],
        ["Au", statement.date_to.strftime("%d/%m/%Y")],
        ["Solde d'ouverture", _number(statement.opening_balance)],
        ["Total des dépôts", _number(statement.total_deposits)],
        ["Total des transferts reçus", _number(statement.total_transfers_in)],
        ["Total des retraits", _number(statement.total_withdrawals)],
        ["Total des transferts envoyés", _number(statement.total_transfers_out)],
        ["Solde de clôture", _number(statement.closing_balance)],
        ["Nombre d'opérations", statement.count],
        [],
        ["Date", "Heure", "Référence", "Opération", "Entrée", "Sortie", "Solde avant", "Solde après", "Agent"],
    ])
    for record in statement.transactions:
        at = timezone.localtime(record.created_at)
        amount = _number(record.amount)
        writer.writerow([
            at.strftime("%d/%m/%Y"),
            at.strftime("%H:%M:%S"),
            record.reference,
            _text(record.description),
            amount if record.is_money_in else "",
            "" if record.is_money_in else amount,
            _number(record.balance_before),
            _number(record.balance_after),
            _text(record.performed_by.get_full_name()),
        ])
    return out.getvalue()
