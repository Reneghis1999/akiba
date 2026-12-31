"""Create the first ADMIN from environment variables (idempotent).

    AKIBA_ADMIN_EMAIL, AKIBA_ADMIN_PASSWORD, AKIBA_ADMIN_FIRST_NAME, AKIBA_ADMIN_LAST_NAME

Does nothing if the variables are missing or the user already exists.
Never changes the password of an existing account.
"""

import os

from django.core.management.base import BaseCommand

from users.models import User


class Command(BaseCommand):
    help = "Crée l'administrateur initial à partir des variables AKIBA_ADMIN_*."

    def handle(self, *args, **options):
        email = os.getenv("AKIBA_ADMIN_EMAIL", "").strip().lower()
        password = os.getenv("AKIBA_ADMIN_PASSWORD", "")
        if not email or not password:
            self.stdout.write("bootstrap_admin: AKIBA_ADMIN_EMAIL / AKIBA_ADMIN_PASSWORD absents, rien à faire.")
            return
        if User.objects.filter(email=email).exists():
            self.stdout.write(f"bootstrap_admin: {email} existe déjà.")
            return
        User.objects.create_superuser(
            email=email,
            password=password,
            first_name=os.getenv("AKIBA_ADMIN_FIRST_NAME") or "Admin",
            last_name=os.getenv("AKIBA_ADMIN_LAST_NAME") or "AKIBA",
        )
        self.stdout.write(self.style.SUCCESS(f"bootstrap_admin: administrateur {email} créé."))
