import threading
import uuid
from datetime import datetime, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.db import DatabaseError, connection
from django.db.transaction import atomic
from django.test import TransactionTestCase
from rest_framework.test import APITestCase

from core.exceptions import BusinessError
from core.testing import api_as, make_client, make_user
from transactions.models import ImmutableTransactionError, Transaction
from transactions.services import perform_operation
from users.models import Role


class OperationTests(APITestCase):
    def setUp(self):
        self.agent = make_user()
        self.client_obj = make_client(self.agent)
        self.api = api_as(self.agent)

    def post(self, kind, amount, key=None, client_id=None):
        headers = {"HTTP_IDEMPOTENCY_KEY": key} if key else {}
        return self.api.post(
            f"/api/v1/transactions/{kind}/",
            {"client_id": str(client_id or self.client_obj.pk), "amount": amount},
            format="json",
            **headers,
        )

    def balance(self):
        self.client_obj.wallet.refresh_from_db()
        return self.client_obj.wallet.balance

    def test_deposit_updates_balance_and_records_trace(self):
        res = self.post("deposit", "50000")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["transaction_type"], "DEPOSIT")
        self.assertEqual(res.data["balance_before"], "0.00")
        self.assertEqual(res.data["balance_after"], "50000.00")
        self.assertTrue(res.data["reference"].startswith("AKB-"))
        self.assertEqual(res.data["client"]["id"], str(self.client_obj.pk))
        self.assertEqual(res.data["performed_by"]["id"], str(self.agent.pk))
        self.assertEqual(self.balance(), Decimal("50000"))

    def test_withdrawal(self):
        self.post("deposit", "50000")
        res = self.post("withdraw", "25000")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["balance_after"], "25000.00")
        self.assertEqual(self.balance(), Decimal("25000"))

    def test_insufficient_funds_changes_nothing(self):
        self.post("deposit", "1000")
        res = self.post("withdraw", "1000.01")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["code"], "insufficient_funds")
        self.assertEqual(self.balance(), Decimal("1000"))
        self.assertEqual(Transaction.objects.count(), 1)

    def test_amount_must_be_strictly_positive_decimal(self):
        for amount in ["0", "-5", "abc", "10.001"]:
            res = self.post("deposit", amount)
            self.assertEqual(res.status_code, 400, amount)
            self.assertIn("amount", res.data)
        self.assertEqual(Transaction.objects.count(), 0)

    def test_amount_above_limit(self):
        res = self.post("deposit", "10000000.01")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["code"], "amount_above_limit")

    def test_inactive_client_is_refused(self):
        self.client_obj.is_active = False
        self.client_obj.save()
        res = self.post("deposit", "100")
        self.assertEqual(res.data["code"], "client_inactive")
        self.assertEqual(self.balance(), 0)

    def test_agent_cannot_operate_on_other_portfolio(self):
        foreign = make_client(make_user())
        self.assertEqual(self.post("deposit", "100", client_id=foreign.pk).status_code, 404)

    def test_idempotency_key_replays_instead_of_duplicating(self):
        key = str(uuid.uuid4())
        first = self.post("deposit", "5000", key=key)
        second = self.post("deposit", "5000", key=key)
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(second["Idempotent-Replayed"], "true")
        self.assertEqual(first.data["id"], second.data["id"])
        self.assertEqual(self.balance(), Decimal("5000"))
        self.assertEqual(Transaction.objects.count(), 1)

    def test_idempotency_key_reused_for_other_operation_conflicts(self):
        key = str(uuid.uuid4())
        self.post("deposit", "5000", key=key)
        res = self.post("deposit", "6000", key=key)
        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data["code"], "idempotency_conflict")

    def test_transactions_are_immutable(self):
        self.post("deposit", "100")
        tx = Transaction.objects.get()
        tx.amount = Decimal("1")
        with self.assertRaises(ImmutableTransactionError):
            tx.save()
        with self.assertRaises(ImmutableTransactionError):
            tx.delete()
        with self.assertRaises(ImmutableTransactionError):
            Transaction.objects.all().update(amount=1)
        tx_url = f"/api/v1/transactions/{tx.pk}/"
        self.assertEqual(self.api.patch(tx_url, {"amount": "1"}, format="json").status_code, 405)
        self.assertEqual(self.api.delete(tx_url).status_code, 405)

    def test_balance_trace_is_continuous(self):
        for kind, amount in [("deposit", "1000"), ("withdraw", "300"), ("deposit", "50.50"), ("withdraw", "750.50")]:
            self.post(kind, amount)
        txs = list(Transaction.objects.order_by("created_at"))
        for prev, nxt in zip(txs, txs[1:]):
            self.assertEqual(prev.balance_after, nxt.balance_before)
        self.assertEqual(txs[-1].balance_after, self.balance())
        self.assertEqual(self.balance(), Decimal("0"))


