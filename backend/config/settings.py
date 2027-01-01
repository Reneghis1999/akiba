"""
AKIBA — Django settings.

Every value that differs between environments is read from the environment
(see .env.example). Development defaults are safe for a laptop; production
refuses to start with an insecure secret key.
"""

from datetime import timedelta
from pathlib import Path
import os
import sys

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv
from psycopg.conninfo import conninfo_to_dict


BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")


def env_list(name: str, default: str) -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


def env_bool(name: str, default: str) -> bool:
    return os.getenv(name, default).strip().lower() in {"1", "true", "yes", "on"}


# On Vercel, Django is a private service: only the frontend service reaches it, over an
# internal address chosen by Vercel for each deployment (see vercel.json).
ON_VERCEL = bool(os.getenv("VERCEL"))


# ============================================================
# SECURITY
# ============================================================

DEBUG = env_bool("DJANGO_DEBUG", "False" if ON_VERCEL else "True")

MIN_SECRET_KEY_LENGTH = 32
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "")
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured("DJANGO_SECRET_KEY must be set when DJANGO_DEBUG is False.")
    SECRET_KEY = "django-insecure-development-only-key"
elif not DEBUG and (len(SECRET_KEY) < MIN_SECRET_KEY_LENGTH or SECRET_KEY.startswith("django-insecure")):
    # It signs the session tokens: whoever guesses it can sign in as anyone.
    raise ImproperlyConfigured(f"DJANGO_SECRET_KEY must be random, {MIN_SECRET_KEY_LENGTH} characters at least.")

# The internal Vercel address is not known in advance, and nobody else can reach it.
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "*" if ON_VERCEL else "localhost,127.0.0.1")

CSRF_TRUSTED_ORIGINS = env_list("DJANGO_CSRF_TRUSTED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", "False" if ON_VERCEL else "True")
    SECURE_HSTS_SECONDS = int(os.getenv("DJANGO_SECURE_HSTS_SECONDS", "31536000"))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    # Health checks from inside the Docker network must not be redirected.
    SECURE_REDIRECT_EXEMPT = [r"^api/health/$"]

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"


# ============================================================
# APPLICATIONS
# ============================================================

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",

    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "drf_spectacular",

    "users",
    "clients",
    "wallets",
    "transactions",
    "dashboard",
    "documents",
]

AUTH_USER_MODEL = "users.User"


# ============================================================
# MIDDLEWARE
# ============================================================

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    # Serves collected static files (admin, browsable API) from gunicorn.
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"


# ============================================================
# DATABASE
# ============================================================

def database_from_url(url: str) -> dict:
    """Django settings for a hosted PostgreSQL such as Neon, encrypted unless the URL says otherwise."""
    params = conninfo_to_dict(url)
    return {
        "NAME": params.pop("dbname", ""),
        "USER": params.pop("user", ""),
        "PASSWORD": params.pop("password", ""),
        "HOST": params.pop("host", ""),
        "PORT": params.pop("port", ""),
        "OPTIONS": {"sslmode": "require", **params},
        # Hosted poolers share connections between transactions: no cursor may outlive one.
        "DISABLE_SERVER_SIDE_CURSORS": True,
    }


# DATABASE_URL, when set, replaces every POSTGRES_* variable.
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "CONN_MAX_AGE": int(os.getenv("POSTGRES_CONN_MAX_AGE", "60")),
        "CONN_HEALTH_CHECKS": True,
        **(
            database_from_url(DATABASE_URL)
            if DATABASE_URL
            else {
                "NAME": os.getenv("POSTGRES_DB", "akiba"),
                "USER": os.getenv("POSTGRES_USER", "akiba"),
                "PASSWORD": os.getenv("POSTGRES_PASSWORD", "akiba"),
                "HOST": os.getenv("POSTGRES_HOST", "localhost"),
                "PORT": os.getenv("POSTGRES_PORT", "5432"),
            }
        ),
    }
}


# ============================================================
# CACHE
# ============================================================
# Holds the login attempt counters. Stored in PostgreSQL so that every gunicorn
# worker sees the same count (the table is created by a users migration).

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "akiba_cache",
    }
}


# ============================================================
# DJANGO REST FRAMEWORK
# ============================================================

