from datetime import timedelta
from decimal import Decimal
from unittest import mock

from django.utils import timezone
from rest_framework.test import APITestCase

from core.testing import api_as, make_client, make_user
from transactions.services import perform_operation
from users.models import Role


class DashboardTests(APITestCase):
    def setUp(self):
        self.admin = make_user(role=Role.ADMIN)
        self.agent = make_user()
        self.other = make_user()
        c1 = make_client(self.agent, balance="1000")
        make_client(self.other, balance="5000")
        perform_operation(actor=self.agent, client_id=c1.pk, transaction_type="WITHDRAWAL", amount=Decimal("250"))

    def test_requires_auth(self):
        self.assertEqual(self.client.get("/api/v1/dashboard/").status_code, 401)

    def test_admin_sees_global_figures(self):
        data = api_as(self.admin).get("/api/v1/dashboard/").data
        self.assertEqual(data["scope"], "global")
        self.assertEqual(data["total_clients"], 2)
        self.assertEqual(data["total_wallets"], 2)
        self.assertEqual(data["total_balance"], "5750.00")
        self.assertEqual(data["total_transactions"], 3)
        self.assertEqual(data["today_deposits"], "6000.00")
        self.assertEqual(data["today_withdrawals"], "250.00")
        self.assertEqual(len(data["recent_transactions"]), 3)
        self.assertEqual(len(data["daily_activity"]), 14)
        self.assertEqual(data["daily_activity"][-1]["count"], 3)

    def test_agent_sees_own_portfolio_only(self):
        data = api_as(self.agent).get("/api/v1/dashboard/").data
        self.assertEqual(data["scope"], "agent")
        self.assertEqual(data["total_clients"], 1)
        self.assertEqual(data["total_balance"], "750.00")
        self.assertEqual(data["today_deposits"], "1000.00")
        self.assertEqual(data["total_transactions"], 2)

    def test_day_opens_with_the_balance_of_the_previous_evening(self):
        agent = make_user()
        holder = make_client(agent)
        yesterday = timezone.now() - timedelta(days=1)
        with mock.patch("django.utils.timezone.now", return_value=yesterday):
            perform_operation(actor=agent, client_id=holder.pk, transaction_type="DEPOSIT", amount=Decimal("40000"))
        perform_operation(actor=agent, client_id=holder.pk, transaction_type="DEPOSIT", amount=Decimal("5000"))
        perform_operation(actor=agent, client_id=holder.pk, transaction_type="WITHDRAWAL", amount=Decimal("1500"))
        data = api_as(agent).get("/api/v1/dashboard/").data
        self.assertEqual(
            [data[k] for k in ("today_opening_balance", "today_deposits", "today_withdrawals", "total_balance")],
            ["40000.00", "5000.00", "1500.00", "43500.00"],
        )

    def test_transfers_are_counted_once_and_keep_the_day_balanced(self):
        mine, mine_too = (make_client(self.agent, balance="10000") for _ in range(2))
        theirs = make_client(self.other, balance="10000")

        def send(actor, sender, recipient, amount):
            perform_operation(
                actor=actor, client_id=sender.pk, recipient_id=recipient.pk, transaction_type="TRANSFER_OUT", amount=Decimal(amount)
            )

        before = api_as(self.admin).get("/api/v1/dashboard/").data
        send(self.agent, mine, mine_too, "1000")  # inside one portfolio
        send(self.agent, mine, theirs, "4000")  # leaves it
        send(self.other, theirs, mine, "500")  # enters it

        after = api_as(self.admin).get("/api/v1/dashboard/").data
        for unchanged in ("total_balance", "today_deposits", "today_withdrawals", "today_opening_balance"):
            self.assertEqual(after[unchanged], before[unchanged], unchanged)
        self.assertEqual((after["today_net_transfers"], after["total_transfers"]), ("0.00", "5500.00"))
        self.assertEqual(after["total_transactions"], before["total_transactions"] + 3)

        data = api_as(self.agent).get("/api/v1/dashboard/").data
        self.assertEqual((data["today_net_transfers"], data["total_transfers"]), ("-3500.00", "5500.00"))
        self.assertEqual((data["today_opening_balance"], data["total_balance"]), ("0.00", "17250.00"))
        self.assertEqual((data["daily_activity"][-1]["transfers"], data["daily_activity"][-1]["count"]), ("5500.00", 7))

        activity = api_as(self.admin).get(f"/api/v1/users/{self.agent.pk}/activity/").data
        self.assertEqual((activity["transfers_count"], activity["transfers_total"]), (2, "5000.00"))

    def test_query_count_is_bounded(self):
        api = api_as(self.admin)
        with self.assertNumQueries(7):
            api.get("/api/v1/dashboard/")
