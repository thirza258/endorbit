# Endorbit

**A public, guest-first social e-commerce simulation platform.**

Endorbit is a shared marketplace where anyone can publish a product, discover
other people's listings, fill a multi-seller cart, complete a realistic simulated
checkout, manage incoming seller orders, and leave verified reviews. Every price,
payment, order status and delivery is fictional. No real money moves and no
physical shipment occurs.

> **Simulation notice:** This is a simulated purchase. No real payment is made
> and no physical shipment will occur. Endorbit never asks for card numbers,
> CVVs, bank accounts, OTPs or wallet credentials.

---

## What is included

### Marketplace
- Public homepage with hero, categories, featured/trending/recent/best-rated/
  popular/recommended sections, new sellers and a privacy-safe activity feed.
- Product discovery with debounced-style search, hierarchical categories, price/
  rating/condition/brand/availability filters, seven sort modes and pagination.
- Rich product detail pages with gallery, variants, seller card, specifications,
  verified reviews, similar products and report action.
- Guest and registered sellers, drafts, paused/archived listings, stock and
  per-order purchase limits.
- Image uploads with MIME, size and Pillow validation; primary image and ordering.

### Simulated commerce
- Persistent guest identity backed by a random, server-side session and an
  HttpOnly cookie — no fingerprinting, no registration wall.
- Persistent cart for guests and accounts, variant-aware pricing, multi-seller
  grouping and backend-validated totals.
- Multi-step checkout: review → delivery → payment → confirmation.
- Fictional delivery methods and payment methods only.
- Atomic inventory reservation with row-level locking, idempotency keys and
  duplicate-submission protection.
- One seller order per seller in a multi-seller checkout, grouped under a parent
  checkout reference.
- Full order lifecycle: pending, confirmed, processing, ready for shipment,
  shipped, delivered, completed, cancelled, refunded.
- Buyer cancellation window, automatic simulated refund state and inventory
  restoration.
- Immutable item snapshots so historical orders survive listing edits/deletion.

### Community
- Verified reviews only after a delivered/completed simulated purchase, with
  rating aggregates recalculated on create/edit/delete.
- Wishlist/favourites, seller public storefronts, seller ratings and completed
  order counts.
- In-app notifications for order events, reviews, favourites, low stock and
  moderation outcomes.
- Product reports and an admin moderation queue with audit logging.
- Guest-to-account migration: registering or signing in carries over the guest's
  cart, listings, orders, reviews, wishlist and notifications.

### AI discovery
- Natural-language product assistant that extracts budget and category, searches
  the **live marketplace catalogue**, ranks results and explains each match.
- Works without an API key using deterministic retrieval and explanations.
  Adding a DeepSeek/OpenAI key only enables a prose summary; the model never
  sets prices, changes inventory or invents products.
- No dependency on the old static Flipkart dataset.

### Admin & safety
- Staff-only moderation dashboard at `/moderation` (Django admin remains at `/admin/`): overview metrics, products, reports, identities,
  categories, simulated transactions and audit log.
- Guest listing limits, checkout/review/report rate limits, suspension controls.
- CSRF double-submit protection, IDOR ownership checks, role-based admin access,
  secure upload validation and audit events.
- Django admin available at `/admin/` for lower-level operations.

---

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Django 6, Django REST Framework, service-layer business logic |
| Database | PostgreSQL in Docker (SQLite for local development) |
| Cache/limits | Redis in Docker (LocMem fallback locally) |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| State/data | TanStack Query, Zustand, React Hook Form, Zod |
| Charts | Recharts |
| Icons/animation | Lucide, Framer Motion |
| AI | Live-catalogue retrieval + optional DeepSeek/OpenAI explanation |
| Serving | Gunicorn + WhiteNoise, React build served by Django |

### Backend domains

```
accounts/          guest identities, profiles, seller profiles, audit log, auth
marketplace/       categories, products, images, variants, search, home feed
carts/             persistent carts and backend-calculated summaries
orders/            checkout, seller orders, lifecycle, payments, inventory logs
reviews/           verified reviews and rating aggregates
wishlist/          favourites
notifications/     in-app notification service and endpoints
moderation/        reports, moderation actions, admin APIs
analytics/         seller/buyer overviews and marketplace stats
recommendations/   live-catalogue AI retrieval and explanations
```

The frontend is organised by domain under `endorbit-frontend/src/pages`,
`components`, `lib`, and `store`.

---

## Local development