REST_FRAMEWORK = {
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "core.permissions.IsStaffMember",
    ],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PAGINATION_CLASS": "core.pagination.StandardPagination",
    "PAGE_SIZE": 10,
    "EXCEPTION_HANDLER": "core.exceptions.api_exception_handler",
    "DEFAULT_THROTTLE_CLASSES": [],
    "DEFAULT_THROTTLE_RATES": {
        "login": os.getenv("AKIBA_LOGIN_THROTTLE", "10/min"),
        "login_hourly": os.getenv("AKIBA_LOGIN_HOURLY_THROTTLE", "40/hour"),
        "login_address": os.getenv("AKIBA_LOGIN_ADDRESS_THROTTLE", "30/min"),
        "recipient_phone": os.getenv("AKIBA_RECIPIENT_PHONE_THROTTLE", "30/min"),
    },
    "COERCE_DECIMAL_TO_STRING": True,
}

if DEBUG:
    REST_FRAMEWORK["DEFAULT_RENDERER_CLASSES"].append("rest_framework.renderers.BrowsableAPIRenderer")


SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=int(os.getenv("JWT_ACCESS_MINUTES", "15"))),
    # Renewed while AKIBA is in use, so this is how long a session survives once it is left alone.
    "REFRESH_TOKEN_LIFETIME": timedelta(hours=int(os.getenv("JWT_REFRESH_HOURS", "1"))),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "USER_ID_FIELD": "id",
    "USER_ID_CLAIM": "user_id",
    # A new password closes the sessions already open at once, not at the end of their access token.
    "CHECK_REVOKE_TOKEN": True,
}

# However busy a session is, the password is asked again after this long: one working day.
AKIBA_SESSION_LIFETIME = timedelta(hours=int(os.getenv("JWT_SESSION_HOURS", "12")))


# ============================================================
# CORS
# ============================================================
# The Next.js frontend calls Django from its own server (BFF), so browsers
# never need CORS. Allowed origins stay configurable for tools like Swagger.

CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")


# ============================================================
# PASSWORD VALIDATION
# ============================================================

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 10}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]


if "test" in sys.argv:
    # Hashing dominates the suite's run time and is not what it checks.
    PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]


# ============================================================
# INTERNATIONALIZATION
# ============================================================

LANGUAGE_CODE = "fr-fr"
TIME_ZONE = "Africa/Lome"
USE_I18N = True
USE_TZ = True


# ============================================================
# STATIC FILES
# ============================================================

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"
        if DEBUG
        else "whitenoise.storage.CompressedManifestStaticFilesStorage"
    },
}


# ============================================================
# DEFAULT PRIMARY KEY
# ============================================================

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# ============================================================
# BUSINESS RULES
# ============================================================

# Largest single deposit or withdrawal accepted, in FCFA.
AKIBA_MAX_OPERATION_AMOUNT = os.getenv("AKIBA_MAX_OPERATION_AMOUNT", "10000000")


# ============================================================
# API DOCUMENTATION
# ============================================================

SPECTACULAR_SETTINGS = {
    "TITLE": "AKIBA API",
    "DESCRIPTION": (
        "API REST de la plateforme interne AKIBA : agents, clients, wallets, "
        "dépôts, retraits, historique et statistiques.\n\n"
        "Authentification : `POST /api/v1/auth/login/` puis en-tête "
        "`Authorization: Bearer <access>`."
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    "SCHEMA_PATH_PREFIX": r"/api/v1",
    "POSTPROCESSING_HOOKS": [
        "drf_spectacular.hooks.postprocess_schema_enums",
        "core.schema.add_errors_and_permissions",
    ],
    "ENUM_NAME_OVERRIDES": {
        "RoleEnum": "users.models.Role",
        "TransactionTypeEnum": "transactions.models.TransactionType",
        "GenderEnum": "clients.models.Gender",
        "IdentityDocumentTypeEnum": "clients.models.IdentityDocumentType",
    },
}


# ============================================================
# LOGGING
# ============================================================

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"plain": {"format": "%(asctime)s %(levelname)s %(name)s %(message)s"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "plain"}},
    "root": {"handlers": ["console"], "level": os.getenv("DJANGO_LOG_LEVEL", "INFO")},
    "loggers": {"django.db.backends": {"level": "WARNING"}},
}
