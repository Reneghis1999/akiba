"""Login attempt limits.

The frontend server makes every login call, so a limit per IP address alone
would be shared by the whole staff. The strict limit is per account; the wide
one, per calling server, only stops someone trying many accounts in a row.
"""

import hashlib

from rest_framework.throttling import SimpleRateThrottle


class LoginAccountThrottle(SimpleRateThrottle):
    scope = "login"

    def get_cache_key(self, request, view):
        email = request.data.get("email") if hasattr(request.data, "get") else None
        if not isinstance(email, str) or not email.strip():
            return None  # refused by validation anyway
        digest = hashlib.sha256(email.strip().lower().encode()).hexdigest()
        return self.cache_format % {"scope": self.scope, "ident": digest}


class LoginServerThrottle(SimpleRateThrottle):
    scope = "login_server"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}
