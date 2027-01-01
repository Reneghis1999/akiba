import logging

from django.db import transaction
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from core.exceptions import BusinessError

from .models import Role, User
from .tokens import open_session

# Who did what to which account. Identifiers only: an email or a password never reaches the logs.
security_log = logging.getLogger("akiba.security")


def create_agent(
    *, email: str, password: str, first_name: str, last_name: str, actor: User, role: str = Role.AGENT
) -> User:
    """The password is only good for the first sign-in: its owner replaces it there."""
    user = User.objects.create_user(
        email=email, password=password, first_name=first_name, last_name=last_name, role=role,
        must_change_password=True,
    )
    security_log.info("account_created account=%s role=%s by=%s", user.pk, user.role, actor.pk)
    return user


def revoke_refresh_tokens(user: User) -> int:
    """Blacklist every outstanding refresh token of ``user``."""
    revoked = 0
    for token in OutstandingToken.objects.filter(user=user).exclude(blacklistedtoken__isnull=False):
        BlacklistedToken.objects.get_or_create(token=token)
        revoked += 1
    return revoked


@transaction.atomic
def set_active(*, user: User, active: bool, actor: User) -> User:
    if user.pk == actor.pk and not active:
        raise BusinessError("Vous ne pouvez pas désactiver votre propre compte.", code="self_deactivation")
    if not active and user.role == Role.ADMIN:
        remaining = User.objects.filter(role=Role.ADMIN, is_active=True).exclude(pk=user.pk).exists()
        if not remaining:
            raise BusinessError("Au moins un administrateur actif doit rester.", code="last_admin")
    user.is_active = active
    user.save(update_fields=["is_active", "updated_at"])
    if not active:
        revoke_refresh_tokens(user)
    security_log.info("account_%s account=%s by=%s", "activated" if active else "deactivated", user.pk, actor.pk)
    return user


@transaction.atomic
def reset_password(*, user: User, password: str, actor: User) -> User:
    """An ADMIN gives someone a new password, good for one sign-in. Every open session ends."""
    if user.pk == actor.pk:
        raise BusinessError("Changez votre propre mot de passe depuis votre profil.", code="self_password_reset")
    _set_password(user, password, must_change=True)
    security_log.info("password_reset account=%s by=%s", user.pk, actor.pk)
    return user


@transaction.atomic
def change_own_password(*, user: User, password: str) -> dict[str, str]:
    """Ends every session of ``user`` and returns the tokens of the one that replaces this one."""
    _set_password(user, password, must_change=False)
    security_log.info("password_changed account=%s", user.pk)
    return open_session(user)


def _set_password(user: User, password: str, *, must_change: bool) -> None:
    user.set_password(password)
    user.must_change_password = must_change
    user.save(update_fields=["password", "must_change_password", "updated_at"])
    revoke_refresh_tokens(user)
