# PaySplit — Web App

PaySplit automatically routes a person's salary into savings wallets and transfers to the people and businesses they support, based on rules they set once and that run every payday.

This repository is the **web frontend** for the Talent Nation Frontend Engineer assessment. It consumes the provided PaySplit API and follows the provided Figma designs.

**Live:** https://paysplit-beta.vercel.app

- [Tool choices and why](docs/TOOL_CHOICES.md) (required writeup)
- [Architecture](#architecture) · [Money handling](#money-handling) · [Security](#security) · [Accessibility](#accessibility) · [API and design notes](#api-and-design-notes)

---

## Status

| Area | State |
|---|---|
| Landing page (Figma "Landing Page") | Done |
| Sign up → email code → set password → welcome | Done |
| Log in, "remember for 30 days", forgot / reset password | Done |
| App shell: top nav, profile menu, sign-out confirm, notifications drawer | Done |
| KYC: profile, Nigeria (BVN/NIN) or international (document), liveness selfie | In progress |
| Setup checklist: income, first wallet, first beneficiary, first rule | Planned |
| Dashboard: balances, next split, cash-flow chart, recent activity | Planned |
| Split rules: builder with live over-allocation check, Run Now, run history | Planned |
| Destinations: wallets and beneficiaries, detail pages, move money | Planned |
| Transactions: filters, detail drawer, receipts, CSV and PDF statements | Planned |
| Profile and settings | Planned |

---

## Getting started

**Requirements:** Node.js 22, npm 10.

```bash
git clone https://github.com/codes001/paysplit.git
cd paysplit
npm install
cp .env.example .env      # then set PAYSPLIT_API_URL (see below)
npm run dev               # http://localhost:3000
```

### Environment variables

| Variable | Where it's used | Example |
|---|---|---|
| `PAYSPLIT_API_URL` | Server only — the BFF proxy forwards to `${PAYSPLIT_API_URL}/api/v1/*` | The hosted sandbox base URL from the assessment brief |

`.env` is git-ignored and a pre-commit hook (`.githooks/pre-commit`, enabled by `npm install`) refuses to commit any real env file. The variable has no `NEXT_PUBLIC_` prefix, so it never reaches the browser bundle.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve it |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |

### Deployment

Vercel, connected to this repository: every push to `main` deploys to production. `PAYSPLIT_API_URL` is set in the Vercel project's environment settings.

---

## Architecture

```
Browser ──► Next.js (Vercel) ──────────────► PaySplit API
            ├─ pages (React)                 /api/v1/*
            └─ /api/ps/*  BFF proxy ─ adds Bearer token from httpOnly cookie
```

- **Next.js 16 App Router.** Pages are client-rendered against the API; the server's job is the BFF proxy and the route guard.
- **Backend-for-frontend proxy** (`src/app/api/ps/[...path]/route.ts`). The browser never talks to the API directly and never sees a token. The proxy:
  - attaches the bearer token from an **httpOnly, SameSite=Lax** cookie;
  - captures tokens from login, email verification and password responses into cookies, and strips them from the body;
  - rejects cross-origin writes (CSRF) and blocks `admin/*` routes the customer app never needs;
  - times out after 20 s and turns network failures into clear `502`/`504` errors.
- **Route guard** (`src/proxy.ts`, Next 16's replacement for middleware) redirects signed-out visitors to the login modal and keeps the page they wanted in `?next=`, validated against open redirects.
- **Server state** lives in TanStack Query with central query keys (`src/lib/queries.ts`). Queries retry only network and 5xx failures; **mutations never auto-retry**, because sending money twice is worse than failing once. A 401 on any authenticated call ends the session everywhere.
- **Forms** use React Hook Form with Zod schemas.
- **Auth modals** are URL-driven (`/?auth=login`), so they can be deep-linked and redirected to, but they open and switch with the History API: no server round trip, and the browser Back button closes them.

### Project structure

```
src/
  app/
    page.tsx                 Landing + auth modals
    (app)/                   Signed-in area (shared nav layout)
    api/ps/[...path]/        BFF proxy to the PaySplit API
  components/
    ui/                      Button, Field, Modal, OTP input, Badge, loading/empty/error states
    shell/                   Top nav, notifications drawer, page header
    brand/                   Logo
  features/<area>/           Screens and flows (auth, kyc, …)
  lib/
    api/                     Typed client, endpoints, response types
    money.ts allocation.ts   Kobo maths and split preview (unit-tested)
    dates.ts validation.ts   Lagos-time dates, shared Zod rules
  server/session.ts          Cookie handling (server-only)
  proxy.ts                   Route guard
```

---

## Money handling

- Every amount is **integer kobo**. User input is parsed as a string straight into kobo (`parseNairaInput`), never through a float, so `"1.15"` is exactly `115`.
- Percentages are held as **basis points** (12.5% → 1250), so allocation maths stays in integers; percentage amounts round **down** so they can never exceed the base.
- Display uses `Intl.NumberFormat("en-NG", { currency: "NGN" })`.
- `previewSplit` mirrors the PRD rules for previews and validation: priority order, ties go to the older rule, percentages are taken from the **original** salary, a rule that can't be fully funded is **skipped** (never part-paid), and the remainder stays in the salary account. The API remains the source of truth.
- Dates are shown and filtered in **Africa/Lagos** time. A payday of the 31st falls on the last day of shorter months.

---

## Security

- Tokens are held only in httpOnly cookies set by the BFF; client JavaScript can't read them, which limits the damage of any XSS.
- The API base URL is server-only, and secrets are kept out of the repo (see above).
- Same-origin checks on every write, and `admin/*` routes are blocked at the proxy.
- Security headers: `X-Frame-Options: DENY`, `nosniff`, a strict `Referrer-Policy`, HSTS, and a `Permissions-Policy` that allows only the camera, for the liveness selfie.
- User content is rendered through React, never as raw HTML.
- Account numbers, BVN and NIN are masked in the UI.

---

## Accessibility

Targeting **WCAG 2.2 AA**:

- Every input has a real label; hints and errors are linked with `aria-describedby` and announced.
- Modals and menus use Radix primitives: focus trap, Esc to close, focus returns to the trigger. Modals focus their first field.
- Visible focus outlines everywhere, a skip link, and `aria-current` on the active nav item and breadcrumb.
- Status is never shown by colour alone; badges always carry a text label.
- Loading regions announce themselves to screen readers, and motion is reduced when the OS asks.
- The 6-digit code input supports paste and OS one-time-code autofill, and labels each digit.
- Colour contrast is checked against AA. Where the Figma palette falls short, the colour is adjusted within the same hue (see below).

---

## Testing

Vitest unit tests cover the money-critical code: naira parsing and formatting, basis points, the PRD salary example (₦600,000 with tithe, family transfers and savings), skip-not-partial behaviour, priority ties, over-allocation detection and payday rollover across months, leap years and Lagos midnight.

The auth flow and BFF were also exercised end to end in a headless browser against a mock API: sign-up through welcome, wrong password, wrong code, cookie handling, CSRF rejection, admin blocking and CSV pass-through.

---

## API and design notes

The API (OpenAPI at the hosted sandbox) is treated as the source of truth where it differs from the PRD:

| PRD says | API does | What the app does |
|---|---|---|
| Password chosen at sign-up | Sign-up → 6-digit email code → set password | Three steps; a "Create your password" modal (not in Figma) styled like the other auth modals |
| Beneficiary has a name field | Name comes from bank account lookup | Shows the resolved account name for confirmation |
| Wallet has a description | No description; has an accent colour | Follows the API |
| Rule priority 1–10, draft rules | Priority 1–100; rules are active or paused | Follows the API |
| Transfer status "retrying" | pending / success / failed / reversed | Shows the API statuses |
| CSV **and PDF** statements | CSV export endpoint only | CSV from the API; PDF generated in the browser |

Response shapes are mostly undocumented in the spec, so they are kept in one file (`src/lib/api/types.ts`) and confirmed against the live sandbox as each screen is built.

Design decisions where the build differs from the Figma file:

- **Contrast:** the Figma primary blue `#33A7F5` with white text is about 2.6:1, below AA. Buttons use `#2378B0` (same hue, 4.8:1) and text links use `#1F6493` (6.4:1).
- **Logo:** vector-traced from the Figma export so it stays sharp at every size and can render in brand blue (nav) or black (modals).
- **Screens not in Figma** — set password, notifications drawer, Run Now confirmation, and loading/error states — reuse existing Figma patterns (auth modal, transaction details drawer).
- **Responsive:** Figma is designed at 1440 px. From 1280 px up the layout follows it exactly; below that, content stacks, and the nav collapses into a menu.
