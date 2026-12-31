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
