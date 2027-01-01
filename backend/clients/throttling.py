"""Limit on phone number lookups: an agent cannot find out who is a client by trying numbers in a row."""

from rest_framework.throttling import SimpleRateThrottle

from .selectors import phone_variants


class RecipientPhoneThrottle(SimpleRateThrottle):
    scope = "recipient_phone"

    def get_cache_key(self, request, view):
        if not phone_variants(request.query_params.get("search", "").strip()):
            return None  # a search by name stays within the agent's own clients
        return self.cache_format % {"scope": self.scope, "ident": request.user.pk}
