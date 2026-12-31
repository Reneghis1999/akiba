"""Query-string parsing. A malformed filter answers 400 instead of being ignored or crashing."""

import re
from datetime import date
from uuid import UUID

from django.db.models import Q
from rest_framework.exceptions import ValidationError


def uuid_param(value: str, name: str) -> UUID:
    try:
        return UUID(value)
    except ValueError:
        raise ValidationError({name: ["Identifiant invalide."]})


def date_param(value: str, name: str) -> date:
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ValidationError({name: ["Date attendue au format AAAA-MM-JJ."]})


PHONE_LIKE = re.compile(r"^\+?[\d\s.\-()]{2,}$")


def search_filter(text: str, *, fields: list[str], phone: str) -> Q:
    """Every word must match one of ``fields`` ("Afi Mensah" finds Afi Mensah).

    Digits typed with separators ("90 12 34 56") are matched as one phone number,
    because numbers are stored without separators.
    """
    text = text.strip()
    if PHONE_LIKE.match(text):
        text = re.sub(r"[\s.\-()]", "", text)
    condition = Q()
    for word in text.split():
        any_field = Q(**{f"{phone}__icontains": word})
        for field in fields:
            any_field |= Q(**{f"{field}__icontains": word})
        condition &= any_field
    return condition