### 1. Backend

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env        # set DJANGO_SECRET_KEY and DEBUG=true
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 0.0.0.0:8000
```

- API: `http://127.0.0.1:8000/api/v1/`
- API schema: `http://127.0.0.1:8000/schema/`
- Swagger UI: `http://127.0.0.1:8000/docs/`
- Django admin: `http://127.0.0.1:8000/admin/`

### 2. Frontend

```bash
cd endorbit-frontend
npm ci
npm run dev
```

Vite runs at `http://localhost:5173` and proxies `/api` and `/media` to Django.
Open that URL. In development no CORS setup is required because the browser sees
a single origin.

### Demo accounts (created by `seed_demo`)

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `EndorbitAdmin123!` |
| Seller/buyer | `alice`, `bob`, `charlie`, `diana` | `Endorbit123!` |

**Change the admin password before any public deployment.**

The seed creates 11 categories, 30 listings (including a guest seller), completed
and active simulated orders, verified reviews and varied stock/variants. It is
idempotent and safe to run again.

---

## Docker deployment — public port **9010**

Endorbit deliberately exposes a non-standard port. The default mapping is:

```
host 9010  →  container 8731
```

No port 80 or 8080 is used. Change the public host port with `ENDORBIT_PORT`
(the container continues to listen on 8731 internally).

```bash
cp .env.example .env
# Set at minimum:
#   DEBUG=false
#   DJANGO_SECRET_KEY=<long random value>
#   POSTGRES_PASSWORD=<strong password>
#   DJANGO_ALLOWED_HOSTS=your-domain.example
#   CSRF_TRUSTED_ORIGINS=https://your-domain.example
#   CORS_ALLOWED_ORIGINS=https://your-domain.example
#   COOKIE_SECURE=true        (only when serving over HTTPS)
#   SECURE_SSL_REDIRECT=true  (only when serving over HTTPS)

docker compose up -d --build
```

Then open:

```
http://localhost:9010
```

What Compose starts:

- `web` — Django + Gunicorn + built React storefront (healthcheck enabled)
- `db` — PostgreSQL 16 with a persistent volume
- `redis` — Redis for cache-backed rate limiting

Only the web port is published. PostgreSQL and Redis stay on the internal Docker
network. Media and collected static files use named volumes.

Useful commands:

```bash
docker compose logs -f web
docker compose exec web python manage.py createsuperuser
docker compose exec web python manage.py seed_demo
docker compose down            # keep volumes
docker compose down -v         # delete database/media volumes
```

### Running the frontend from Django

The Docker image builds the React app and copies it to `frontend-dist/`. Django
serves the SPA through WhiteNoise, with `/api/`, `/admin/`, `/docs/` and
`/schema/` reserved for the backend. For a manual production-style run:

```bash
cd endorbit-frontend && npm ci && npm run build
cp -r dist ../frontend-dist
cd .. && python manage.py collectstatic --noinput
gunicorn endorbit.wsgi:application --bind 0.0.0.0:8731
```

### Environment variables

| Variable | Purpose |
|---|---|
| `DEBUG` | `true` locally; `false` in Docker by default |
| `DJANGO_SECRET_KEY` | Required when `DEBUG=false` |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated hosts |
| `DATABASE_URL` | PostgreSQL URL; empty = local SQLite |
| `REDIS_URL` | Enables Redis cache/rate limiting |
| `COOKIE_SECURE` | Mark session/guest/CSRF cookies `Secure` |
| `SECURE_SSL_REDIRECT` | Redirect HTTP to HTTPS behind a proxy |
| `CORS_ALLOWED_ORIGINS` | Credentialed API origins for split frontend |
| `CSRF_TRUSTED_ORIGINS` | Trusted origins for Django admin CSRF |
| `SITE_BASE_URL` | Canonical public URL used in sitemap and robots.txt |
| `ENDORBIT_PORT` | Host port published by Compose (default 9010) |
| `SEED_DEMO` | Seed the demo marketplace on container start |
| `OPENROUTER_API_KEY` | Optional OpenRouter key for recommendation prose |
| `OPENROUTER_BASE_URL` | OpenRouter API base URL (default `https://openrouter.ai/api/v1`) |
| `OPENROUTER_MODEL` | Fixed model when free-model shuffling is disabled |
| `OPENROUTER_SHUFFLE_FREE_MODELS` | Shuffle free models per request (default `true`) |
| `OPENROUTER_MAX_MODEL_ATTEMPTS` | Free models tried before falling back to rule-based prose (default `3`) |
| `OPENROUTER_FREE_MODELS` | Optional comma-separated free model pool override |
| `DEEPSEEK_API_KEY` / `OPENAI_API_KEY` | Legacy fallback when OpenRouter is not configured |
| `CANCELLATION_WINDOW_HOURS` | Buyer cancellation window (default 24) |
| `GUEST_*` | Guest listing/checkout limits |
| `PRODUCT_IMAGE_MAX_BYTES` | Upload size limit (default 5 MB) |