class PreviewTests(APITestCase):
    def setUp(self):
        self.agent = make_user()
        self.holder = make_client(self.agent, balance=Decimal("75000"))
        self.api = api_as(self.agent)

    def preview(self, kind, amount, api=None):
        body = {"client_id": str(self.holder.pk), "transaction_type": kind, "amount": amount}
        return (api or self.api).post("/api/v1/transactions/preview/", body, format="json")

    def test_returns_server_figures_and_writes_nothing(self):
        before = Transaction.objects.count()
        res = self.preview("WITHDRAWAL", "25000")
        self.assertEqual(res.status_code, 200)
        self.assertEqual((res.data["balance_before"], res.data["balance_after"]), ("75000.00", "50000.00"))
        self.assertEqual(self.preview("DEPOSIT", "0.50").data["balance_after"], "75000.50")
        self.assertEqual(Transaction.objects.count(), before)
        self.holder.wallet.refresh_from_db()
        self.assertEqual(self.holder.wallet.balance, Decimal("75000.00"))

    def test_applies_the_same_rules_as_the_operation(self):
        res = self.preview("WITHDRAWAL", "75000.01")
        self.assertEqual((res.status_code, res.data["code"]), (400, "insufficient_funds"))
        self.assertEqual(res.data["detail"], "Solde insuffisant : 75\u00a0000\u00a0FCFA disponibles.")
        self.assertEqual(self.preview("DEPOSIT", "10000001").data["code"], "amount_above_limit")
        self.assertEqual(self.preview("TRANSFER", "10").status_code, 400)
        self.assertEqual(self.preview("DEPOSIT", "10", api_as(make_user())).status_code, 404)
        self.holder.is_active = False
        self.holder.save()
        self.assertEqual(self.preview("DEPOSIT", "10").data["code"], "client_inactive")


