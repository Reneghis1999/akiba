import re
from datetime import date

from rest_framework import serializers

from users.serializers import UserSummarySerializer

from .models import Client

PHONE_RE = re.compile(r"^\+?[0-9]{8,15}$")


def normalize_phone(value: str) -> str:
    cleaned = re.sub(r"[\s.\-()]", "", value or "")
    if not PHONE_RE.match(cleaned):
        raise serializers.ValidationError("Numéro invalide : 8 à 15 chiffres, indicatif « + » facultatif.")
    return cleaned


class WalletSummarySerializer(serializers.Serializer):
    id = serializers.UUIDField(read_only=True)
    balance = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    updated_at = serializers.DateTimeField(read_only=True)


class ClientSerializer(serializers.ModelSerializer):
    created_by = UserSummarySerializer(read_only=True)
    wallet = WalletSummarySerializer(read_only=True)
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = Client
        fields = [
            "id", "first_name", "last_name", "full_name", "gender", "birth_date", "phone_number", "email",
            "address", "identity_document_type", "identity_document_number", "is_active",
            "created_by", "wallet", "created_at", "updated_at",
        ]
        read_only_fields = fields


class ClientSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = Client
        fields = ["id", "first_name", "last_name", "full_name", "phone_number", "is_active"]
        read_only_fields = fields


class RecipientSerializer(serializers.ModelSerializer):
    """What may be known of a client one can send money to: never the balance."""

    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = Client
        fields = ["id", "full_name", "phone_number", "is_active"]
        read_only_fields = fields


class ClientWriteBase(serializers.ModelSerializer):
    phone_number = serializers.CharField(max_length=20)
    email = serializers.EmailField(required=False, allow_null=True, allow_blank=True)

    def validate_phone_number(self, value):
        return normalize_phone(value)

    def validate_email(self, value):
        return (value.strip().lower() or None) if value else None

    def validate_first_name(self, value):
        return value.strip()

    def validate_last_name(self, value):
        return value.strip()

    def to_representation(self, instance):
        return ClientSerializer(instance).data


class ClientCreateSerializer(ClientWriteBase):
    identity_document_number = serializers.CharField(max_length=50)

    class Meta:
        model = Client
        fields = [
            "first_name", "last_name", "gender", "birth_date", "phone_number", "email", "address",
            "identity_document_type", "identity_document_number",
        ]

    def validate_identity_document_number(self, value):
        value = re.sub(r"\s", "", value).upper()
        if Client.objects.filter(identity_document_number=value).exists():
            raise serializers.ValidationError("Ce numéro de pièce est déjà enregistré.")
        return value

    def validate_birth_date(self, value: date):
        today = date.today()
        if value >= today:
            raise serializers.ValidationError("La date de naissance doit être passée.")
        if today.year - value.year > 120:
            raise serializers.ValidationError("Date de naissance invalide.")
        return value

    def validate_phone_number(self, value):
        value = normalize_phone(value)
        if Client.objects.filter(phone_number=value).exists():
            raise serializers.ValidationError("Ce numéro de téléphone est déjà enregistré.")
        return value


class ClientUpdateSerializer(ClientWriteBase):
    """Contact details and status only. Identity fields are protected."""

    class Meta:
        model = Client
        fields = ["first_name", "last_name", "phone_number", "email", "address", "is_active"]

    def validate_phone_number(self, value):
        value = normalize_phone(value)
        if Client.objects.filter(phone_number=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError("Ce numéro de téléphone est déjà enregistré.")
        return value

    def to_internal_value(self, data):
        protected = [f for f in Client.PROTECTED_FIELDS if f in data]
        if protected:
            raise serializers.ValidationError(
                {f: ["Ce champ ne peut pas être modifié après la création."] for f in protected}
            )
        return super().to_internal_value(data)
