import json
import os
import subprocess
import sys

from django.conf import settings
from django.test import SimpleTestCase
from rest_framework.test import APITestCase


class HealthTests(APITestCase):
    def test_health(self):
        res = self.client.get("/api/health/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["database"], "ok")

    def test_schema_and_docs(self):
        self.assertEqual(self.client.get("/api/schema/").status_code, 200)
        self.assertEqual(self.client.get("/api/docs/").status_code, 200)

    def test_schema_documents_errors_and_permissions(self):
        schema = self.client.get("/api/schema/", HTTP_ACCEPT="application/vnd.oai.openapi+json").json()
        for path, operations in schema["paths"].items():
            for method, operation in operations.items():
                if path.startswith("/api/v1/") and operation.get("security"):
                    self.assertIn("401", operation["responses"], (method, path))
                    self.assertIn("**Accès**", operation["description"], (method, path))
        withdraw = schema["paths"]["/api/v1/transactions/withdraw/"]["post"]
        self.assertIn("insufficient_funds", withdraw["responses"]["400"]["description"])
        self.assertIn("409", withdraw["responses"])
        self.assertIn("403", schema["paths"]["/api/v1/users/"]["get"]["responses"])
        self.assertIn("application/pdf", schema["paths"]["/api/v1/transactions/{id}/receipt/"]["get"]["responses"]["200"]["content"])


class DeploymentSettingsTests(SimpleTestCase):
    """The settings follow the environment they start in, so each case loads them in a new process."""

    def load(self, **env):
        code = (
            "import json; from config import settings as s; db = s.DATABASES['default'];"
            "print(json.dumps([s.DEBUG, s.ALLOWED_HOSTS, not s.DEBUG and s.SECURE_SSL_REDIRECT,"
            " {k: str(v) if k == 'PORT' else v for k, v in db.items()}]))"
        )
        base = {k: v for k, v in os.environ.items() if not k.startswith(("DJANGO_", "POSTGRES_", "DATABASE_", "VERCEL"))}
        base["PYTHON_DOTENV_DISABLED"] = "1"  # a developer's backend/.env must not change the result
        return subprocess.run(
            [sys.executable, "-c", code], cwd=settings.BASE_DIR, env={**base, **env}, capture_output=True, text=True
        )

    def test_vercel_is_production_by_default(self):
        result = self.load(VERCEL="1", DJANGO_SECRET_KEY="x" * 50)
        debug, hosts, ssl_redirect, _ = json.loads(result.stdout)
        self.assertFalse(debug)
        self.assertEqual(hosts, ["*"])
        self.assertFalse(ssl_redirect)

    def test_vercel_refuses_to_start_without_a_secret_key(self):
        result = self.load(VERCEL="1", DJANGO_SECRET_KEY="")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DJANGO_SECRET_KEY must be set", result.stderr)

    def test_a_guessable_secret_key_is_refused(self):
        for key in ("change-me-in-development", "django-insecure-" + "x" * 50):
            result = self.load(DJANGO_DEBUG="False", DJANGO_SECRET_KEY=key)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("must be random", result.stderr)

    def test_other_servers_keep_the_strict_defaults(self):
        result = self.load(DJANGO_DEBUG="False", DJANGO_SECRET_KEY="x" * 50)
        debug, hosts, ssl_redirect, _ = json.loads(result.stdout)
        self.assertFalse(debug)
        self.assertEqual(hosts, ["localhost", "127.0.0.1"])
        self.assertTrue(ssl_redirect)

    def test_database_url_wins_and_is_encrypted(self):
        url = "postgresql://owner:p%40ss@ep-x-pooler.eu-central-1.aws.neon.tech/neondb?channel_binding=require"
        *_, db = json.loads(self.load(DATABASE_URL=url, POSTGRES_HOST="ignored", POSTGRES_DB="ignored").stdout)
        self.assertEqual(db["HOST"], "ep-x-pooler.eu-central-1.aws.neon.tech")
        self.assertEqual((db["NAME"], db["USER"], db["PASSWORD"], db["PORT"]), ("neondb", "owner", "p@ss", ""))
        self.assertEqual(db["OPTIONS"], {"sslmode": "require", "channel_binding": "require"})
        self.assertTrue(db["DISABLE_SERVER_SIDE_CURSORS"])

    def test_postgres_variables_still_work(self):
        *_, db = json.loads(self.load(POSTGRES_HOST="db", POSTGRES_PORT="5433", POSTGRES_DB="other").stdout)
        self.assertEqual((db["HOST"], db["PORT"], db["NAME"]), ("db", "5433", "other"))
        self.assertNotIn("OPTIONS", db)
