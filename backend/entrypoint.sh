#!/bin/sh
# Prepares the database, then hands over to the container command.
set -e

echo "[akiba] attente de PostgreSQL…"
python - <<'PY'
import os, sys, time
import psycopg
# Same rule as config/settings.py: DATABASE_URL, when set, replaces every POSTGRES_* variable.
url = os.getenv("DATABASE_URL", "").strip()
dsn = {"conninfo": url} if url else dict(
    host=os.getenv("POSTGRES_HOST", "localhost"),
    port=os.getenv("POSTGRES_PORT", "5432"),
    dbname=os.getenv("POSTGRES_DB", "akiba"),
    user=os.getenv("POSTGRES_USER", "akiba"),
    password=os.getenv("POSTGRES_PASSWORD", ""),
)
dsn["connect_timeout"] = 3
for attempt in range(30):
    try:
        psycopg.connect(**dsn).close()
        sys.exit(0)
    except psycopg.OperationalError as exc:
        print(f"[akiba] base indisponible ({attempt + 1}/30) : {exc}".strip(), flush=True)
        time.sleep(2)
sys.exit("[akiba] PostgreSQL injoignable, arrêt.")
PY

python manage.py migrate --noinput

if [ "${DJANGO_COLLECTSTATIC:-1}" = "1" ]; then
  python manage.py collectstatic --noinput --verbosity 0
fi

# Creates the first ADMIN only when AKIBA_ADMIN_EMAIL / AKIBA_ADMIN_PASSWORD are set (idempotent).
if [ -n "${AKIBA_ADMIN_EMAIL:-}" ] && [ -n "${AKIBA_ADMIN_PASSWORD:-}" ]; then
  python manage.py bootstrap_admin
fi

exec "$@"
