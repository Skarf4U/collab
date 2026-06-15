# Product Requirements Document: Collab — Billing, Subscriptions & Tier Enforcement

**Document ID:** `collabs-billing-prd.md`  
**Status:** Draft for implementation  
**Depends on:** [`collabs-prd.md`](./collabs-prd.md), [`collabs-pricing-page-prd.md`](./collabs-pricing-page-prd.md)  
**Builds on:** [`lib/marketing/plans.ts`](./lib/marketing/plans.ts) (tier definitions shipped)  
**Last updated:** 2026-06-12

---

## 1. Purpose of this document

The marketing pricing page (`/pricing`) and [`lib/marketing/plans.ts`](./lib/marketing/plans.ts) define **what** Collab sells (Pro and Team). **This PRD defines how to collect payment, persist subscription state, and enforce tier limits** across the admin dashboard and public intake surfaces.

**Product intent:** Brand workspaces pay monthly via Stripe. Entitlements (seats, active campaigns, proposal volume) derive from the subscribed plan. Creators never interact with billing.

**Billing owner:** `Brand` (not `User`). One Stripe Customer per brand; one active subscription per brand.

---

## 2. Current state (as of pricing page ship)

| Area | Today | Gap |
| --- | --- | --- |
| Marketing | `/pricing` with Pro + Team cards, FAQ, comparison | Plan CTAs go to signup/dashboard — no Checkout |
| Config | `lib/marketing/plans.ts` — prices, limits, copy | No Stripe price ID mapping |
| Schema | `Brand` has no billing fields | No subscription persistence |
| Auth | `requireAdmin()` checks session + `brandId` | No subscription gate |
| Proposals | `submitProposal()` in `lib/services/proposalService.ts` | No monthly cap; web + DM both call this |
| Campaigns | `activateCampaign()` enforces 1 active | No plan-based cap (Team allows 3) |
| Seats | 1 `User` per `Brand` at signup | No invites, roles, or seat limits |
| Team features | Marketed on Team card (roles, bulk actions) | **Not built** — billing can ship before these; see §12 |

---

## 3. Goals and non-goals

### Goals

- Stripe Checkout for new subscriptions with **14-day trial** (matches `PRICING_FOOTNOTES`)
- Stripe Customer Portal for plan changes, payment method, cancellation
- Webhook-driven subscription sync (Stripe is source of truth after checkout)
- Typed entitlement layer consumed by services and route handlers
- Enforce **proposal volume** and **active campaign** limits per plan
- Billing settings UI in admin (`/admin/settings/billing` or account menu → Pricing)
- Per-plan CTAs on `/pricing` that start Checkout for the selected tier

### Non-goals (this PRD)

- Annual billing toggle (fast-follow)
- Usage-based overage charges (notify + block only in v1)
- Creator billing
- Agency / multi-brand workspaces
- Invoicing outside Stripe
- Tax/VAT configuration beyond Stripe Tax defaults
- Full Team collaboration build (roles, invites, bulk actions) — tracked in §12 as parallel work

---

## 4. Tier entitlements (canonical)

Source limits from `PLANS` in [`lib/marketing/plans.ts`](./lib/marketing/plans.ts). **Do not duplicate magic numbers** in enforcement code — extend the plan config:

```ts
// lib/marketing/plans.ts (extend existing types)

export type PlanEntitlements = {
  seats: number;
  activeCampaigns: number;
  /** null = fair-use / no hard cap in v1 */
  proposalsPerMonth: number | null;
  teamCollaboration: boolean; // roles, assignment, shared notes
  bulkActions: boolean;
};

export function getPlanEntitlements(planId: PlanId): PlanEntitlements;
export function getPlanById(planId: PlanId): PlanDefinition;
```

| Entitlement | Pro | Team | Enforcement point |
| --- | --- | --- | --- |
| `seats` | 1 | 5 | User invite flow (§12) |
| `activeCampaigns` | 1 | 3 | `activateCampaign`, `createCampaign(isActive)` |
| `proposalsPerMonth` | 75 | `null` (fair use) | `submitProposal` |
| `teamCollaboration` | false | true | Feature flags on Team-only UI |
| `bulkActions` | false | true | Bulk API routes when built |

