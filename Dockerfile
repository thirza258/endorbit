# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Stage 1 — build the React storefront
# ---------------------------------------------------------------------------
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend

COPY endorbit-frontend/package.json endorbit-frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY endorbit-frontend/ ./
RUN npm run build

# ---------------------------------------------------------------------------
# Stage 2 — Django API + static storefront
# ---------------------------------------------------------------------------
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8731 \
    WEB_CONCURRENCY=3

WORKDIR /app

# Endorbit intentionally publishes a non-standard port. Override PORT and the
# compose port mapping together if you need a different one.
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY manage.py ./
COPY endorbit/ ./endorbit/
COPY accounts/ ./accounts/
COPY marketplace/ ./marketplace/
COPY carts/ ./carts/
COPY orders/ ./orders/
COPY reviews/ ./reviews/
COPY wishlist/ ./wishlist/
COPY notifications/ ./notifications/
COPY moderation/ ./moderation/
COPY analytics/ ./analytics/
COPY recommendations/ ./recommendations/
COPY templates/ ./templates/

COPY --from=frontend-builder /app/frontend/dist/ ./frontend-dist/
COPY docker-entrypoint.sh ./

RUN chmod +x docker-entrypoint.sh \
    && mkdir -p media staticfiles

EXPOSE 8731

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD python -c "import os,urllib.request; urllib.request.urlopen(f\"http://127.0.0.1:{os.environ.get('PORT','8731')}/api/v1/stats/\", timeout=3)"

ENTRYPOINT ["./docker-entrypoint.sh"]