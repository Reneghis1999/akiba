"""Limits on password guessing.

The frontend server makes every sign-in call, so the address Django sees is always the same.
The frontend therefore hands over the address of the person's own connection, and someone
trying passwords only ever slows down themselves and the account they are aiming at.
"""

import hashlib
import ipaddress

from rest_framework.throttling import SimpleRateThrottle

CLIENT_ADDRESS_HEADER = "HTTP_X_AKIBA_CLIENT_ADDRESS"


def client_address(request) -> str | None:
    """Address handed over by the frontend server, the only caller of Django in production."""
    try:
        address = ipaddress.ip_address(request.META.get(CLIENT_ADDRESS_HEADER, "").strip())
    except ValueError:
        return None
    if address.version == 6:
        # One connection owns a whole /64: counting single addresses would count nothing.
        return str(ipaddress.ip_network((address, 64), strict=False))
    return str(address)


class LoginAccountThrottle(SimpleRateThrottle):
    """Slows down guesses on one account, known or not."""

    scope = "login"

    def get_cache_key(self, request, view):
        email = request.data.get("email") if hasattr(request.data, "get") else None
        if not isinstance(email, str) or not email.strip():
            return None  # refused by validation anyway
        digest = hashlib.sha256(email.strip().lower().encode()).hexdigest()
        return self.cache_format % {"scope": self.scope, "ident": digest}


class LoginAccountHourlyThrottle(LoginAccountThrottle):
    """A patient attacker would still get 14,400 guesses a day out of the limit per minute."""

    scope = "login_hourly"


class LoginAddressThrottle(SimpleRateThrottle):
    """Stops one connection trying many accounts in a row."""

    scope = "login_address"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": client_address(request) or self.get_ident(request)}


class OwnPasswordThrottle(SimpleRateThrottle):
    """An open session must not serve to guess the password of its owner."""

    scope = "login"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": "own_password", "ident": request.user.pk}
