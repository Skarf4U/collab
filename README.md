# Collab

A lightweight micro-SaaS for Instagram brands to automate creator collaboration intake, estimate payouts, and triage proposals.

- **Public creator intake** at `/apply/[brandSlug]` — a polished, mobile-first flow where creators enter their handle, see a server-calculated payout estimate, and submit a proposal.
- **Admin dashboard** at `/admin` — review proposals by match tier (Green / Yellow / Archived) and workflow status, take actions (approve, reject, email, mark contacted, change status), export CSV, and manage campaign pricing rules.

## Tech stack

- **Next.js 16** (App Router) + **TypeScript**
- **Prisma 7** + **PostgreSQL** (Neon, via the Vercel Marketplace) using the Neon driver adapter
- **Auth.js v5 (NextAuth)** — Credentials provider, JWT sessions, route protection via `proxy.ts`
- **Tailwind CSS v4** + **Motion** (Framer Motion) for animation
- **Zod** for end-to-end validation
- **Vitest** for unit tests

## Architecture notes

- Pricing and evaluation are pure, typed, unit-tested functions in `lib/pricing/`. Payouts are always recalculated server-side; the client estimate is never trusted for persisted data.
- Enrichment is behind a `CreatorEnrichmentProvider` interface (`lib/enrichment/`) with a deterministic mock provider, so real providers (Instagram Graph, Modash, HypeAuditor) can be swapped in later.
- Money is stored in integer cents. Engagement rate and usage multipliers are `Decimal(5,2)`.
- Route handlers are thin and call service functions in `lib/services/`.

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Provision the database

**Option A — Neon via Vercel**

```bash
vercel login
vercel link
vercel integration add neon      # auto-provisions Neon + injects env vars
vercel env pull .env.local       # writes DATABASE_URL / DATABASE_URL_UNPOOLED
```

**Option B — local Postgres**

```bash
createdb collab   # or any local Postgres database
cp .env.example .env.local
# set DATABASE_URL and DATABASE_URL_UNPOOLED to your local connection string
```

Then add an auth secret to `.env.local`:

```bash
echo "AUTH_SECRET=\"$(openssl rand -base64 32)\"" >> .env.local
```

See `.env.example` for all variables. Neon URLs use the serverless adapter; other Postgres URLs use the TCP `pg` adapter automatically.

### 3. Run migrations and seed

```bash
npm run db:migrate      # creates tables (dotenv -e .env.local -- prisma migrate dev)
npm run db:seed         # brand, admin, active campaign, sample proposals
```

### 4. Start the dev server

```bash
npm run dev
```

- Admin: http://localhost:3000/admin (signin `admin@example.com` / `password123`)
- Creator intake: http://localhost:3000/apply/example-studio

### 5. Stripe billing (optional in dev)

Billing is enforced only when `BILLING_ENFORCEMENT="true"`. Leave it `false`
locally unless you are testing the gates.

```bash
# 1. Create Pro/Team products + monthly prices in your Stripe account.
#    Requires STRIPE_SECRET_KEY in .env.local. Prints the price IDs to paste back in.
npm run stripe:seed

# 2. Add the printed IDs to .env.local:
#    STRIPE_PRICE_PRO_MONTHLY=price_...
#    STRIPE_PRICE_TEAM_MONTHLY=price_...

# 3. Forward webhooks to your local server and copy the printed signing secret
#    (whsec_...) into STRIPE_WEBHOOK_SECRET.
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

In the Stripe Dashboard, enable the Customer Portal and allow Pro <-> Team plan
switching so the "Manage subscription" button can change plans. Stripe is the
source of truth; the app's `BrandSubscription` rows are a webhook-synced cache.

No Stripe account? `npx @stripe/cli sandbox create` issues test keys with no
registration. See `.env.example` for every variable.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | `prisma generate` + production build |
| `npm run test` | Run Vitest unit tests |
| `npm run db:migrate` | Run Prisma migrations (dev) |
| `npm run db:deploy` | Apply migrations (prod/CI) |
| `npm run db:seed` | Seed demo data |
| `npm run db:studio` | Open Prisma Studio |

## Project structure

```
app/
  (public)/apply/[brandSlug]/   Public creator intake
  (auth)/brand/signin/           Brand signin
  (auth)/brand/signup/           Brand signup
  (auth)/creator/signin/         Creator signin
  (auth)/creator/signup/         Creator signup
  (auth)/login/                  Legacy redirect to brand signin
  admin/                        Authenticated dashboard (proposals, campaigns)
  api/public/                   Intake routes (start, estimate, submit)
  api/admin/                    Campaign + proposal admin routes
components/intake/              Creator intake UI
components/admin/               Admin dashboard UI
components/ui/                  Shared primitives
lib/pricing/                    Pure pricing + evaluation (unit tested)
lib/enrichment/                 Provider interface + mock provider
lib/services/                   DB-backed service functions
lib/validation/                 Zod schemas
lib/csv/                        CSV export (formula-injection safe)
prisma/                         Schema + seed
auth.ts, auth.config.ts         Auth.js setup
proxy.ts                        Route protection (Next.js 16 proxy)
```

## Testing

```bash
npm run test
```

Covers payout calculation (usage multipliers, rounding, zero deliverables) and proposal evaluation (gatekeeper thresholds, Green/Yellow/Archived tiering).
