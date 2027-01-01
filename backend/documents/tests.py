import csv
import io
from datetime import datetime, timedelta
from decimal import Decimal
from unittest import mock
from zoneinfo import ZoneInfo

from rest_framework.test import APITestCase

from core.dates import local_today
from core.testing import api_as, make_client, make_user
from transactions.models import Transaction
from transactions.services import perform_operation
from users.models import Role

LOME = ZoneInfo("Africa/Lome")


def operate(actor, client, kind, amount, at=None, to=None):
    """Runs the real service, optionally at a past moment."""
    run = lambda: perform_operation(  # noqa: E731
        actor=actor, client_id=client.pk, transaction_type=kind, amount=Decimal(amount),
        recipient_id=to and to.pk,
    ).transaction
    if at is None:
        return run()
    with mock.patch("django.utils.timezone.now", return_value=at):
        return run()


class StatementTests(APITestCase):
    def setUp(self):
        self.agent = make_user(first_name="Kossi", last_name="Agbeko")
        self.holder = make_client(self.agent)
        self.api = api_as(self.agent)
        self.today = local_today()

        def at(days_ago, hour=10):
            day = self.today - timedelta(days=days_ago)
            return datetime(day.year, day.month, day.day, hour, tzinfo=LOME)

        operate(self.agent, self.holder, "DEPOSIT", "50000", at(40))
        operate(self.agent, self.holder, "WITHDRAWAL", "10000", at(35))
        operate(self.agent, self.holder, "DEPOSIT", "100000", at(10))
        operate(self.agent, self.holder, "WITHDRAWAL", "25000", at(5, 23))
        operate(self.agent, self.holder, "DEPOSIT", "500.50", at(2))

    def url(self, suffix="", client=None):
        return f"/api/v1/clients/{(client or self.holder).pk}/statement/{suffix}"

    def period(self, first, last):
        return {"date_from": self.today - timedelta(days=first), "date_to": self.today - timedelta(days=last)}

    def test_balances_and_totals_of_a_period(self):
        res = self.api.get(self.url(), self.period(10, 5))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["opening_balance"], "40000.00")
        self.assertEqual(res.data["total_deposits"], "100000.00")
        self.assertEqual(res.data["total_withdrawals"], "25000.00")
        self.assertEqual(res.data["closing_balance"], "115000.00")
        self.assertEqual((res.data["in_count"], res.data["out_count"], res.data["count"]), (1, 1, 2))
        self.assertEqual([t["amount"] for t in res.data["transactions"]], ["100000.00", "25000.00"])

    def test_transfers_are_part_of_the_balance(self):
        other = make_client(self.agent, first_name="Clémence", last_name="Mensah", balance="3000")
        operate(self.agent, self.holder, "TRANSFER_OUT", "15000", to=other)
        operate(self.agent, other, "TRANSFER_OUT", "2000", to=self.holder)
        data = self.api.get(self.url(), self.period(0, 0)).data
        figures = ("opening_balance", "total_in", "total_transfers_in", "total_out", "total_transfers_out", "closing_balance")
        self.assertEqual([data[f] for f in figures], ["115500.50", "2000.00", "2000.00", "15000.00", "15000.00", "102500.50"])
        text = self.api.get(self.url("csv/"), self.period(0, 0)).content.decode("utf-8-sig")
        self.assertIn(";Transfert à Clémence Mensah;;15000,00;", text)
        self.assertIn(";Transfert de Clémence Mensah;2000,00;;", text)
        self.assertEqual(self.api.get(self.url("pdf/"), self.period(0, 0)).status_code, 200)

    def test_opening_is_zero_before_the_first_operation(self):
        res = self.api.get(self.url(), self.period(60, 0))
        self.assertEqual(res.data["opening_balance"], "0.00")
        self.assertEqual(res.data["closing_balance"], "115500.50")
        self.holder.wallet.refresh_from_db()
        self.assertEqual(Decimal(res.data["closing_balance"]), self.holder.wallet.balance)

    def test_period_without_operation_keeps_the_balance(self):
        res = self.api.get(self.url(), self.period(30, 20))
        self.assertEqual((res.data["opening_balance"], res.data["closing_balance"]), ("40000.00", "40000.00"))
        self.assertEqual(res.data["transactions"], [])

    def test_statement_is_never_paginated(self):
        for _ in range(105):
            operate(self.agent, self.holder, "DEPOSIT", "10")
        res = self.api.get(self.url(), self.period(0, 0))
        self.assertEqual((res.data["count"], len(res.data["transactions"])), (105, 105))

    def test_invalid_periods(self):
        self.assertEqual(self.api.get(self.url()).status_code, 400)
        self.assertIn("date_to", self.api.get(self.url(), self.period(1, 5)).data)
        self.assertIn("date_to", self.api.get(self.url(), self.period(1, -1)).data)
        self.assertIn("date_from", self.api.get(self.url(), self.period(366, 0)).data)
        self.assertEqual(self.api.get(self.url(), self.period(365, 0)).status_code, 200)

    def test_other_agent_cannot_read_it_but_admin_can(self):
        for suffix in ("", "pdf/", "csv/"):
            self.assertEqual(api_as(make_user()).get(self.url(suffix), self.period(9, 0)).status_code, 404)
            self.assertEqual(api_as(make_user(Role.ADMIN)).get(self.url(suffix), self.period(9, 0)).status_code, 200)

    def test_broken_history_is_refused(self):
        # Written outside the service: starts from a balance the previous operation did not leave.
        Transaction.objects.create(
            wallet=self.holder.wallet, performed_by=self.agent, transaction_type="DEPOSIT",
            amount=Decimal("1"), balance_before=Decimal("1"), balance_after=Decimal("2"),
        )
        res = self.api.get(self.url(), self.period(10, 0))
        self.assertEqual((res.status_code, res.data["code"]), (409, "statement_inconsistent"))

    def test_csv_export(self):
        res = self.api.get(self.url("csv/"), self.period(10, 0))
        self.assertEqual(res["Content-Type"], "text/csv; charset=utf-8")
        self.assertIn("attachment", res["Content-Disposition"])
        text = res.content.decode("utf-8-sig")
        rows = list(csv.reader(io.StringIO(text), delimiter=";"))
        self.assertIn(["Solde d'ouverture", "40000,00"], rows)
        self.assertIn(["Solde de clôture", "115500,50"], rows)
        header = next(i for i, row in enumerate(rows) if row[:1] == ["Date"])
        self.assertEqual(len(rows) - header - 1, 3)
        self.assertEqual(rows[header + 1][4:8], ["100000,00", "", "40000,00", "140000,00"])

    def test_csv_neutralises_formulas(self):
        holder = make_client(self.agent, first_name="=HYPERLINK(1)")
        text = self.api.get(self.url("csv/", holder), self.period(1, 0)).content.decode("utf-8-sig")
        self.assertIn("'=HYPERLINK(1)", text)

    def test_pdf_export(self):
        for _ in range(60):
            operate(self.agent, self.holder, "DEPOSIT", "10")
        res = self.api.get(self.url("pdf/"), self.period(60, 0))
        self.assertEqual(res["Content-Type"], "application/pdf")
        self.assertTrue(res.content.startswith(b"%PDF-"))
        self.assertEqual(res.content.count(b"/Type /Page\n"), 2)


