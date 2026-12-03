# Iniformku

**Open-source AI form builder with a built-in URL shortener and custom domains.**

Describe a form in plain words ("registration for a 2-day workshop with meal preference") and Iniformku
builds it. Edit everything by hand in a Google-Forms-style builder, publish it, collect responses, and
share it with a short link — on your own domain if you like.

> *Iniformku* comes from Indonesian *"ini form-ku"*: "this is my form".

## Features

**Forms**
- **Prompt to form** — generate a complete form from a description (any language), powered by Claude.
- **Edit with AI** — "add a T-shirt size question", "translate to Indonesian", "make phone optional".
- **Manual builder** — 10 field types (short answer, paragraph, email, number, phone, date, multiple choice,
  checkboxes, dropdown, 1–5 rating), required rules, help text, reorder, duplicate, live preview.
- **Responses** — per-question charts for choice/rating questions, a response table, CSV export
  (formula-injection safe), open/close responses, custom confirmation message.
- Server-side validation of every submission and a honeypot against bots.
- Per-user and server-wide AI quotas so a public instance can't run up your API bill.

**Short links**
- Random 6-character codes or your own **custom alias** (`/workshop-2026`).
- Click counting, copy button, one click from a form to a short link.

**Custom domains**
- Add `go.yourbrand.com`, verify ownership with a DNS TXT record, CNAME it to your server.
- Short links on the custom domain (`go.yourbrand.com/promo`), forms too (`go.yourbrand.com/f/<slug>`),
  plus an optional redirect for the domain root.
- Automatic HTTPS for custom domains via Caddy on-demand TLS (config included).

## Tech stack

Next.js 15 (App Router, server actions) · TypeScript · Prisma (SQLite by default, PostgreSQL supported) ·
Tailwind CSS 4 · Anthropic Claude API (structured outputs) · JWT cookie sessions (jose + bcrypt).

## Quick start (local)

Requirements: Node.js 20+.

```bash
git clone https://github.com/rusdiunp/iniformku.git
cd iniformku
cp .env.example .env        # then set AUTH_SECRET and ANTHROPIC_API_KEY
npm install
npm run db:push             # creates the SQLite database
npm run dev
```

Open http://localhost:3000, create an account and make a form.
Without `ANTHROPIC_API_KEY` everything works except AI generation.

### Testing custom domains locally

Browsers resolve every `*.localhost` name to your machine, and in development Iniformku auto-verifies
`*.localhost` domains. Add `go.localhost` on the Domains page, create a link on it, then open
`http://go.localhost:3000/<alias>`.

## Configuration