---

## Testing

```bash
python manage.py test
```

The suite covers:

- guest identity cookie, persistence, suspension, registration migration and
  CSRF enforcement
- product creation, ownership/IDOR, guest listing limits, search filters, image
  validation and one-view-per-hour counting
- cart persistence, variants, own-product blocking and quantity caps
- checkout success, idempotency, multi-seller orders, insufficient stock,
  cancellation/inventory restoration, cancellation windows, seller transitions
  and payment-credential rejection
- verified review eligibility, duplicates, ownership and rating recalculation
- moderation reports, staff authorization, suspension, category management
- AI budget parsing, live-catalogue retrieval, category constraints and
  out-of-budget exclusion

---

## Key API routes (all under `/api/v1/`)

| Area | Routes |
|---|---|
| Auth | `auth/me/`, `auth/register/`, `auth/login/`, `auth/logout/`, `auth/profile/`, `auth/csrf/` |
| Marketplace | `home/`, `products/`, `products/<slug>/`, `categories/`, `sellers/<id>/`, `activity/` |
| Cart | `cart/`, `cart/items/`, `cart/items/<id>/`, `cart/clear/` |
| Checkout | `checkout/preview/`, `checkout/`, `checkout/<reference>/` |
| Orders | `orders/`, `orders/<number>/`, `orders/<number>/cancel/`, `seller/orders/`, `seller/orders/<number>/transition/` |
| Seller | `seller/products/`, `seller/overview/`, `seller/analytics/` |
| Reviews | `products/<slug>/reviews/`, `reviews/eligible/`, `reviews/`, `reviews/<id>/` |
| Wishlist | `wishlist/`, `wishlist/toggle/` |
| Reviews page | `reviews/mine/`, `reviews/eligible/` |
| Notifications | `notifications/`, `notifications/unread-count/`, `notifications/read-all/` |
| AI | `ai/recommend/`, `ai/status/`, `ai/recommended/` |
| SEO | `sitemap.xml`, `robots.txt` |
| Reports/admin | `reports/`, `admin/stats/`, `admin/products/`, `admin/reports/`, `admin/identities/`, `admin/categories/`, `admin/transactions/`, `admin/audit-log/` |

---

## Architecture notes

- **Guest identity** is a `GuestSession` row with a random UUID. The cookie is
  HttpOnly, SameSite=Lax, and refers only to the server-side session. Expired
  sessions are rotated. Adding `Secure` is controlled by `COOKIE_SECURE`.
- **CSRF** is a double-submit token: every API mutation must send
  `X-CSRF-Token` matching the `endorbit_csrf` cookie. Django's admin keeps its
  standard CSRF protection.
- **Ownership** is always checked server-side: a seller can only edit their own
  products/orders; buyers can only see their own checkouts; sellers and buyers
  cannot be the same identity for a purchase.
- **Checkout atomicity** uses `select_for_update()` on products/variants,
  per-product quantity aggregation before decrementing, a unique idempotency key,
  inventory logs and an outer database transaction. PostgreSQL provides real row
  locks; SQLite is for local convenience only.
- **Historical integrity** comes from `OrderItem` snapshots (product name, price,
  variant, seller, image) and `OrderStatusHistory`.
- **AI isolation** means recommendations are read-only: they query published
  listings and never mutate prices, stock, ownership or payment state.
- **SEO** is live: `/sitemap.xml` is generated from published listings,
  categories and seller storefronts, and `/robots.txt` points crawlers at it.
- **Media** is stored under `MEDIA_ROOT` and served by Django at `/media/` in
  this standalone deployment. For high-traffic production, place media on an
  S3-compatible bucket or serve the directory from Nginx/WhiteNoise.

---

## Simulation policy (summary)

- No real payments, card data, bank accounts, OTPs or financial transfers.
- No real shipping. Delivery addresses and statuses are fictional.
- Listings are user-generated and not authenticity-verified.
- Guest identities are temporary; registration migrates activity.
- Rates, limits, moderation and suspension apply to protect the community.
- All sales, conversion and revenue metrics are explicitly simulated.

Read the full in-app policy at `/simulation-policy` and the product overview at
`/about`.

---

## Licence / status

This is a demonstration platform. Use it to explore marketplace UX, Django/DRF
architecture, guest identity design and full-stack commerce flows — not to sell
real goods or process real money.
