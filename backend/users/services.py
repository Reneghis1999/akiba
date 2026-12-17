from django.db import transaction
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from core.exceptions import BusinessError

from .models import Role, User


def create_agent(*, email: str, password: str, first_name: str, last_name: str, role: str = Role.AGENT) -> User:
    return User.objects.create_user(
        email=email, password=password, first_name=first_name, last_name=last_name, role=role
    )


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
    return user