**Fair use for Team proposals:** In v1, set `proposalsPerMonth: null` and enforce a soft ceiling (e.g. 1,000/mo) only for abuse monitoring — not customer-facing. Pro gets a hard cap with UX described in §8.3.

---

## 5. Stripe architecture

### 5.1 Products and prices

Create in Stripe Dashboard (or Stripe CLI seed script):

| Stripe Product | `metadata.planId` | Monthly Price | Trial |
| --- | --- | --- | --- |
| Collab Pro | `pro` | $59.00 | 14 days |
| Collab Team | `team` | $149.00 | 14 days |

Store price IDs in environment variables (not in git):

```bash
STRIPE_SECRET_KEY=sk_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_...
STRIPE_PRICE_PRO_MONTHLY=price_...
STRIPE_PRICE_TEAM_MONTHLY=price_...
```

Add a server-side map in `lib/billing/stripePrices.ts`:

```ts
import type { PlanId } from "@/lib/marketing/plans";

export const STRIPE_PRICE_BY_PLAN: Record<PlanId, string> = {
  pro: process.env.STRIPE_PRICE_PRO_MONTHLY!,
  team: process.env.STRIPE_PRICE_TEAM_MONTHLY!,
};

export function planIdFromStripePriceId(priceId: string): PlanId | null;
```

### 5.2 Checkout flow

**Entry points:**

1. `/pricing` — per-plan button → Checkout with selected `planId`
2. `/admin/settings/billing` — subscribe / upgrade / change plan
3. Post-signup redirect (optional) — new brand without subscription → billing onboarding

**Recommended pattern:** Stripe Checkout Session (subscription mode).

```
Brand admin clicks "Get started" on Team
  → POST /api/billing/checkout { planId: "team" }
  → requireAdmin() + load brand
  → stripe.checkout.sessions.create({
       mode: "subscription",
       customer: brand.stripeCustomerId ?? create,
       line_items: [{ price: STRIPE_PRICE_BY_PLAN[planId], quantity: 1 }],
       subscription_data: { trial_period_days: 14, metadata: { brandId, planId } },
       metadata: { brandId, planId },
       success_url: `${APP_URL}/admin/settings/billing?checkout=success`,
       cancel_url: `${APP_URL}/pricing?checkout=canceled`,
       allow_promotion_codes: true,
     })
  → redirect(session.url)
```

**Rules:**

- Require authenticated brand user with `brandId`
- Attach `brandId` to Checkout Session **and** Subscription metadata for webhook correlation
- Reuse existing `stripeCustomerId` on `Brand` when present
- Set `customer_email` only when creating a new Customer

### 5.3 Customer Portal

```
POST /api/billing/portal
  → requireAdmin()
  → stripe.billingPortal.sessions.create({
       customer: brand.stripeCustomerId,
       return_url: `${APP_URL}/admin/settings/billing`,
     })
```

Portal handles: update payment method, cancel, switch Pro ↔ Team (if configured in Stripe Portal settings).

### 5.4 Webhooks

**Route:** `POST /api/webhooks/stripe`  
**Runtime:** Node.js (not Edge) — Stripe SDK + raw body signature verification.

**Subscribe to events:**

| Event | Action |
| --- | --- |
| `checkout.session.completed` | Link `stripeCustomerId`, initial subscription sync |
| `customer.subscription.created` | Upsert `BrandSubscription` |
| `customer.subscription.updated` | Sync status, plan, period end, cancel_at_period_end |
| `customer.subscription.deleted` | Mark `canceled`; start grace or block per §8.1 |
| `invoice.paid` | Confirm `active` after trial conversion |
| `invoice.payment_failed` | Set `past_due`; notify admin (email later) |

**Idempotency:** Persist processed event IDs:

```prisma
model StripeWebhookEvent {
  id          String   @id // Stripe event id (evt_...)
  type        String
  processedAt DateTime @default(now())
}
```

On duplicate `evt_*`, return 200 immediately.

**Signature verification:**