| Variable | Description |
|---|---|
| `APP_URL` | Public URL of the main app, e.g. `https://app.example.com`. Any other host is treated as a custom domain. |
| `DATABASE_URL` | `file:./dev.db` for SQLite, or a `postgresql://` URL (see [SQLite or PostgreSQL?](#sqlite-or-postgresql)). |
| `POSTGRES_PASSWORD` | Only for `docker-compose.postgres.yml`: password of the bundled PostgreSQL. Letters and digits only (`openssl rand -hex 24`). |
| `AUTH_SECRET` | Long random string used to sign sessions (`openssl rand -base64 32`). Required in production. |
| `ANTHROPIC_API_KEY` | Claude API key for prompt-to-form. Optional. |
| `AI_MODEL` | Claude model ID. Default `claude-opus-5-5`. |
| `AI_DAILY_LIMIT_PER_USER` | AI generations (new form or "Edit with AI") per user per rolling 24 hours. Default `20`, `0` = unlimited. |
| `AI_DAILY_LIMIT_TOTAL` | Cap on AI generations across all users per rolling 24 hours, to bound your API bill. Default `0` (no cap). |
| `CNAME_TARGET` | Hostname users should CNAME their domains to (shown in the setup instructions). |
| `ALLOW_REGISTRATION` | Set to `false` to close sign-ups once the first account exists. |

### SQLite or PostgreSQL?

- **SQLite** (default) needs no setup and is fine for personal, team or community instances.
  It allows one writer at a time, and every short-link click, form submission and AI call is a write,
  so a link shared to a large audience at once can hit "database is locked".
- **PostgreSQL** handles many concurrent writes and lets you run more than one app server.
  Use it for a public instance. Start with it if you can: moving existing data from SQLite later
  means migrating rows with a script, not just changing a setting.

Prisma can't switch providers through an env var, so run it through `scripts/prisma.mjs`
(`npm run db:push`, `npm run prisma -- studio`, …). It uses PostgreSQL whenever `DATABASE_URL` starts
with `postgres://` or `postgresql://` (generating `prisma/schema.postgresql.prisma` from
`schema.prisma`) and SQLite otherwise. `prisma/schema.prisma` stays the only schema you edit.

**Local development on PostgreSQL:** set `DATABASE_URL=postgresql://user:pass@localhost:5432/iniformku`
in `.env`, run `npm run db:push`, then restart `npm run dev`. Switching back works the same way.

## Deploying with custom domains

The included `docker-compose.yml` runs Iniformku behind [Caddy](https://caddyserver.com), which obtains
TLS certificates automatically — for your app domain and, on first request, for each custom domain.
Before issuing a certificate Caddy calls `GET /api/domains/allowed?domain=…`, which only says yes for
the app hostname and **verified** custom domains, so nobody can make your server request certificates
for arbitrary names.

1. Point `app.yourdomain.com` and `cname.yourdomain.com` (A records) to your server.
2. Fill in `.env`: `APP_URL=https://app.yourdomain.com`, `CNAME_TARGET=cname.yourdomain.com`,
   `AUTH_SECRET=…`, `ANTHROPIC_API_KEY=…`.
3. Start it:
   - **SQLite:** `docker compose up -d`. The database is stored on the `iniformku-data` volume
     (`DATABASE_URL` from `.env` is ignored, so a relative path can't put it inside the container).
   - **PostgreSQL:** also set `POSTGRES_PASSWORD` in `.env`, then
     `docker compose -f docker-compose.yml -f docker-compose.postgres.yml up -d --build`.
     This adds a PostgreSQL 17 container with its data on the `postgres-data` volume and builds
     the app for PostgreSQL. Back up with
     `docker compose -f docker-compose.yml -f docker-compose.postgres.yml exec postgres pg_dump -U iniformku iniformku > backup.sql`.

The container applies the schema on every start (`prisma db push`), so new tables from an update
are created automatically.

A user adding `go.theirbrand.com` then creates:

| Type | Name | Value |
|---|---|---|
| CNAME | `go.theirbrand.com` | `cname.yourdomain.com` |
| TXT | `_iniformku.go.theirbrand.com` | `iniformku-verify=<token shown in the dashboard>` |

…and clicks **Verify**. Apex domains (`theirbrand.com`) need an A/ALIAS record instead of a CNAME.

Deploying on Vercel or another platform instead? Host-based routing works the same; add custom domains
to the platform as well so it routes them and issues certificates.

## How routing works

`src/middleware.ts` looks at the `Host` header:

- **Main domain** → the normal app. `/<alias>` resolves short links (`src/app/[alias]/route.ts`);
  reserved paths like `dashboard`, `login`, `f` and `api` can't be used as aliases.
- **Any other host** → `/f/<slug>` serves forms owned by that domain's owner; everything else is
  rewritten to `/cd/<host>/<path>`, which resolves the link for that domain.

## Project structure

```
prisma/schema.prisma        data model: User, Form, Response, Link, Domain, AiUsage
scripts/prisma.mjs          runs Prisma for SQLite or PostgreSQL based on DATABASE_URL
src/middleware.ts           host-based routing + dashboard auth guard
src/lib/ai.ts               Claude prompt-to-form / revise-with-AI
src/lib/ai-quota.ts         per-user and server-wide AI quotas
src/lib/forms.ts            field types, schema, submission validation
src/lib/links.ts            alias rules, URL normalisation
src/lib/domains.ts          domain parsing, DNS TXT verification
src/app/dashboard/...       forms, builder, responses, links, domains
src/app/f/[slug]            public form page
src/app/[alias]             short-link redirect (main domain)
src/app/cd/[host]/...       short-link redirect (custom domains)
src/app/api/...             submit endpoint, CSV export, Caddy ask endpoint
```

## Roadmap ideas

- Per-click analytics (referrer, country, device) and charts
- QR codes for short links
- Form logic (show question if…), sections/pages, file uploads
- Webhooks / Google Sheets sync for new responses
- Teams and shared workspaces, OAuth login
- Rate limiting for public endpoints (submissions, redirects), link expiry and password-protected links
- UI translations (Bahasa Indonesia first)

## Bahasa Indonesia (ringkas)

Iniformku adalah aplikasi open-source mirip Google Form: cukup tulis prompt dan form langsung jadi, atau
susun manual di builder. Sudah termasuk pemendek URL dengan alias kustom dan dukungan domain sendiri
(verifikasi lewat DNS TXT, HTTPS otomatis lewat Caddy). Jalankan lokal dengan langkah *Quick start* di atas.

## Contributing

Issues and pull requests are welcome. Please run `npm run typecheck` and `npm run build` before opening a PR.

## License

[MIT](LICENSE)
