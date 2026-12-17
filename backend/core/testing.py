"""Small factories shared by the test suites."""

import itertools
from datetime import date
from decimal import Decimal

from rest_framework.test import APIClient

from clients.services import create_client
from transactions.services import perform_operation
from users.models import Role, User

PASSWORD = "Akiba-Test-2026!"
_seq = itertools.count(1)


def make_user(role=Role.AGENT, **extra) -> User:
    n = next(_seq)
    data = {"email": f"user{n}@akiba.test", "first_name": f"Prenom{n}", "last_name": f"Nom{n}", "role": role}
    data.update(extra)
    if data["role"] == Role.ADMIN:
        return User.objects.create_superuser(password=PASSWORD, **{k: v for k, v in data.items() if k != "role"})
    return User.objects.create_user(password=PASSWORD, **data)


def client_payload(**extra) -> dict:
    n = next(_seq)
    data = {
        "first_name": "Afi", "last_name": f"Mensah{n}", "gender": "FEMALE", "birth_date": "1994-03-12",
        "phone_number": f"+2289{n:07d}", "email": f"afi{n}@example.tg", "address": "Lomé, Bè",
        "identity_document_type": "NATIONAL_ID", "identity_document_number": f"TG{n:08d}",
    }
    data.update(extra)
    return data


def make_client(created_by: User, balance: Decimal | None = None, **extra):
    data = client_payload(**extra)
    data["birth_date"] = date.fromisoformat(data["birth_date"])
    client = create_client(created_by=created_by, **data)
    if balance:
        perform_operation(actor=created_by, client_id=client.pk, transaction_type="DEPOSIT", amount=Decimal(balance))
        client.wallet.refresh_from_db()
    return client


def api_as(user: User) -> APIClient:
    api = APIClient()
    api.force_authenticate(user)
    return api
