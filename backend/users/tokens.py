"""Session tokens: short-lived, renewed while in use, and never older than one working day."""

from datetime import timedelta

from django.conf import settings
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User

SIGNED_IN_AT = "signed_in_at"


class SessionToken(RefreshToken):
    """Refresh token that remembers when the password was typed. Renewing it keeps that date."""

    @classmethod
    def for_user(cls, user: User) -> "SessionToken":
        token = super().for_user(user)
        token[SIGNED_IN_AT] = token["iat"]
        return token

    @property
    def is_too_old(self) -> bool:
        signed_in_at = self.payload.get(SIGNED_IN_AT)
        if not isinstance(signed_in_at, int):
            return True
        return self.current_time.timestamp() - signed_in_at > settings.AKIBA_SESSION_LIFETIME / timedelta(seconds=1)


def open_session(user: User) -> dict[str, str]:
    token = SessionToken.for_user(user)
    return {"access": str(token.access_token), "refresh": str(token)}
