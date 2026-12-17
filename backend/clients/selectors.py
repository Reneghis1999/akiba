"""Who may see which client.

ADMIN sees every client. An AGENT sees the clients they registered: this is the
agent's portfolio, and it also scopes their wallets, history and statistics.
"""

from django.db.models import QuerySet

from users.models import User

from .models import Client


def clients_for(user: User) -> QuerySet[Client]:
    qs = Client.objects.select_related("created_by", "wallet")
    if user.is_admin:
        return qs
    return qs.filter(created_by=user)
