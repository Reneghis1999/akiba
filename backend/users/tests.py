from datetime import timedelta
from unittest import mock

from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from core.testing import PASSWORD, api_as, client_payload, make_client, make_user
from users.models import Role, User
from users.tokens import SIGNED_IN_AT, SessionToken

NEW_PASSWORD = "Marche-de-Kpalime-2027"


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

    def test_a_session_ends_after_a_working_day_even_if_it_never_rested(self):
        def renew(refresh):
            return self.client.post("/api/v1/auth/refresh/", {"refresh": str(refresh)}, format="json")

        def opened(**ago):
            token = SessionToken.for_user(self.agent)
            token[SIGNED_IN_AT] = int((timezone.now() - timedelta(**ago)).timestamp())
            return token

        long_day = opened(hours=11, minutes=55)
        renewed = renew(long_day)
        self.assertEqual(renewed.status_code, 200)
        # Renewing does not turn the clock back.
        self.assertEqual(SessionToken(renewed.data["refresh"])[SIGNED_IN_AT], long_day[SIGNED_IN_AT])
        self.assertEqual(renew(opened(hours=12, minutes=5)).status_code, 401)
        self.assertEqual(renew(RefreshToken.for_user(self.agent)).status_code, 401)  # opened before this rule

    def test_a_session_left_alone_ends_after_an_hour(self):
        refresh = self.login().data["refresh"]
        with mock.patch("rest_framework_simplejwt.tokens.aware_utcnow", return_value=timezone.now() + timedelta(minutes=61)):
            res = self.client.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertEqual(res.status_code, 401)

    def test_sign_in_is_logged_without_the_email_or_the_password(self):
        with self.assertLogs("akiba.security") as logs:
            self.login(password="mot-de-passe-tape")
            self.login(email="mot-de-passe-dans-le-mauvais-champ@x.tg")
            self.login()
        refused, unknown, accepted = logs.output
        self.assertIn(f"sign_in_refused account={self.agent.pk}", refused)
        self.assertIn("sign_in_refused account=unknown", unknown)
        self.assertIn(f"sign_in account={self.agent.pk}", accepted)
        self.assertNotIn("mot-de-passe", "".join(logs.output))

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

    def attempt(self, email, password="wrong", address="102.64.1.1"):
        return self.client.post(
            "/api/v1/auth/login/", {"email": email, "password": password}, format="json", HTTP_X_AKIBA_CLIENT_ADDRESS=address
        ).status_code

    def test_limit_is_per_account_not_shared_by_the_staff(self):
        target, colleague = make_user(), make_user()
        self.assertEqual([self.attempt(target.email) for _ in range(11)], [401] * 10 + [429])
        self.assertEqual(self.attempt(target.email.upper()), 429)
        self.assertEqual(self.attempt(colleague.email, PASSWORD), 200)

    def test_someone_trying_many_accounts_only_blocks_their_own_connection(self):
        colleague = make_user()
        codes = [self.attempt(f"unknown{i}@akiba.test") for i in range(31)]
        self.assertEqual((codes[29], codes[30]), (401, 429))
        self.assertEqual(self.attempt(colleague.email, PASSWORD, address="102.64.9.9"), 200)

    def test_one_ipv6_connection_counts_as_one(self):
        codes = [self.attempt(f"unknown{i}@akiba.test", address=f"2001:db8::{i + 1:x}") for i in range(31)]
        self.assertEqual(codes[30], 429)

    def test_patient_guessing_on_one_account_is_stopped(self):
        target, clock = make_user(), timezone.now().timestamp()
        codes = []
        for i in range(41):
            with mock.patch("rest_framework.throttling.SimpleRateThrottle.timer", return_value=clock + i * 61):
                codes.append(self.attempt(target.email, address=f"102.64.2.{i}"))
        self.assertEqual((codes[39], codes[40]), (401, 429))


class OwnPasswordTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.agent = make_user()
        self.tokens = self.sign_in(PASSWORD).data

    def sign_in(self, password):
        return self.client.post("/api/v1/auth/login/", {"email": self.agent.email, "password": password}, format="json")

    def change(self, current=PASSWORD, new=NEW_PASSWORD, access=None):
        return self.client.post(
            "/api/v1/auth/password/", {"current_password": current, "password": new}, format="json",
            HTTP_AUTHORIZATION=f"Bearer {access or self.tokens['access']}",
        )

    def me(self, access):
        return self.client.get("/api/v1/auth/me/", HTTP_AUTHORIZATION=f"Bearer {access}").status_code

    def test_this_session_goes_on_and_the_others_end(self):
        elsewhere = self.sign_in(PASSWORD).data
        res = self.change()
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(set(res.data), {"access", "refresh"})
        self.assertEqual(self.me(res.data["access"]), 200)
        self.assertEqual(self.client.post("/api/v1/auth/refresh/", {"refresh": res.data["refresh"]}, format="json").status_code, 200)
        for old in (self.tokens, elsewhere):
            self.assertEqual(self.me(old["access"]), 401)
            self.assertEqual(self.client.post("/api/v1/auth/refresh/", {"refresh": old["refresh"]}, format="json").status_code, 401)
        self.assertEqual((self.sign_in(PASSWORD).status_code, self.sign_in(NEW_PASSWORD).status_code), (401, 200))

    def test_refused_without_the_current_password_or_with_a_poor_one(self):
        self.assertIn("current_password", self.change(current="autre-chose").data)
        header = {"HTTP_AUTHORIZATION": f"Bearer {self.tokens['access']}"}
        self.assertIn("current_password", self.client.post("/api/v1/auth/password/", {"password": NEW_PASSWORD}, format="json", **header).data)
        self.assertIn("password", self.change(new="123").data)
        self.assertIn("password", self.change(new=PASSWORD).data)
        self.assertEqual(self.client.post("/api/v1/auth/password/", {}, format="json").status_code, 401)
        self.agent.refresh_from_db()
        self.assertTrue(self.agent.check_password(PASSWORD))

    def test_an_open_session_cannot_be_used_to_guess_the_password(self):
        codes = [self.change(current=f"essai-{i}").status_code for i in range(11)]
        self.assertEqual((codes[9], codes[10]), (400, 429))

    def test_a_password_chosen_by_someone_else_opens_nothing_but_its_replacement(self):
        admin = make_user(role=Role.ADMIN)
        api_as(admin).post(f"/api/v1/users/{self.agent.pk}/password/", {"password": "Donne-Par-Admin-1"}, format="json")
        session = self.sign_in("Donne-Par-Admin-1").data
        self.assertTrue(session["user"]["must_change_password"])
        header = {"HTTP_AUTHORIZATION": f"Bearer {session['access']}"}
        for path in ("clients/", "transactions/", "wallets/", "dashboard/"):
            res = self.client.get(f"/api/v1/{path}", **header)
            self.assertEqual((res.status_code, res.data["code"]), (403, "password_change_required"), path)
        self.assertEqual(self.client.post("/api/v1/clients/", client_payload(), format="json", **header).status_code, 403)
        self.assertEqual(self.me(session["access"]), 200)
        # Keeping the password the administrator knows is not choosing one. No need to type it again either.
        self.assertIn("password", self.client.post("/api/v1/auth/password/", {"password": "Donne-Par-Admin-1"}, format="json", **header).data)
        fresh = self.client.post("/api/v1/auth/password/", {"password": NEW_PASSWORD}, format="json", **header).data["access"]
        self.assertEqual(self.client.get("/api/v1/clients/", HTTP_AUTHORIZATION=f"Bearer {fresh}").status_code, 200)

    def test_an_admin_with_a_handed_over_password_administers_nothing_yet(self):
        User.objects.filter(pk=self.agent.pk).update(role=Role.ADMIN, must_change_password=True)
        self.assertEqual(api_as(User.objects.get(pk=self.agent.pk)).get("/api/v1/users/").status_code, 403)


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
        self.assertTrue(login.data["user"]["must_change_password"])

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