class ReceiptTests(APITestCase):
    def setUp(self):
        self.agent = make_user()
        self.holder = make_client(self.agent, first_name="Kɔmla", last_name="<b>Ɖogbe</b> & Fils")
        self.record = operate(self.agent, self.holder, "DEPOSIT", "100000")

    def url(self, record=None):
        return f"/api/v1/transactions/{(record or self.record).pk}/receipt/"

    def test_receipt_of_deposit_and_withdrawal(self):
        withdrawal = operate(self.agent, self.holder, "WITHDRAWAL", "25000")
        for record in (self.record, withdrawal):
            res = api_as(self.agent).get(self.url(record))
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res["Content-Type"], "application/pdf")
            self.assertIn(record.reference, res["Content-Disposition"])
            self.assertTrue(res.content.startswith(b"%PDF-"))

    def test_each_client_of_a_transfer_has_their_own_receipt(self):
        other = make_client(make_user())
        sent = operate(self.agent, self.holder, "TRANSFER_OUT", "25000", to=other)
        received = Transaction.objects.get(reference=sent.reference, transaction_type="TRANSFER_IN")
        self.assertEqual(api_as(self.agent).get(self.url(sent)).status_code, 200)
        self.assertEqual(api_as(other.created_by).get(self.url(received)).status_code, 200)
        self.assertEqual(api_as(self.agent).get(self.url(received)).status_code, 404)

    def test_only_for_a_recorded_transaction_in_scope(self):
        self.assertEqual(api_as(make_user()).get(self.url()).status_code, 404)
        self.assertEqual(self.client.get(self.url()).status_code, 401)
        missing = "/api/v1/transactions/00000000-0000-4000-8000-000000000000/receipt/"
        self.assertEqual(api_as(self.agent).get(missing).status_code, 404)

    def test_names_outside_plex_use_the_fallback_font(self):
        from documents import pdf

        pdf._register_fonts()
        self.assertEqual(pdf._font_for("Afi Mensah", pdf.SANS), pdf.SANS)
        self.assertEqual(pdf._font_for("Kɔmla", pdf.SANS), pdf.FALLBACK)
