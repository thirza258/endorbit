#!/bin/sh
set -eu

PORT="${PORT:-8731}"

echo "==> Endorbit simulation server starting on port ${PORT}"
echo "==> Collecting static files"
python manage.py collectstatic --noinput

echo "==> Applying database migrations"
python manage.py migrate --noinput

if [ "${SEED_DEMO:-true}" = "true" ]; then
  echo "==> Seeding demo marketplace (idempotent)"
  python manage.py seed_demo
fi

echo "==> Starting Gunicorn"
exec gunicorn endorbit.wsgi:application \
  --bind "0.0.0.0:${PORT}" \
  --workers "${WEB_CONCURRENCY:-3}" \
  --timeout 120 \
  --access-logfile - \
  --error-logfile -