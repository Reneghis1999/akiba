from rest_framework.permissions import BasePermission

from users.models import Role


class IsAdmin(BasePermission):
    """Only active ADMIN users."""

    message = "Cette action est réservée aux administrateurs."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role == Role.ADMIN)
