#!/bin/sh
# Build step of the backend service on Vercel (see vercel.json).
# Only a production deployment touches the database: a preview must never migrate it.
set -e

case "${VERCEL_ENV:-}" in
  production) ;;
  "")
    echo "[akiba] VERCEL_ENV est absente : cochez « Automatically expose System Environment Variables »" \
      "dans Settings > Environment Variables (docs/VERCEL.md)." >&2
    exit 1
    ;;
  *)
    echo "[akiba] déploiement ${VERCEL_ENV} : aucune migration."
    exit 0
    ;;
esac

# Migrations need a direct connection, not the shared one the application uses.
DATABASE_URL="${DATABASE_URL_UNPOOLED:-${DATABASE_URL:-}}"
if [ -z "$DATABASE_URL" ]; then
  echo "[akiba] DATABASE_URL est absente : reliez la base au projet Vercel (docs/VERCEL.md)." >&2
  exit 1
fi
export DATABASE_URL

python manage.py migrate --noinput

# Creates the first ADMIN only when AKIBA_ADMIN_EMAIL / AKIBA_ADMIN_PASSWORD are set (idempotent).
if [ -n "${AKIBA_ADMIN_EMAIL:-}" ] && [ -n "${AKIBA_ADMIN_PASSWORD:-}" ]; then
  python manage.py bootstrap_admin
fi
