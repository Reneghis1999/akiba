import uuid

from django.conf import settings
from django.db import models


class Gender(models.TextChoices):
    MALE = "MALE", "Homme"
    FEMALE = "FEMALE", "Femme"


class IdentityDocumentType(models.TextChoices):
    NATIONAL_ID = "NATIONAL_ID", "Carte nationale d'identité"
    PASSPORT = "PASSPORT", "Passeport"


class Client(models.Model):
    # Identity fields that cannot be changed through the API after creation.
    PROTECTED_FIELDS = ("gender", "birth_date", "identity_document_type", "identity_document_number")

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    first_name = models.CharField("prénom", max_length=100)
    last_name = models.CharField("nom", max_length=100)
    gender = models.CharField("genre", max_length=10, choices=Gender.choices)
    birth_date = models.DateField("date de naissance")
    phone_number = models.CharField("téléphone", max_length=20, unique=True)
    email = models.EmailField("email", blank=True, null=True)
    address = models.CharField("adresse", max_length=255)
    identity_document_type = models.CharField("type de pièce", max_length=20, choices=IdentityDocumentType.choices)
    identity_document_number = models.CharField("numéro de pièce", max_length=50, unique=True)
    is_active = models.BooleanField("actif", default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="clients_created", verbose_name="créé par"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "client"
        verbose_name_plural = "clients"
        indexes = [
            models.Index(fields=["last_name", "first_name"]),
            models.Index(fields=["created_by", "-created_at"]),
            models.Index(fields=["is_active"]),
        ]

    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.phone_number})"

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"