class TransferTests(APITestCase):
    def setUp(self):
        self.agent = make_user()
        self.api = api_as(self.agent)
        self.sender = make_client(self.agent, balance="50000", first_name="Ghislain", last_name="Ade")
        self.recipient = make_client(self.agent, balance="1000", first_name="Clémence", last_name="Mensah", phone_number="+22890111213")

    def transfer(self, amount="20000", *, key=None, api=None, **body):
        payload = {"client_id": str(self.sender.pk), "recipient_id": str(self.recipient.pk), "amount": amount, **body}
        headers = {"HTTP_IDEMPOTENCY_KEY": key} if key else {}
        return (api or self.api).post("/api/v1/transactions/transfer/", payload, format="json", **headers)

    def balances(self):
        return tuple(type(c).objects.get(pk=c.pk).wallet.balance for c in (self.sender, self.recipient))

    def test_moves_the_money_and_records_both_sides_under_one_reference(self):
        res = self.transfer()
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["transaction_type"], "TRANSFER_OUT")
        self.assertEqual(res.data["client"]["full_name"], "Ghislain Ade")
        self.assertEqual(res.data["counterparty"], {"full_name": "Clémence Mensah", "phone_ending": "1213"})
        self.assertEqual((res.data["balance_before"], res.data["balance_after"]), ("50000.00", "30000.00"))
        self.assertEqual(self.balances(), (Decimal("30000"), Decimal("21000")))

        sent, received = Transaction.objects.filter(reference=res.data["reference"]).order_by("created_at")
        self.assertEqual((sent.transaction_type, received.transaction_type), ("TRANSFER_OUT", "TRANSFER_IN"))
        self.assertEqual((received.balance_before, received.balance_after), (Decimal("1000"), Decimal("21000")))
        self.assertEqual((sent.description, received.description), ("Transfert à Clémence Mensah", "Transfert de Ghislain Ade"))
        self.assertEqual({sent.performed_by, received.performed_by}, {self.agent})

    def test_refusals_change_nothing(self):
        def refused(code, status=400, **kwargs):
            res = self.transfer(**kwargs)
            self.assertEqual((res.status_code, res.data.get("code")), (status, code), res.data)

        recorded = Transaction.objects.count()
        refused("insufficient_funds", amount="50000.01")
        refused("amount_above_limit", amount="10000001")
        refused("same_client", recipient_id=str(self.sender.pk))
        self.assertEqual(self.transfer(recipient_id=str(uuid.uuid4())).status_code, 404)
        self.assertIn("recipient_id", self.transfer(recipient_id="").data)
        self.assertIn("amount", self.transfer(amount="0").data)
        for closed, code in ((self.recipient, "recipient_inactive"), (self.sender, "client_inactive")):
            closed.is_active = False
            closed.save()
            refused(code)
        self.assertEqual(self.balances(), (Decimal("50000"), Decimal("1000")))
        self.assertEqual(Transaction.objects.count(), recorded)

    def test_money_is_not_taken_when_the_recipient_cannot_hold_it(self):
        wallet = self.recipient.wallet
        wallet.balance = Decimal("999999999999.00")
        wallet.save()
        self.assertEqual(self.transfer().data["code"], "amount_too_large")
        self.assertEqual(self.balances()[0], Decimal("50000"))

    def test_same_key_never_sends_twice(self):
        key = str(uuid.uuid4())
        first, second = self.transfer(key=key), self.transfer(key=key)
        self.assertEqual((first.status_code, second.status_code), (201, 200))
        self.assertEqual(first.data["id"], second.data["id"])
        self.assertEqual(self.balances(), (Decimal("30000"), Decimal("21000")))
        other = make_client(self.agent)
        self.assertEqual(self.transfer(key=key, recipient_id=str(other.pk)).data["code"], "idempotency_conflict")

    def test_preview_applies_the_same_rules_and_writes_nothing(self):
        def preview(**body):
            payload = {"client_id": str(self.sender.pk), "transaction_type": "TRANSFER_OUT", "amount": "20000", **body}
            return self.api.post("/api/v1/transactions/preview/", payload, format="json")

        res = preview(recipient_id=str(self.recipient.pk))
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["counterparty"]["full_name"], "Clémence Mensah")
        self.assertEqual(res.data["balance_after"], "30000.00")
        self.assertIn("recipient_id", preview().data)
        self.assertEqual(preview(recipient_id=str(self.recipient.pk), transaction_type="TRANSFER_IN").status_code, 400)
        self.recipient.is_active = False
        self.recipient.save()
        self.assertEqual(preview(recipient_id=str(self.recipient.pk)).data["code"], "recipient_inactive")
        self.assertEqual(self.balances(), (Decimal("50000"), Decimal("1000")))

    def test_sending_to_the_client_of_another_agent(self):
        colleague = make_user()
        theirs = make_client(colleague, first_name="Afi", last_name="Lawson")
        res = self.transfer(recipient_id=str(theirs.pk))
        self.assertEqual(res.status_code, 201, res.data)
        # Each agent sees their own client's side, and only that one.
        mine = self.api.get(f"/api/v1/transactions/?search={res.data['reference']}").data["results"]
        seen = api_as(colleague).get("/api/v1/transactions/?type=TRANSFER").data["results"]
        self.assertEqual([t["transaction_type"] for t in mine], ["TRANSFER_OUT"])
        self.assertEqual([t["transaction_type"] for t in seen], ["TRANSFER_IN"])
        self.assertEqual(seen[0]["counterparty"]["full_name"], "Ghislain Ade")
        # Receiving money gives no right over the sender.
        back = self.transfer(api=api_as(colleague))
        self.assertEqual(back.status_code, 404)

    def test_history_filter_and_search_by_the_other_client(self):
        self.transfer()
        results = self.api.get("/api/v1/transactions/", {"type": "TRANSFER"}).data
        self.assertEqual(results["count"], 2)
        found = self.api.get("/api/v1/transactions/", {"search": "clémence", "client": str(self.sender.pk)}).data["results"]
        self.assertEqual([t["transaction_type"] for t in found], ["TRANSFER_OUT"])


