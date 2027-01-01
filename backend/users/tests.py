from django.core.cache import cache
from rest_framework.test import APITestCase

from core.testing import PASSWORD, api_as, make_client, make_user
from users.models import Role


class AuthTests(APITestCase):
    def setUp(self):
        self.agent = make_user(email="agent@akiba.test")

    def login(self, email="agent@akiba.test", password=PASSWORD):
        return self.client.post("/api/v1/auth/login/", {"email": email, "password": password}, format="json")

    def test_login_returns_tokens_and_user(self):
        res = self.login(email="AGENT@akiba.test ")
        self.assertEqual(res.status_code, 200)
        self.assertIn("access", res.data)
        self.assertIn("refresh", res.data)
        self.assertEqual(res.data["user"]["role"], "AGENT")
        self.assertNotIn("password", res.data["user"])

    def test_wrong_password_is_rejected_with_generic_message(self):
        res = self.login(password="nope")
        self.assertEqual(res.status_code, 401)
        self.assertIn("incorrect", res.data["detail"])

    def test_inactive_user_cannot_login(self):
        self.agent.is_active = False
        self.agent.save()
        self.assertEqual(self.login().status_code, 401)

    def test_me_requires_authentication(self):
        self.assertEqual(self.client.get("/api/v1/auth/me/").status_code, 401)

    def test_me_with_bearer_token(self):
        access = self.login().data["access"]
        res = self.client.get("/api/v1/auth/me/", HTTP_AUTHORIZATION=f"Bearer {access}")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["email"], "agent@akiba.test")
        self.assertTrue(res.data["is_active"])

    def test_me_is_read_only(self):
        res = api_as(self.agent).patch("/api/v1/auth/me/", {"first_name": "X"}, format="json")
        self.assertEqual(res.status_code, 405)

    def test_refresh_rotates_and_blacklists_old_token(self):
        refresh = self.login().data["refresh"]
        first = self.client.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertEqual(first.status_code, 200)
        self.assertIn("refresh", first.data)
        again = self.client.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertEqual(again.status_code, 401)

    def test_logout_blacklists_refresh_token(self):
        refresh = self.login().data["refresh"]
        self.assertEqual(self.client.post("/api/v1/auth/logout/", {"refresh": refresh}, format="json").status_code, 204)
        res = self.client.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertEqual(res.status_code, 401)

    def test_deactivated_user_cannot_refresh(self):
        refresh = self.login().data["refresh"]
        self.agent.is_active = False
        self.agent.save()
        res = self.client.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertEqual(res.status_code, 401)

    def test_deactivated_user_access_token_stops_working(self):
        access = self.login().data["access"]
        self.agent.is_active = False
        self.agent.save()
        res = self.client.get("/api/v1/auth/me/", HTTP_AUTHORIZATION=f"Bearer {access}")
        self.assertEqual(res.status_code, 401)


class LoginThrottleTests(APITestCase):
    def setUp(self):
        cache.clear()

    def attempt(self, email, password="wrong"):
        return self.client.post("/api/v1/auth/login/", {"email": email, "password": password}, format="json").status_code

    def test_limit_is_per_account_not_shared_by_the_staff(self):
        target, colleague = make_user(), make_user()
        self.assertEqual([self.attempt(target.email) for _ in range(11)], [401] * 10 + [429])
        self.assertEqual(self.attempt(target.email.upper()), 429)
        self.assertEqual(self.attempt(colleague.email, PASSWORD), 200)

    def test_wide_limit_stops_password_spraying(self):
        codes = [self.attempt(f"unknown{i}@akiba.test") for i in range(61)]
        self.assertEqual((codes[59], codes[60]), (401, 429))


