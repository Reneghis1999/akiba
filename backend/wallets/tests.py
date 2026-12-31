from decimal import Decimal

from django.db import IntegrityError, transaction
from rest_framework.test import APITestCase

from core.testing import api_as, make_client, make_user
from wallets.models import Wallet


class WalletTests(APITestCase):
    def setUp(self):
        self.agent = make_user()
        self.other = make_user()

    def test_one_wallet_per_client_created_automatically(self):
        client = make_client(self.agent)
        self.assertEqual(Wallet.objects.filter(client=client).count(), 1)
        self.assertEqual(client.wallet.balance, Decimal("0.00"))
        with self.assertRaises(IntegrityError), transaction.atomic():
            Wallet.objects.create(client=client)

    def test_database_refuses_negative_balance(self):
        client = make_client(self.agent)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Wallet.objects.filter(pk=client.wallet.pk).update(balance=Decimal("-1"))

    def test_wallets_are_read_only_and_scoped(self):
        mine = make_client(self.agent, balance="700")
        make_client(self.other)
        api = api_as(self.agent)
        res = api.get("/api/v1/wallets/")
        self.assertEqual(res.data["count"], 1)
        self.assertEqual(res.data["results"][0]["balance"], "700.00")
        wallet_url = f"/api/v1/wallets/{mine.wallet.pk}/"
        self.assertEqual(api.patch(wallet_url, {"balance": "999999"}, format="json").status_code, 405)
        self.assertEqual(api.post("/api/v1/wallets/", {"balance": "1"}, format="json").status_code, 405)

    def test_search_by_full_name(self):
        agent = make_user()
        wallet = make_client(agent, first_name="Yawa", last_name="Tchalla").wallet
        make_client(agent, first_name="Yawa", last_name="Lawson")
        res = api_as(agent).get("/api/v1/wallets/", {"search": "yawa tchalla"})
        self.assertEqual([w["id"] for w in res.data["results"]], [str(wallet.pk)])