class DatabaseGuaranteeTests(APITestCase):
    """What PostgreSQL refuses even when Django is bypassed."""

    def setUp(self):
        self.record = perform_operation(
            actor=(agent := make_user()), client_id=make_client(agent).pk, transaction_type="DEPOSIT", amount=Decimal("500")
        ).transaction

    def refused(self, sql):
        with self.assertRaises(DatabaseError), atomic(), connection.cursor() as cursor:
            cursor.execute(sql, [str(self.record.pk)])

    def test_raw_sql_cannot_rewrite_or_delete_history(self):
        self.refused("UPDATE transactions_transaction SET amount = 1, balance_after = 1 WHERE id = %s")
        self.refused("DELETE FROM transactions_transaction WHERE id = %s")
        self.assertEqual(Transaction.objects.get(pk=self.record.pk).amount, Decimal("500.00"))

    def test_half_a_transfer_is_refused(self):
        other = make_client(self.record.performed_by)
        with self.assertRaises(DatabaseError), atomic(), connection.cursor() as cursor:
            Transaction.objects.create(
                wallet=self.record.wallet, counterparty_wallet=other.wallet, performed_by=self.record.performed_by,
                transaction_type="TRANSFER_OUT", amount=10, balance_before=500, balance_after=490,
            )
            cursor.execute("SET CONSTRAINTS ALL IMMEDIATE")  # what a commit does

    def test_only_a_transfer_names_another_wallet(self):
        fields = {"performed_by": self.record.performed_by, "wallet": self.record.wallet, "amount": 10, "balance_before": 500}
        for wrong in (
            {"transaction_type": "TRANSFER_OUT", "balance_after": 490},
            {"transaction_type": "TRANSFER_OUT", "balance_after": 490, "counterparty_wallet": self.record.wallet},
            {"transaction_type": "DEPOSIT", "balance_after": 510, "counterparty_wallet": self.record.wallet},
        ):
            with self.subTest(wrong), self.assertRaises(DatabaseError), atomic():
                Transaction.objects.create(**fields, **wrong)


class HistoryTests(APITestCase):
    def setUp(self):
        self.admin = make_user(role=Role.ADMIN)
        self.agent = make_user()
        self.other = make_user()
        self.c1 = make_client(self.agent, first_name="Kodjo", balance="1000")
        self.c2 = make_client(self.other, balance="2000")
        perform_operation(actor=self.agent, client_id=self.c1.pk, transaction_type="WITHDRAWAL", amount=Decimal("200"))

    def test_agent_history_is_scoped(self):
        res = api_as(self.agent).get("/api/v1/transactions/")
        self.assertEqual(res.data["count"], 2)
        foreign = Transaction.objects.filter(wallet__client=self.c2).first()
        self.assertEqual(api_as(self.agent).get(f"/api/v1/transactions/{foreign.pk}/").status_code, 404)

    def test_admin_filters(self):
        api = api_as(self.admin)
        self.assertEqual(api.get("/api/v1/transactions/").data["count"], 3)
        self.assertEqual(api.get("/api/v1/transactions/?type=WITHDRAWAL").data["count"], 1)
        self.assertEqual(api.get(f"/api/v1/transactions/?client={self.c2.pk}").data["count"], 1)
        self.assertEqual(api.get(f"/api/v1/transactions/?performed_by={self.agent.pk}").data["count"], 2)
        self.assertEqual(api.get("/api/v1/transactions/?search=kodjo").data["count"], 2)
        ref = Transaction.objects.filter(wallet__client=self.c2).first().reference
        self.assertEqual(api.get(f"/api/v1/transactions/?search={ref.lower()}").data["count"], 1)

    def test_search_by_full_name_and_spaced_phone(self):
        holder = make_client(self.agent, balance=Decimal("10"), first_name="Yawa", last_name="Tchalla", phone_number="+22890111213")
        for text in ("Yawa Tchalla", "tchalla yawa", "90 11 12 13", "+228 90-11-12-13"):
            res = self.api_search(text)
            self.assertEqual([t["client"]["id"] for t in res.data["results"]], [str(holder.pk)], text)

    def api_search(self, text):
        return api_as(self.agent).get("/api/v1/transactions/", {"search": text})

    def test_agent_cannot_filter_by_other_agent(self):
        res = api_as(self.agent).get(f"/api/v1/transactions/?performed_by={self.other.pk}")
        self.assertEqual(res.data["count"], 2)  # filter ignored, scope kept

    def test_period_filter_uses_lome_calendar(self):
        api = api_as(self.admin)
        today = datetime.now(ZoneInfo("Africa/Lome")).date()
        self.assertEqual(api.get(f"/api/v1/transactions/?created_after={today}&created_before={today}").data["count"], 3)
        yesterday = today - timedelta(days=1)
        self.assertEqual(api.get(f"/api/v1/transactions/?created_before={yesterday}").data["count"], 0)
        self.assertEqual(api.get("/api/v1/transactions/?created_after=12-2026").status_code, 400)


