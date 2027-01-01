from django.core.cache import cache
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


class RecipientTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.agent = make_user()
        self.sender = make_client(self.agent, first_name="Ghislain", last_name="Ade", balance="5000")
        self.mine = make_client(self.agent, first_name="Clémence", last_name="Mensah", phone_number="90111213")
        self.theirs = make_client(make_user(), first_name="Clémence", last_name="Lawson", phone_number="+22893445566", balance="777")

    def find(self, text, user=None):
        res = api_as(user or self.agent).get(f"/api/v1/clients/{self.sender.pk}/recipients/", {"search": text})
        self.assertEqual(res.status_code, 200, res.data)
        return [found["full_name"] for found in res.data]

    def test_name_finds_own_clients_only(self):
        self.assertEqual(self.find("clémence"), ["Clémence Mensah"])
        self.assertEqual(self.find("ghislain"), [])  # nobody sends money to themselves
        self.assertEqual(self.find(" "), [])
        self.assertEqual(self.find("clémence", make_user(Role.ADMIN)), ["Clémence Lawson", "Clémence Mensah"])

    def test_complete_number_finds_any_client_however_it_was_written(self):
        for text in ("93 44 55 66", "+228 93 44 55 66", "0022893445566", "228-93-44-55-66"):
            self.assertEqual(self.find(text), ["Clémence Lawson"], text)
        self.assertEqual(self.find("+22890111213"), ["Clémence Mensah"])
        for partial in ("93 44 55 6", "445566", "+228"):
            self.assertEqual(self.find(partial), [], partial)

    def test_never_shows_a_balance_or_a_file(self):
        found = api_as(self.agent).get(f"/api/v1/clients/{self.sender.pk}/recipients/?search=93445566").data[0]
        self.assertEqual(set(found), {"id", "full_name", "phone_number", "is_active"})

    def test_only_for_a_client_of_the_agent(self):
        url = f"/api/v1/clients/{self.theirs.pk}/recipients/?search=90111213"
        self.assertEqual(api_as(self.agent).get(url).status_code, 404)

    def test_numbers_cannot_be_tried_in_a_row(self):
        for number in range(30):
            self.find(f"900000{number:02d}")
        url = f"/api/v1/clients/{self.sender.pk}/recipients/"
        self.assertEqual(api_as(self.agent).get(url, {"search": "93445566"}).status_code, 429)
        self.assertEqual(self.find("mensah"), ["Clémence Mensah"])  # names are still searchable