class AgentAdministrationTests(APITestCase):
    def setUp(self):
        self.admin = make_user(role=Role.ADMIN)
        self.agent = make_user()

    def test_agent_cannot_access_users(self):
        api = api_as(self.agent)
        self.assertEqual(api.get("/api/v1/users/").status_code, 403)
        self.assertEqual(api.post("/api/v1/users/", {}, format="json").status_code, 403)

    def test_admin_lists_and_filters(self):
        res = api_as(self.admin).get("/api/v1/users/?role=AGENT")
        self.assertEqual(res.status_code, 200)
        self.assertEqual([u["id"] for u in res.data["results"]], [str(self.agent.pk)])

    def test_admin_creates_agent_who_can_login(self):
        payload = {"email": "New.Agent@akiba.test", "first_name": "Kossi", "last_name": "Agbo", "password": "Solide-Mot-2026"}
        res = api_as(self.admin).post("/api/v1/users/", payload, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["role"], "AGENT")
        self.assertEqual(res.data["email"], "new.agent@akiba.test")
        login = self.client.post("/api/v1/auth/login/", {"email": "new.agent@akiba.test", "password": "Solide-Mot-2026"}, format="json")
        self.assertEqual(login.status_code, 200)

    def test_weak_password_and_duplicate_email_are_rejected(self):
        api = api_as(self.admin)
        weak = api.post("/api/v1/users/", {"email": "a@akiba.test", "first_name": "A", "last_name": "B", "password": "123"}, format="json")
        self.assertEqual(weak.status_code, 400)
        self.assertIn("password", weak.data)
        dup = api.post("/api/v1/users/", {"email": self.agent.email, "first_name": "A", "last_name": "B", "password": "Solide-Mot-2026"}, format="json")
        self.assertEqual(dup.status_code, 400)
        self.assertIn("email", dup.data)

    def test_admin_edits_name_and_email_but_not_role(self):
        agent, other = make_user(), make_user()
        url = f"/api/v1/users/{agent.pk}/"
        res = api_as(self.admin).patch(url, {"first_name": "Edem", "email": "Edem@Akiba.TG", "role": "ADMIN"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual((res.data["first_name"], res.data["email"], res.data["role"]), ("Edem", "edem@akiba.tg", "AGENT"))
        self.assertIn("email", api_as(self.admin).patch(url, {"email": other.email.upper()}, format="json").data)

    def test_deactivate_and_reactivate(self):
        api = api_as(self.admin)
        res = api.post(f"/api/v1/users/{self.agent.pk}/deactivate/")
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.data["is_active"])
        res = api.post(f"/api/v1/users/{self.agent.pk}/activate/")
        self.assertTrue(res.data["is_active"])

    def test_admin_cannot_deactivate_self(self):
        res = api_as(self.admin).post(f"/api/v1/users/{self.admin.pk}/deactivate/")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["code"], "self_deactivation")

    def test_admin_resets_a_forgotten_password(self):
        sign_in = lambda password: self.client.post("/api/v1/auth/login/", {"email": self.agent.email, "password": password}, format="json")
        open_session = sign_in(PASSWORD).data
        url = f"/api/v1/users/{self.agent.pk}/password/"
        res = api_as(self.admin).post(url, {"password": "Nouveau-Mot-2027"}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertNotIn("password", res.data)
        self.assertEqual(sign_in(PASSWORD).status_code, 401)
        self.assertEqual(sign_in("Nouveau-Mot-2027").status_code, 200)
        self.assertEqual(self.client.post("/api/v1/auth/refresh/", {"refresh": open_session["refresh"]}, format="json").status_code, 401)
        self.assertEqual(self.client.get("/api/v1/auth/me/", HTTP_AUTHORIZATION=f"Bearer {open_session['access']}").status_code, 401)

    def test_password_changed_outside_the_screens_also_ends_the_session(self):
        tokens = self.client.post("/api/v1/auth/login/", {"email": self.agent.email, "password": PASSWORD}, format="json").data
        self.agent.set_password("Nouveau-Mot-2027")  # as `manage.py changepassword` does
        self.agent.save()
        self.assertEqual(self.client.post("/api/v1/auth/refresh/", {"refresh": tokens["refresh"]}, format="json").status_code, 401)

    def test_password_reset_is_refused_when_weak_for_oneself_or_by_an_agent(self):
        url = f"/api/v1/users/{self.agent.pk}/password/"
        weak = api_as(self.admin).post(url, {"password": "123"}, format="json")
        self.assertEqual(weak.status_code, 400)
        self.assertIn("password", weak.data)
        own = api_as(self.admin).post(f"/api/v1/users/{self.admin.pk}/password/", {"password": "Nouveau-Mot-2027"}, format="json")
        self.assertEqual((own.status_code, own.data["code"]), (400, "self_password_reset"))
        self.assertEqual(api_as(make_user()).post(url, {"password": "Nouveau-Mot-2027"}, format="json").status_code, 403)
        self.agent.refresh_from_db()
        self.assertTrue(self.agent.check_password(PASSWORD))

    def test_no_delete_endpoint(self):
        res = api_as(self.admin).delete(f"/api/v1/users/{self.agent.pk}/")
        self.assertEqual(res.status_code, 405)

    def test_activity(self):
        make_client(self.agent, balance="5000")
        res = api_as(self.admin).get(f"/api/v1/users/{self.agent.pk}/activity/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["clients_created"], 1)
        self.assertEqual(res.data["deposits_total"], "5000.00")
        self.assertEqual(res.data["transactions_count"], 1)