class ConcurrencyTests(TransactionTestCase):
    """Real parallel database sessions hitting the same wallet."""

    def setUp(self):
        self.agent = make_user()
        self.client_obj = make_client(self.agent, balance="100")

    def _run_parallel(self, worker, count):
        barrier = threading.Barrier(count)
        results = []

        def run():
            try:
                barrier.wait()
                results.append(worker())
            except BusinessError as exc:
                results.append(exc.get_codes())
            finally:
                connection.close()

        threads = [threading.Thread(target=run) for _ in range(count)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        return results

    def test_parallel_withdrawals_never_overdraw(self):
        results = self._run_parallel(
            lambda: perform_operation(
                actor=self.agent, client_id=self.client_obj.pk, transaction_type="WITHDRAWAL", amount=Decimal("30")
            ),
            8,
        )
        successes = [r for r in results if not isinstance(r, str)]
        refused = [r for r in results if r == "insufficient_funds"]
        self.assertEqual(len(successes), 3)
        self.assertEqual(len(refused), 5)
        self.client_obj.wallet.refresh_from_db()
        self.assertEqual(self.client_obj.wallet.balance, Decimal("10"))
        self.assertEqual(Transaction.objects.filter(transaction_type="WITHDRAWAL").count(), 3)

    def test_parallel_deposits_are_all_counted(self):
        self._run_parallel(
            lambda: perform_operation(
                actor=self.agent, client_id=self.client_obj.pk, transaction_type="DEPOSIT", amount=Decimal("10")
            ),
            10,
        )
        self.client_obj.wallet.refresh_from_db()
        self.assertEqual(self.client_obj.wallet.balance, Decimal("200"))

    def test_parallel_double_submit_with_same_key_creates_one_transaction(self):
        key = uuid.uuid4()
        results = self._run_parallel(
            lambda: perform_operation(
                actor=self.agent, client_id=self.client_obj.pk, transaction_type="DEPOSIT",
                amount=Decimal("50"), idempotency_key=key,
            ),
            6,
        )
        self.assertEqual(sum(1 for r in results if not r.replayed), 1)
        self.assertEqual(len({r.transaction.pk for r in results}), 1)
        self.client_obj.wallet.refresh_from_db()
        self.assertEqual(self.client_obj.wallet.balance, Decimal("150"))

    def test_opposite_transfers_in_parallel_neither_block_nor_lose_money(self):
        other = make_client(self.agent, balance="100")
        pairs = [(self.client_obj, other), (other, self.client_obj)] * 5
        turns = iter(pairs)
        results = self._run_parallel(
            lambda: perform_operation(
                actor=self.agent, client_id=(pair := next(turns))[0].pk, recipient_id=pair[1].pk,
                transaction_type="TRANSFER_OUT", amount=Decimal("10"),
            ),
            len(pairs),
        )
        self.assertEqual(sum(not isinstance(r, str) for r in results), 10)
        balances = [type(c).objects.get(pk=c.pk).wallet.balance for c in (self.client_obj, other)]
        self.assertEqual(balances, [Decimal("100"), Decimal("100")])

    def test_parallel_transfers_never_overdraw(self):
        other = make_client(self.agent)
        results = self._run_parallel(
            lambda: perform_operation(
                actor=self.agent, client_id=self.client_obj.pk, recipient_id=other.pk,
                transaction_type="TRANSFER_OUT", amount=Decimal("30"),
            ),
            8,
        )
        self.assertEqual(results.count("insufficient_funds"), 5)
        balances = [type(c).objects.get(pk=c.pk).wallet.balance for c in (self.client_obj, other)]
        self.assertEqual(balances, [Decimal("10"), Decimal("90")])
