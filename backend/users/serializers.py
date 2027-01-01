import logging

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer
from rest_framework_simplejwt.settings import api_settings as jwt_settings
from rest_framework_simplejwt.utils import get_md5_hash_password

from .models import Role, User
from .services import create_agent
from .throttling import client_address
from .tokens import SessionToken

security_log = logging.getLogger("akiba.security")


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="get_full_name", read_only=True)

    class Meta:
        model = User
        fields = [
            "id", "email", "first_name", "last_name", "full_name", "role",
            "is_active", "must_change_password", "last_login", "created_at", "updated_at",
        ]
        read_only_fields = fields


class UserSummarySerializer(serializers.ModelSerializer):
    """Compact form embedded in clients and transactions."""

    full_name = serializers.CharField(source="get_full_name", read_only=True)

    class Meta:
        model = User
        fields = ["id", "first_name", "last_name", "full_name", "email", "role"]
        read_only_fields = fields


class LoginSerializer(TokenObtainPairSerializer):
    token_class = SessionToken
    default_error_messages = {"no_active_account": "Email ou mot de passe incorrect, ou compte désactivé."}

    def validate(self, attrs):
        email = attrs[self.username_field] = attrs.get(self.username_field, "").strip().lower()
        address = client_address(self.context["request"]) or "unknown"
        try:
            data = super().validate(attrs)
        except AuthenticationFailed:
            # Never the email itself: people sometimes type their password in that field.
            account = User.objects.filter(email=email).values_list("pk", flat=True).first()
            security_log.warning("sign_in_refused account=%s address=%s", account or "unknown", address)
            raise
        security_log.info("sign_in account=%s address=%s", self.user.pk, address)
        data["user"] = UserSerializer(self.user).data
        return data


class RefreshSerializer(TokenRefreshSerializer):
    """Refuses deleted or deactivated users, sessions from before a password change, or older than a day's work."""

    token_class = SessionToken

    def validate(self, attrs):
        try:
            token = SessionToken(attrs["refresh"])
        except Exception:
            raise AuthenticationFailed("Session expirée. Reconnectez-vous.", code="token_not_valid")
        user = User.objects.filter(pk=token.payload.get(jwt_settings.USER_ID_CLAIM), is_active=True).first()
        if user is None:
            raise AuthenticationFailed("Ce compte est désactivé.", code="user_inactive")
        if token.is_too_old or token.payload.get(jwt_settings.REVOKE_TOKEN_CLAIM) != get_md5_hash_password(user.password):
            raise AuthenticationFailed("Session expirée. Reconnectez-vous.", code="token_not_valid")
        return super().validate(attrs)


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class AgentCreateSerializer(serializers.Serializer):
    email = serializers.EmailField()
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    password = serializers.CharField(write_only=True, trim_whitespace=False, style={"input_type": "password"})
    role = serializers.ChoiceField(choices=Role.choices, default=Role.AGENT)

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Un utilisateur utilise déjà cet email.")
        return value

    def validate(self, attrs):
        candidate = User(email=attrs["email"], first_name=attrs["first_name"], last_name=attrs["last_name"])
        try:
            validate_password(attrs["password"], user=candidate)
        except DjangoValidationError as error:
            # Reported on the password itself, so the form shows it under the right field.
            raise serializers.ValidationError({"password": error.messages}) from error
        return attrs

    def create(self, validated_data):
        return create_agent(**validated_data, actor=self.context["request"].user)

    def to_representation(self, instance):
        return UserSerializer(instance).data


class TokenPairSerializer(serializers.Serializer):
    access = serializers.CharField(read_only=True)
    refresh = serializers.CharField(read_only=True)


class PasswordResetSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False, style={"input_type": "password"})

    def validate_password(self, value):
        try:
            validate_password(value, user=self.instance)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages) from error
        return value


class OwnPasswordSerializer(PasswordResetSerializer):
    """Someone's own password. The current one is asked again: an unattended session must not be enough.

    Except for a password handed over by someone else, just typed to get here and good for nothing more.
    """

    current_password = serializers.CharField(
        write_only=True, required=False, trim_whitespace=False, style={"input_type": "password"}
    )

    def validate(self, attrs):
        user: User = self.instance
        if not user.must_change_password and not user.check_password(attrs.get("current_password", "")):
            security_log.warning("password_change_refused account=%s", user.pk)
            raise serializers.ValidationError({"current_password": ["Ce n'est pas votre mot de passe actuel."]})
        if user.check_password(attrs["password"]):
            raise serializers.ValidationError({"password": ["Choisissez un mot de passe différent de l'actuel."]})
        return attrs


class AgentUpdateSerializer(serializers.ModelSerializer):
    """Name and login email. The role is fixed at creation; the status has its own endpoints."""

    email = serializers.EmailField(required=False)

    class Meta:
        model = User
        fields = ["first_name", "last_name", "email"]

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError("Un utilisateur utilise déjà cet email.")
        return value

    def to_representation(self, instance):
        return UserSerializer(instance).data
