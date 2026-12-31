from rest_framework.test import APITestCase

from core.testing import api_as, client_payload, make_client, make_user
from users.models import Role


class ClientTests(APITestCase):
    def setUp(self):
        self.admin = make_user(role=Role.ADMIN)
        self.agent = make_user()
        self.other = make_user()

    def test_create_client_opens_wallet_at_zero(self):
        res = api_as(self.agent).post("/api/v1/clients/", client_payload(phone_number="+228 90 11 22 33"), format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["phone_number"], "+22890112233")
        self.assertEqual(res.data["wallet"]["balance"], "0.00")
        self.assertEqual(res.data["created_by"]["id"], str(self.agent.pk))

    def test_email_is_optional(self):
        res = api_as(self.agent).post("/api/v1/clients/", client_payload(email=""), format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertIsNone(res.data["email"])

    def test_phone_and_document_are_unique(self):
        api = api_as(self.agent)
        first = client_payload()
        api.post("/api/v1/clients/", first, format="json")
        dup_phone = api.post("/api/v1/clients/", client_payload(phone_number=first["phone_number"]), format="json")
        self.assertEqual(dup_phone.status_code, 400)
        self.assertIn("phone_number", dup_phone.data)
        dup_doc = api.post(
            "/api/v1/clients/", client_payload(identity_document_number=first["identity_document_number"].lower()), format="json"
        )
        self.assertEqual(dup_doc.status_code, 400)
        self.assertIn("identity_document_number", dup_doc.data)

    def test_validation_errors(self):
        res = api_as(self.agent).post(
            "/api/v1/clients/", client_payload(phone_number="abc", birth_date="2999-01-01", gender="X"), format="json"
        )
        self.assertEqual(res.status_code, 400)
        self.assertTrue({"phone_number", "birth_date", "gender"} <= set(res.data))

    def test_agent_only_sees_own_clients(self):
        mine = make_client(self.agent)
        theirs = make_client(self.other)
        api = api_as(self.agent)
        ids = [c["id"] for c in api.get("/api/v1/clients/").data["results"]]
        self.assertEqual(ids, [str(mine.pk)])
        self.assertEqual(api.get(f"/api/v1/clients/{theirs.pk}/").status_code, 404)
        self.assertEqual(api.patch(f"/api/v1/clients/{theirs.pk}/", {"address": "x"}, format="json").status_code, 404)

    def test_admin_sees_everyone_and_filters_by_agent(self):
        make_client(self.agent)
        make_client(self.other)
        api = api_as(self.admin)
        self.assertEqual(api.get("/api/v1/clients/").data["count"], 2)
        self.assertEqual(api.get(f"/api/v1/clients/?created_by={self.other.pk}").data["count"], 1)

    def test_search_and_status_filter(self):
        target = make_client(self.agent, first_name="Kodjo", last_name="Amouzou")
        make_client(self.agent)
        api = api_as(self.agent)
        res = api.get("/api/v1/clients/?search=kodjo amou")
        self.assertEqual([c["id"] for c in res.data["results"]], [str(target.pk)])
        api.patch(f"/api/v1/clients/{target.pk}/", {"is_active": False}, format="json")
        self.assertEqual(api.get("/api/v1/clients/?is_active=false").data["count"], 1)

    def test_malformed_agent_filter_is_a_400(self):
        res = api_as(make_user(Role.ADMIN)).get("/api/v1/clients/", {"created_by": "foo"})
        self.assertEqual(res.status_code, 400)
        self.assertIn("created_by", res.data)

    def test_update_contact_details(self):
        client = make_client(self.agent)
        res = api_as(self.agent).patch(f"/api/v1/clients/{client.pk}/", {"address": "Kara", "email": None}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["address"], "Kara")

    def test_protected_identity_fields_cannot_change(self):
        client = make_client(self.agent)
        res = api_as(self.agent).patch(
            f"/api/v1/clients/{client.pk}/", {"identity_document_number": "NEW123", "birth_date": "1980-01-01"}, format="json"
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("identity_document_number", res.data)
        client.refresh_from_db()
        self.assertNotEqual(client.identity_document_number, "NEW123")

    def test_client_wallet_endpoint(self):
        client = make_client(self.agent, balance="1500")
        res = api_as(self.agent).get(f"/api/v1/clients/{client.pk}/wallet/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["balance"], "1500.00")

    def test_no_delete(self):
        client = make_client(self.agent)
        self.assertEqual(api_as(self.admin).delete(f"/api/v1/clients/{client.pk}/").status_code, 405)
