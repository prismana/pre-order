# Open Pre-Order

A production-ready pre-order tracking app built with **Bun**, **Hono**, **SQLite (bun:sqlite)** + **Drizzle ORM**, and server-rendered views using **Tailwind CSS**, **Alpine.js**, and **HTMX**.

- Public pre-order page with live quota, validation, and a WhatsApp confirmation screen.
- Admin login, dashboard metrics, search/filter, status switcher, and CSV export.
- Configurable batch (name, description, target date, quota, item catalog) from an admin settings page.

---

## 1. Requirements

- [Bun](https://bun.sh) **1.2 or newer** (developed on 1.4.5)
- No external database server — SQLite is embedded.

Check your version:

```bash
bun --version
```

## 2. Install

```bash
bun install
```

## 3. Configure environment

Copy the example file and adjust values:

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | no | `3000` | HTTP port |
| `NODE_ENV` | no | `development` | Use `production` when deployed |
| `DATABASE_PATH` | no | `./data/app.db` | SQLite file (created automatically) |
| `PUBLIC_DIR` | no | `./public` | Static assets directory |
| `SESSION_SECRET` | in production | random (dev only) | 32+ chars, signs session cookies |
| `ADMIN_USERNAME` | no | `admin` | Bootstrap admin username (used by seed) |
| `ADMIN_PASSWORD` | no | `admin12345` | Bootstrap admin password (used by seed) |
| `TRUST_PROXY` | no | `false` | Trust `X-Forwarded-For` for rate limiting |

> Generate a strong secret: `bun -e "console.log(crypto.randomUUID() + crypto.randomUUID())"`

## 4. Set up the database

```bash
bun run migrate   # creates tables (idempotent)
bun run seed      # creates admin user + sample orders
```

The seed script is safe to re-run: it will not duplicate the admin user and only inserts sample orders when the orders table is empty.

**Default login:** `admin` / `admin12345` (change `ADMIN_PASSWORD` before seeding in production).

## 5. Run the app

```bash
bun run dev
```

Open:

- Customer page: <http://localhost:3000/>
- Admin login: <http://localhost:3000/admin/login>
- Health check: <http://localhost:3000/healthz>

`dev` runs `bun run --watch src/index.ts`, so the server restarts on file changes.

## 6. Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `dev` | `bun run --watch src/index.ts` | Development server with reload |
| `start` | `bun run src/index.ts` | Run from source |
| `build` | `bun build src/index.ts --target bun --outdir dist --minify` | Bundle for deployment |
| `start:prod` | `bun run dist/index.js` | Run the built bundle |
| `migrate` | `bun run src/db/migrate.ts` | Apply pending migrations |
| `seed` | `bun run src/seed.ts` | Create admin user + sample data |
| `test` | `bun test` | Run the test suite (in-memory SQLite) |
| `typecheck` | `bun check` | Static type checking |
| `db:generate` | `drizzle-kit generate` | Generate a SQL diff with drizzle-kit (review it, then add it to `src/db/migrations.ts`) |
| `db:studio` | `drizzle-kit studio` | Browse the SQLite database |

## 7. Production deployment

```bash
NODE_ENV=production \
SESSION_SECRET="<32+ character secret>" \
bun run migrate && bun run seed && bun run build
bun run dist/index.js
```

Notes:

- Serve over HTTPS so `Secure` cookies are sent (session cookies get `secure` when `NODE_ENV=production`).
- `public/` must be present next to the working directory (or set `PUBLIC_DIR`).
- The bundle keeps the migration SQL embedded, so no extra files are needed for migrations.

## 8. Project structure

```
src/
  index.ts            Hono app, middleware, error handling
  config.ts           Environment configuration
  db/
    schema.ts         Drizzle schema (users, sessions, orders, settings)
    client.ts         bun:sqlite connection + Drizzle instance
    migrate.ts        Migration runner
    migrations.ts     Embedded migrations
  lib/
    auth.ts           Password hashing, sessions, admin middleware
    csrf.ts           Double-submit-cookie CSRF defence
    orders.ts         Quota enforcement, queries, CSV data
    settings.ts       Batch configuration
    validation.ts     Zod schemas + input sanitisation
    format.ts         Currency/date/WhatsApp helpers
    csv.ts            CSV writer (formula-injection safe)
    rate-limit.ts     Login rate limiting
  routes/
    public.ts         `/`, `/orders`, `/order-success/:id`
    admin.ts          Login, dashboard, orders, settings
  views/
    layout.ts         HTML shell (Tailwind/Alpine/HTMX CDNs)
    home.ts           Public page composition
    home-hero.ts      Batch hero + quota
    home-form.ts      Pre-order form
    order-success.ts  Success screen + WhatsApp CTA
    login.ts          Admin login
    dashboard.ts      Metrics, table, filters, CSV link
    settings.ts       Batch/store configuration
    components.ts     Shared icons and UI primitives
  seed.ts             Admin bootstrap + sample orders
public/static/        app.css, app.js, favicon.svg
test/                 bun:test suites (in-memory SQLite)
drizzle.config.ts     drizzle-kit config for `db:generate` / `db:studio`
```

## 9. Tests

```bash
bun test
```

The suites boot the real Hono app against an in-memory SQLite database, so they never touch `data/app.db`. They cover CSRF rejection, validation, quota enforcement, login/session handling, HTMX status updates, filtering, CSV export, and settings validation.

## 10. Configuration in the UI

Log in and open **Pengaturan** to change:

- Store name, batch name/description, target fulfilment date
- Batch quota and open/closed toggle
- Store WhatsApp number (used by the "Konfirmasi via WhatsApp" button)
- Item catalog (JSON: `[{ "id": "...", "name": "...", "price": 125000 }]`)

Quota usage counts every order that is **not** cancelled.

## 11. Security notes

- Passwords are hashed with `Bun.password` (Argon2id by default).
- Session IDs are random, stored as SHA-256 hashes, and signed with `SESSION_SECRET`; expired sessions are purged.
- CSRF: double-submit cookie plus `Origin` validation; HTMX requests send `X-CSRF-Token`.
- Input is trimmed, stripped of control characters, length-limited, and validated with Zod; output is HTML-escaped.
- All SQL goes through Drizzle parameter binding; `LIKE` searches escape wildcards.
- Security headers (CSP, `X-Frame-Options`, `Referrer-Policy`, etc.) are applied globally.
- Login attempts are rate limited (8 per 5 minutes per IP+username).
- CSV export prevents spreadsheet formula injection.

## 12. Troubleshooting

- **Port already in use** — set `PORT=3001` in `.env`.
- **`SESSION_SECRET is required in production`** — provide a 32+ char secret when `NODE_ENV=production`.
- **Styles missing** — Tailwind, Alpine, and HTMX load from CDNs; check network access. Self-host them for offline deployments.
- **Reset local data** — stop the server, delete `data/app.db*`, then `bun run migrate && bun run seed`.
- **Session lost after restart** — expected in development when `SESSION_SECRET` is not set (ephemeral secret).