```ts
const event = stripe.webhooks.constructEvent(
  rawBody,
  signature,
  process.env.STRIPE_WEBHOOK_SECRET!,
);
```

Disable Next.js body parsing for this route (raw body required).

---

## 6. Data model

### 6.1 Prisma schema additions

```prisma
enum SubscriptionStatus {
  TRIALING
  ACTIVE
  PAST_DUE
  CANCELED
  INCOMPLETE
  INCOMPLETE_EXPIRED
  UNPAID
}

enum PlanId {
  PRO
  TEAM
}

model Brand {
  // ... existing fields
  stripeCustomerId     String?              @unique
  subscription         BrandSubscription?
}

model BrandSubscription {
  id                   String             @id @default(uuid())
  brandId              String             @unique
  brand                Brand              @relation(fields: [brandId], references: [id], onDelete: Cascade)

  planId               PlanId
  status               SubscriptionStatus

  stripeSubscriptionId String             @unique
  stripePriceId        String

  trialEndsAt          DateTime?
  currentPeriodStart   DateTime
  currentPeriodEnd     DateTime
  cancelAtPeriodEnd    Boolean            @default(false)
  canceledAt           DateTime?

  createdAt            DateTime           @default(now())
  updatedAt            DateTime           @updatedAt
}

/// Rolling usage for proposal metering (calendar month in brand TZ or UTC — pick UTC for v1).
model BrandUsagePeriod {
  id              String   @id @default(uuid())
  brandId         String
  brand           Brand    @relation(fields: [brandId], references: [id], onDelete: Cascade)

  periodStart     DateTime // inclusive, UTC month start
  periodEnd       DateTime // exclusive
  proposalsCreated Int     @default(0)

  @@unique([brandId, periodStart])
}
```

### 6.2 Mapping Stripe → app

```ts
function mapStripeStatus(status: Stripe.Subscription.Status): SubscriptionStatus;
function mapStripePriceToPlanId(priceId: string): PlanId;
```

Store `planId` on `BrandSubscription` at sync time. When subscription changes price (upgrade/downgrade), webhook updates `planId` + `stripePriceId`.

### 6.3 Existing brands (migration)

Before enforcing gates in production:

| Cohort | Policy |
| --- | --- |
| Dev / seed brands | Optional fake `BrandSubscription` row or bypass flag `BILLING_ENFORCEMENT=false` |
| Early adopters | Grandfather: create `ACTIVE` Team subscription with no Stripe ID, or force Checkout with extended trial |
| New signups after launch | Must complete Checkout (or enter trial via Checkout) before full admin access |

Recommend: env flag `BILLING_ENFORCEMENT` default `false` in dev, `true` in production after migration script runs.

---

## 7. Entitlement service

**New module:** `lib/billing/`

```
lib/billing/
  stripe.ts              # Stripe client singleton
  stripePrices.ts        # planId ↔ priceId
  syncSubscription.ts    # webhook → Prisma upsert
  getBrandBilling.ts     # load subscription + usage for UI
  entitlements.ts        # pure: plan → limits
  assertEntitlement.ts   # throws / returns Result for services
  usage.ts               # increment + read proposal counts
```

### 7.1 Core API

```ts
export type BillingAccess =
  | { ok: true; planId: PlanId; status: SubscriptionStatus; entitlements: PlanEntitlements }
  | { ok: false; reason: "NO_SUBSCRIPTION" | "INACTIVE" | "PAST_DUE_BLOCKED" };

export async function getBrandBillingAccess(brandId: string): Promise<BillingAccess>;

export async function assertCanCreateProposal(brandId: string): Promise<
  | { ok: true }
  | { ok: false; reason: "NO_SUBSCRIPTION" | "LIMIT_REACHED"; limit: number; used: number }
>;

export async function assertCanActivateCampaign(brandId: string): Promise<
  | { ok: true }
  | { ok: false; reason: "NO_SUBSCRIPTION" | "ACTIVE_CAMPAIGN_LIMIT"; limit: number; active: number }
>;

export async function recordProposalCreated(brandId: string): Promise<void>;
```

### 7.2 Access rules (v1)

