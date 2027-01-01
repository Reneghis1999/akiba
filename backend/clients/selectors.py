"""Who may see which client.

ADMIN sees every client. An AGENT sees the clients they registered: this is the
agent's portfolio, and it also scopes their wallets, history and statistics.

Money can be sent to any client. Outside their portfolio, an agent reaches one only
by typing the complete phone number, and never sees more than a name.
"""

import re

from django.db.models import Q, QuerySet

from core.params import search_filter
from users.models import User

from .models import Client


def clients_for(user: User) -> QuerySet[Client]:
    qs = Client.objects.select_related("created_by", "wallet")
    if user.is_admin:
        return qs
    return qs.filter(created_by=user)


COUNTRY_CODE = "228"  # Togo
LOCAL_DIGITS = 8
MAX_RECIPIENTS = 8


def phone_variants(text: str) -> set[str]:
    """Every way a complete phone number may be stored; empty when ``text`` is not one."""
    if not re.fullmatch(r"\+?[\d\s.\-()]+", text):
        return set()
    digits = re.sub(r"\D", "", text).removeprefix("00")
    if not LOCAL_DIGITS <= len(digits) <= 15:
        return set()
    numbers = {digits}
    if len(digits) == LOCAL_DIGITS:
        numbers.add(COUNTRY_CODE + digits)
    elif digits.startswith(COUNTRY_CODE) and len(digits) == len(COUNTRY_CODE) + LOCAL_DIGITS:
        numbers.add(digits.removeprefix(COUNTRY_CODE))
    return numbers | {f"+{number}" for number in numbers}


def recipients_for(user: User, sender: Client, text: str) -> QuerySet[Client]:
    """Who ``sender`` can send money to, among the clients matching ``text``."""
    text = text.strip()
    if not text:
        return Client.objects.none()
    found = search_filter(text, fields=["first_name", "last_name"], phone="phone_number")
    if not user.is_admin:
        found &= Q(created_by=user)
    found |= Q(phone_number__in=phone_variants(text))
    return Client.objects.filter(found).exclude(pk=sender.pk).order_by("last_name", "first_name", "pk")[:MAX_RECIPIENTS]
