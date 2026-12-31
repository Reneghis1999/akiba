from django.db import IntegrityError, transaction

from core.exceptions import BusinessError
from users.models import User
from wallets.models import Wallet

from .models import Client


DUPLICATE = BusinessError(
    "Ce téléphone ou ce numéro de pièce est déjà enregistré.", code="duplicate_client", status_code=409
)


def create_client(*, created_by: User, **data) -> Client:
    """Creates the client and its wallet (balance 0) in one database transaction."""
    try:
        with transaction.atomic():
            client = Client.objects.create(created_by=created_by, **data)
            Wallet.objects.create(client=client)
    except IntegrityError:
        # Two agents registered the same person at the same instant.
        raise DUPLICATE
    return client


def update_client(*, client: Client, **changes) -> Client:
    blocked = [f for f in Client.PROTECTED_FIELDS if f in changes and changes[f] != getattr(client, f)]
    if blocked:
        raise BusinessError("Les informations d'identification ne sont pas modifiables.", code="protected_field")
    for field, value in changes.items():
        setattr(client, field, value)
    try:
        with transaction.atomic():
            # Only the changed columns: two operators editing different fields do not overwrite each other.
            client.save(update_fields=[*changes, "updated_at"])
    except IntegrityError:
        raise DUPLICATE
    return client
