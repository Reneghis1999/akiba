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

    def test_query_count_is_bounded(self):
        api = api_as(self.admin)
        with self.assertNumQueries(7):
            api.get("/api/v1/dashboard/")
