from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated

from users.models import Role


class IsStaffMember(IsAuthenticated):
    """Active users who chose their own password.

    Whoever created the account knows the first password: until it is replaced, an
    operation could not be attributed to one person. Nothing else is served before.
    """

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        if request.user.must_change_password:
            raise PermissionDenied("Choisissez d'abord votre propre mot de passe.", code="password_change_required")
        return True


class IsAdmin(IsStaffMember):
    """Only active ADMIN users."""

    message = "Cette action est réservée aux administrateurs."

    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.role == Role.ADMIN