| `SubscriptionStatus` | Admin dashboard | Public intake + DM |
| --- | --- | --- |
| `TRIALING` | Full access | Full access |
| `ACTIVE` | Full access | Full access |
| `PAST_DUE` | Full access + banner warning | **Allow** (avoid blocking creator-facing flow) |
| `CANCELED` (after period end) | Read-only or redirect to billing | **Block** new proposals |
| `INCOMPLETE` / `UNPAID` | Redirect to billing | Block |
| No subscription | Redirect to billing (admin); optional 7-day grace for new signups | Block after grace |

**Philosophy:** Never strand creators mid-flow during a brand payment hiccup; degrade brand admin until resolved.

---

## 8. Enforcement points

### 8.1 Admin route gate

Extend [`proxy.ts`](./proxy.ts) or [`app/admin/layout.tsx`](./app/admin/layout.tsx):

```ts
// After auth + brandId checks:
const billing = await getBrandBillingAccess(brandId);
if (!billing.ok && process.env.BILLING_ENFORCEMENT === "true") {
  if (pathname !== "/admin/settings/billing") {
    redirect("/admin/settings/billing?required=1");
  }
}
```

Allowlist: `/admin/settings/billing`, sign-out, and webhook routes.

Alternatively, enforce only in layout (simpler) — not on every API route if APIs also call `assert*`.

### 8.2 Campaign activation

In [`lib/services/adminCampaignService.ts`](./lib/services/adminCampaignService.ts) `activateCampaign` and `createCampaign` when `isActive: true`:

1. Count current `isActive: true` campaigns for `brandId`
2. `assertCanActivateCampaign` — if at limit, return `{ error: "ACTIVE_CAMPAIGN_LIMIT", limit, active }`
3. Team allows 3 concurrent active; Pro allows 1 (existing deactivate-others behavior stays)

### 8.3 Proposal metering

**Single choke point:** [`submitProposal()`](./lib/services/proposalService.ts) — used by:

- `POST /api/public/proposals/submit`
- Instagram DM flow (`instagramConversationService.ts`)

Before `prisma.proposal.create`:

```ts
const gate = await assertCanCreateProposal(brandId);
if (!gate.ok) {
  return { ok: false, reason: "PROPOSAL_LIMIT_REACHED", ... };
}
// ... create proposal
await recordProposalCreated(brandId);
```

Resolve `brandId` from `draft.campaignId → campaign.brandId`.

**Counting rules** (match FAQ in `plans.ts`):

- Increment on **new** `Proposal` row created
- Do **not** increment on draft updates, DM thread messages, or status changes
- Period: calendar month UTC (`periodStart` = first day 00:00:00 UTC)
- Team `fair_use_unlimited`: skip hard check; optional internal alert at 1,000

**Public API response** when limited:

```json
{
  "error": "This brand is not accepting new proposals right now.",
  "code": "PROPOSAL_LIMIT_REACHED"
}
```

Use generic copy — don't expose billing internals to creators.

### 8.4 Seat limits

Defer hard enforcement until invite flow exists (§12). When built:

- Count `User` where `brandId = X` and `userType = BRAND`
- Block invite when `count >= entitlements.seats`

---

## 9. API routes

| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/billing/checkout` | `requireAdmin` | Create Checkout Session `{ planId }` |
| `POST` | `/api/billing/portal` | `requireAdmin` | Customer Portal session |
| `GET` | `/api/billing/status` | `requireAdmin` | Subscription + usage for UI |
| `POST` | `/api/webhooks/stripe` | Stripe signature | Webhook handler |

### Checkout request schema

```ts
const checkoutSchema = z.object({
  planId: z.enum(["pro", "team"]),
});
```

### Status response shape

```ts
{
  planId: "pro" | "team" | null;
  status: SubscriptionStatus | null;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  entitlements: PlanEntitlements;
  usage: {
    proposalsCreated: number;
    proposalsLimit: number | null;
    periodEnd: string;
  };
}
```

---

## 10. UI specifications

### 10.1 Pricing page CTAs (update)

Replace shared `getPricingCta()` for plan cards with per-plan checkout:

| Session | Pro button | Team button |
| --- | --- | --- |
| Signed out | `/brand/signup?plan=pro` | `/brand/signup?plan=team` |
| Brand, no subscription | POST checkout `pro` | POST checkout `team` |
| Brand, active sub | Portal or "Current plan" disabled state | Upgrade via Portal / checkout |

Implement `PricingPlanCta` client component for POST → redirect to Stripe.

Store `plan` query param through signup → post-onboarding redirect to Checkout.

### 10.2 Admin billing page

**Route:** `app/admin/settings/billing/page.tsx`

Sections:

1. **Current plan** — name, price, status badge (`Trialing`, `Active`, `Past due`, `Canceled`)
2. **Usage** — proposals this period (`42 / 75` for Pro)
3. **Trial** — "Trial ends {date}" when `TRIALING`
4. **Actions** — "Manage subscription" → Portal; "Upgrade to Team" → checkout if on Pro
5. **Required banner** — when redirected with `?required=1`

Wire account menu **Pricing** ([`DashboardAccountMenu.tsx`](./components/dashboard/DashboardAccountMenu.tsx)) to this page instead of `/pricing` for signed-in brands (keep `/pricing` for prospects).

### 10.3 Admin usage banner (optional v1)

Sticky banner on `/admin/*` when:

- Proposals ≥ 80% of monthly cap
- `PAST_DUE`
- Trial ending in ≤ 3 days

---

## 11. Implementation phases

### Phase 1 — Stripe plumbing (3–5 days)

- [ ] Add `stripe` npm dependency
- [ ] Env vars + `lib/billing/stripe.ts`
- [ ] Prisma migration: `BrandSubscription`, `StripeWebhookEvent`, `Brand.stripeCustomerId`
- [ ] `syncSubscriptionFromStripe()` + webhook route
- [ ] `POST /api/billing/checkout` and `/api/billing/portal`
- [ ] Stripe Dashboard: products, prices, portal config, webhook endpoint
- [ ] Local testing: Stripe CLI `stripe listen --forward-to localhost:3000/api/webhooks/stripe`

### Phase 2 — Entitlements (2–3 days)

- [ ] Extend `lib/marketing/plans.ts` with `getPlanEntitlements()`
- [ ] `lib/billing/entitlements.ts`, `usage.ts`, `getBrandBillingAccess()`
- [ ] `BrandUsagePeriod` increment in `submitProposal`
- [ ] Campaign limit in `adminCampaignService`
- [ ] `BILLING_ENFORCEMENT` env flag
- [ ] Unit tests for entitlement logic and usage periods

### Phase 3 — UI + gating (2–3 days)

- [ ] `/admin/settings/billing` page
- [ ] Admin layout billing redirect
- [ ] Update `PricingPlans` per-plan CTAs
- [ ] Signup `?plan=` → post-onboarding checkout
- [ ] Account menu → billing settings
- [ ] `GET /api/billing/status`

### Phase 4 — Team product features (parallel / follow-on)

See §12 — not required to charge for Team, but **do not market gated features as available until shipped** or label "coming soon" on billing page.

---

## 12. Team tier features (separate track)

Team marketing promises capabilities **not in the codebase today**:

| Feature | Status | Suggested issue |
| --- | --- | --- |
| 5 seats with roles | Not built | `BrandMember` model + invites |
| Assignment | Not built | `proposal.assignedToUserId` |
| Shared notes | Partial (`adminNotes` exists, single-user) | Activity log |
| Bulk actions | Not built | Bulk API + UI selection |
| Teammate notifications | Not built | Email / in-app |

**Recommendation:** Ship billing + proposal/campaign limits first. Gate Team-only UI with `entitlements.teamCollaboration`. Brands on Team see "Invite teammate" stub until invites ship.

### Suggested schema (when ready)

```prisma
enum BrandRole {
  OWNER
  MEMBER
  VIEWER
}

model BrandMember {
  id        String    @id @default(uuid())
  brandId   String
  userId    String
  role      BrandRole @default(MEMBER)
  invitedAt DateTime  @default(now())
  @@unique([brandId, userId])
}
```

Migrate existing brand users to `OWNER`.

---

## 13. Security and compliance

- Never log Stripe secret keys or full webhook payloads containing PII
- Verify webhook signatures on every request
- Use `requireAdmin()` on all billing routes; validate `brandId` matches session
- Do not trust client-sent subscription status — always read from DB synced by webhooks
- Checkout Session: verify `metadata.brandId` matches session on success callback (defense in depth)
- Rate-limit `/api/billing/checkout` per user (5/hour)

---

## 14. Testing plan

### Unit (Vitest)

- `getPlanEntitlements` for pro/team
- `assertCanCreateProposal` at 0, 74, 75, 76 proposals
- Usage period rollover (month boundary)
- `planIdFromStripePriceId` mapping

### Integration

- Webhook handler with fixture JSON (`customer.subscription.updated`)
- Idempotent replay of same `evt_*`

### Manual (Stripe test mode)

1. Sign up brand → checkout Pro with test card `4242...` → trial starts
2. Submit 75 proposals → 76th blocked
3. Portal → upgrade to Team → campaign limit increases to 3
4. Cancel sub → after period end, intake blocked, admin redirected

---

## 15. Acceptance criteria

Billing v1 is complete when:

- [ ] New brand can subscribe to Pro or Team via Stripe Checkout with 14-day trial
- [ ] Webhooks keep `BrandSubscription` in sync with Stripe
- [ ] `GET /api/billing/status` returns accurate plan, status, and usage
- [ ] Pro brands cannot exceed 75 proposals/month or 1 active campaign
- [ ] Team brands can run up to 3 active campaigns
- [ ] Proposal limits enforced identically for web and Instagram DM paths
- [ ] Brand admin can open Customer Portal from billing settings
- [ ] Admin without active subscription is redirected to billing (when enforcement on)
- [ ] `/pricing` plan buttons initiate correct checkout or signup flow
- [ ] All limits read from `lib/marketing/plans.ts` / `getPlanEntitlements()` — no duplicated numbers

---

## 16. File checklist

```
lib/billing/
  stripe.ts
  stripePrices.ts
  syncSubscription.ts
  getBrandBilling.ts
  entitlements.ts
  assertEntitlement.ts
  usage.ts
  types.ts

lib/marketing/plans.ts          # extend with getPlanEntitlements

app/api/billing/checkout/route.ts
app/api/billing/portal/route.ts
app/api/billing/status/route.ts
app/api/webhooks/stripe/route.ts

app/admin/settings/billing/page.tsx
components/billing/BillingPlanCard.tsx
components/billing/BillingUsage.tsx
components/billing/CheckoutButton.tsx

prisma/migrations/..._billing/migration.sql

components/marketing/PricingPlans.tsx   # per-plan CTA
components/dashboard/DashboardAccountMenu.tsx  # link to /admin/settings/billing
app/admin/layout.tsx                    # billing gate
lib/services/proposalService.ts         # metering
lib/services/adminCampaignService.ts    # campaign cap
proxy.ts                                # optional billing allowlist
```

---

## 17. Open questions

| # | Question | Recommendation |
| --- | --- | --- |
| 1 | Block admin on `PAST_DUE`? | No — banner only in v1 |
| 2 | Signup before or after Checkout? | Signup → onboarding → Checkout (lower friction) |
| 3 | Team proposal hard cap? | No hard cap v1; fair-use monitoring only |
| 4 | UTC vs brand timezone for usage month? | UTC for v1 |
| 5 | Grandfather existing users? | Manual `BrandSubscription` seed or forced trial |
| 6 | Upgrade proration? | Stripe default proration_behavior: `create_prorations` |

---

## 18. Key build principles

- **Stripe is source of truth** for paid state; DB is a cache updated by webhooks.
- **Single proposal choke point** — `submitProposal()` only.
- **Single plan config** — extend `lib/marketing/plans.ts`, don't fork limits into Stripe metadata alone.
- **Creators are never paywalled** — generic errors when brand is over limit.
- **Ship billing before Team collaboration** — enforce volume + campaigns first; invites second.
- **Feature honesty** — Team-only UI gates on `entitlements`, not just marketing copy.
