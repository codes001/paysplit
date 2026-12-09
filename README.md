# PaySplit — Web App

PaySplit automatically routes a person's salary into savings wallets and transfers to the people and businesses they support, based on rules they set once and that run every payday.

This repository is the **web frontend** for the Talent Nation Frontend Engineer assessment. It consumes the provided PaySplit API and follows the provided Figma designs.

**Live:** https://paysplit-beta.vercel.app

- [Tool choices and why](docs/TOOL_CHOICES.md) (required writeup)
- [Architecture](#architecture) · [KYC flow](#kyc-flow) · [Money handling](#money-handling) · [Security](#security) · [Accessibility](#accessibility) · [Testing](#testing) · [API and design notes](#api-and-design-notes)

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
| `NEXT_PUBLIC_SANDBOX` | Browser — shows the KYC provider's sandbox test numbers when a BVN/NIN isn't found | `true` (default) on the sandbox; `false` in production |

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
- **Backend-for-frontend proxy** (`src/app/api/ps/[...path]/route.ts`). The browser never talks to the API directly and never sees a token. Every request goes through one pipeline:
  1. block `admin/*` routes and unknown methods; reject cross-origin writes (CSRF);
  2. cap request bodies at 6 MB (room for a 5 MB profile photo);
  3. **idempotency**: duplicate writes with the same `Idempotency-Key` reach the API once;
  4. attach the bearer token from an **httpOnly, SameSite=Lax** cookie, pass the user's IP (`X-Forwarded-For` / `X-Real-IP`, validated) so the API's per-IP limits apply per user rather than to the proxy's shared IPs, and forward with a 20 s timeout;
  5. move tokens from login / email-verification / password responses into cookies and strip them from the body.

  The backend's responses — status, error code, message and `Retry-After` — pass through unchanged, and the UI shows the backend's own error messages.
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
  server/                    Server-only: session cookies, idempotency store
  proxy.ts                   Route guard
```

---

## KYC flow

`/kyc` follows the Figma frames in order: **Profile Basics → Identity Verification → Biometrics Liveness → Identity Approved**.

| Step | Design | API |
|---|---|---|
| Profile Basics: country + mobile number (sent as E.164, e.g. `+2348034567890`) | kyc-1 | `PUT /kyc/profile` |
| Identity, Nigeria: BVN or NIN (11 digits) | kyc-2 | `POST /kyc/identity/nigeria` |
| Identity, International: passport or driver's licence image (PNG/JPG ≤ 2 MB) | kyc-4 | `POST /kyc/identity/international` (multipart) |
| Liveness: live camera, "Take shot" captures a selfie | kyc-3 | `POST /kyc/liveness` (multipart) |
| Identity Approved, then on to the setup checklist | modal on kyc-3 | — |

- **Resumes where the user left off**, using `currentStep` from `GET /kyc/status`; "Previous" steps back and "Skip step" returns to the dashboard.
- The region (Nigeria vs International) defaults from the country in step 1.
- **Liveness** shows the camera inside the oval over a blurred copy of the feed, captures a centred square frame, and re-encodes it as JPEG until it is under 2 MB. If there is no camera or access is denied, the user can upload a photo instead. The camera is released when the step closes.
- **Uploads** are checked in the browser before sending: size, type, and the file's magic bytes (a renamed PDF is rejected).
- Errors show the **backend's own message** (e.g. not found, name mismatch, no face, attempt limit), next to the field they concern.
- **Sandbox testing:** the API verifies through Dojah's **sandbox**, which only recognises Dojah's test numbers — **BVN `22222222222`** and **NIN `70123456789`**. Real BVNs/NINs return "not found" there. When that happens the form offers the test number (one click fills it in). Hide this with `NEXT_PUBLIC_SANDBOX=false`.

## Setup checklist

"Identity Approved" leads to `/dashboard?setup=1`, which opens the **Configure your Salary Partitions** modal over the dashboard (Figma setup-1…4). Each step saves as soon as it's submitted.

| Step | Design | API |
|---|---|---|
| Income: employer, monthly salary (typed as `₦850,000`, sent in kobo), payday 1st–31st | setup-1 | `GET`/`PUT /setup/income` |
| Wallet: name, category, budget target or "No Targeted Amount", accent colour | setup-2 | `GET /categories`, `POST /wallets` |
| Recipient: bank, 10-digit account number (name looked up on the 10th digit, e.g. "Ali Dabbs ✓"), category, narration | setup-3 | `GET /banks`, `POST /beneficiaries/resolve`, `POST /beneficiaries` |
| Rule: name, priority 1–100, wallet or beneficiary, fixed amount or percentage | setup-4 | `POST /split-rules` |

- **Resumes at the first unfinished step** using `setupChecklist` from `GET /setup/progress`; the saved income is pre-filled.
- **Go Back keeps what was typed.** Submitting an unchanged step again doesn't create a duplicate; a changed wallet is updated (`PATCH`) instead of re-created.
- The rule step **pre-selects the wallet or beneficiary just created** and shows each wallet's balance. Fixed amounts are sent in kobo; percentages as the API expects (`12.5`, not basis points), with a live naira preview. Amounts above the monthly salary are caught before sending; the backend's checks (`ALLOCATION_EXCEEDS_SALARY`, `DESTINATION_HAS_RULE`, …) are shown with its own message next to the field.
- **Skip** (or Esc) closes the modal; the URL is updated in place, with no page reload.
- Responsive: two-column rows stack on phones, the stepper shrinks, and the buttons stay pinned at the bottom while the fields scroll.

## Dashboard

`/dashboard` follows dashboard-1 (with data) and dashboard-2 (new account).

| Section | API |
|---|---|
| Greeting, today's date (Lagos time), notification carousel (rotates every 6 s, pauses on hover/focus or reduced motion), Export (CSV statement), Create Wallet | `GET /notifications?limit=3`, `GET /transactions/export`, `POST /wallets` |
| "Complete Onboarding" banner + checklist card (34% / Signup / KYC / Setup), shown until KYC and setup are both done | `GET /auth/me`, `GET /setup/progress` (`progress.percent`) |
| Salary account balance (eye hides it), split allocation, total in wallets, expected next split run + fund status | `GET /dashboard/summary`, `GET /salary-account` |
| Cash-flow chart: wallets above zero, beneficiaries below; hover, focus or ←/→ for a period's tooltip; range picker (last 9 months, this month, last 30 days) | `GET /dashboard/cash-flow?from&to` |
| Salary partition donut and totals | `GET /dashboard/summary` |
| Recent activity: All / Wallets / Beneficiaries tabs and search (debounced), 5 rows, "View Full Ledger" | `GET /transactions?type&search&limit=5` |
| Wallet list with accent colours and category icons | `GET /wallets`, `GET /categories` |

- The profile button opens the **account details card** (account number with copy, account name, bank; Log Out / View Profile); "View Account Details" on the balance card opens the same card. Log Out asks to confirm ("Sign out of Paysplit?").
- **Response shapes for the dashboard are undocumented**, so `features/dashboard/dashboard-data.ts` reads the likely field names and never throws: anything missing shows as `₦0.0` or `-`, the way the empty-state design does.
- **Responsive:** the hero stacks (greeting, carousel, buttons); the stat cards go 4 → 2 → 1 columns; the chart, partition, activity and wallets stack below 1280px; the chart scrolls sideways on small phones; the activity table becomes a list under 768px.

## Transactions

`/transactions` (transactions-1): All / Wallet / Beneficiary tabs, search (debounced), 10 per page with numbered pagination, and **Export Statement CSV** for the current filters (`GET /transactions`, `GET /transactions/export`). Tab, search, page and the open transaction live in the URL, so a filtered view or a single transaction can be bookmarked or shared (`/transactions?id=…`); the nav's search icon opens the page with the search box focused.

- **Transaction Details** drawer (modal-on-transactions): amount, status, destination, type, Lagos-time timestamp, settlement reference; filled from `GET /transactions/{id}`. **Export** downloads a PDF receipt built in the browser (the API has no single-receipt export).
- Ticking rows enables **Export selected** (a CSV of just those rows).
- Amounts follow the design: money to wallets in blue, to beneficiaries in red, salary in green without a sign.

## Destinations

| Screen | Design | API |
|---|---|---|
| Wallets tab: cards with balance, goal bar, created date, "View wallet"; All Wallet Activity (All / Money in / Money out, search, pages) | destinations-1 | `GET /wallets`, `GET /wallets/activity?direction` |
| Create New Wallet: **Save**, or **Create Rule** to go straight on to a split rule for it | create-new-wallet | `POST /wallets` (then `POST /split-rules`) |
| Wallet detail: available, total allocated, total moved back, goal progress; linked rule with **Reconfigure Rule**; history (All / Allocated / Moved); **Edit Wallet**, **Move**, Delete | destinations-2 | `GET /wallets/{id}`, `GET /wallets/{id}/transactions?filter`, `PATCH /wallets/{id}`, `POST /wallets/{id}/move`, `DELETE /wallets/{id}`, `PATCH /split-rules/{id}` |
| Beneficiary tab: All / Active / Paused, search, masked account, next split date (from the payday), view / edit / delete | destinations-3 | `GET /beneficiaries?status`, `PATCH`, `DELETE /beneficiaries/{id}` |
| Add Recipient/Beneficiary: bank, account number (name looked up on the 10th digit), category, narration; **Save** or **Create Rule** | add-recipient-modal | `POST /beneficiaries/resolve`, `POST /beneficiaries` |
| Beneficiary detail: total allocated, linked rule, account details with copy, transfer history with a receipt per row | destinations-4 | `GET /beneficiaries/{id}`, `GET /beneficiaries/{id}/transactions` |

- **Create Rule / Reconfigure Rule** open the same rule form as setup step 4 (same checks), pre-filled when editing.
- If a wallet or beneficiary response doesn't include its rule, the page finds it in `GET /split-rules`.
- The backend's messages are shown as-is (e.g. `WALLET_NAME_TAKEN`, `WALLET_NOT_EMPTY`, `INSUFFICIENT_BALANCE`, `ACCOUNT_NOT_FOUND`), next to the field when there is one.

## Split Rules

`/split-rules` (Split-Rules + split-rule-modal):

- **Summary**: monthly salary baseline, total allocated, spend-account remainder (`GET /split-rules/summary`), and a stacked **allocation bar** with one segment per active rule in priority order, labelled by destination, plus "Spend Balance". Each segment uses the API's `allocatedThisMonth` when present; otherwise fixed amounts are taken as-is and percentages are taken from the baseline (rounded down).
- **All Salary Rules**: search, All / Active / Paused, pages; destination shown as "Name (Bank)" or "Name (wallet)"; method as ₦ or %; date created; allocated this month. Row actions: **pause / resume** (`PATCH { status }`), **edit**, **delete** (with confirmation).
- **Add New Rule** opens "Create Split Rule" (same form and checks as setup step 4). Editing sends `method` and `value` together, as the API requires.
- **Run Split Now** (not in Figma): confirm → `POST /split-runs` → result with amount allocated, what's left, and each skipped rule with its reason. Backend errors (`NO_ACTIVE_RULES`, `NOTHING_TO_SPLIT`, `SALARY_ACCOUNT_NOT_ACTIVE`) are shown as sent.

## Profile & Setting

`/settings` (Profile__Setting), from `GET /users/me/profile` with fallbacks to `auth/me`, `salary-account` and `notification-preferences`:

- **Profile card**: photo, name, tier, account ID (copy), member since, **Change profile photo** (PNG/JPG/WebP ≤ 5 MB, checked by magic bytes, `PUT /users/me/profile-image`).
- **Account details** (copy), **wallets**, **Here to help** (shows "Contact support" when `NEXT_PUBLIC_SUPPORT_EMAIL` is set; the API has no support endpoint).
- **Personal details**: names are read-only once KYC is approved (the API returns `NAME_LOCKED`); email is read-only; phone has a country-code picker and is sent in E.164. Only changed fields are sent (`PATCH /users/me`).
- **Salary income source**: `PUT /setup/income`. Each section shows Save / Cancel only when something changed.
- **Notifications**: Push / SMS / Email tabs with four switches each; every switch saves straight away with a partial `PUT /users/me/notification-preferences` and flips back if the save fails. Notes that only email is delivered today.
- **Security**: password last updated, **Change password** (current / new / confirm with the password rules; `POST /auth/password/change`). The API signs out other sessions and returns a new token, which the BFF swaps into the cookie, so this device stays signed in.

## Money handling

- Every amount is **integer kobo**. User input is parsed as a string straight into kobo (`parseNairaInput`), never through a float, so `"1.15"` is exactly `115`.
- Percentages are held as **basis points** (12.5% → 1250), so allocation maths stays in integers; percentage amounts round **down** so they can never exceed the base.
- Display uses `Intl.NumberFormat("en-NG", { currency: "NGN" })`.
- `previewSplit` mirrors the PRD rules for previews and validation: priority order, ties go to the older rule, percentages are taken from the **original** salary, a rule that can't be fully funded is **skipped** (never part-paid), and the remainder stays in the salary account. The API remains the source of truth.
- Dates are shown and filtered in **Africa/Lagos** time. A payday of the 31st falls on the last day of shorter months.

---

## Security

**Sessions and tokens**
- Tokens live only in **httpOnly, Secure, SameSite=Lax** cookies set by the BFF; client JavaScript can never read them.
- "Remember for 30 days" sets a 30-day cookie; otherwise the session ends with the browser.
- **Idle timeout:** after 14 minutes without activity a warning appears; at 15 minutes the user is signed out. Activity in any tab counts.
- A 401 on any authenticated call clears the cookie and returns the user to the login modal.

**Rate limiting comes from the backend**
- The frontend doesn't add its own limits. When the API answers `429`, its message is shown as-is, and if it sends `Retry-After` the form shows a live countdown and disables the submit button until then.
- The backend's limits include, for example, its BVN/NIN attempt cap.

**Idempotency**
- Every write sends an `Idempotency-Key` (a UUID per user intent). Retrying the same input reuses the key; changing it or succeeding starts a new one.
- The BFF runs each key **once at a time**: concurrent duplicates wait for the first request and get its response. A **successful** result is replayed for duplicates within 10 minutes (`idempotent-replayed: true`), so an action can't be performed twice. Failures are never stored, so a retry always goes back to the backend and gets its real answer, including its rate limits. Reusing a key for a different request is rejected.
- On the client, a second submit while one is in flight is ignored, and mutations never auto-retry.

**Browser hardening**
- **Content-Security-Policy:** `default-src 'self'`, `connect-src 'self'` (the browser only talks to our origin), `object-src 'none'`, `frame-ancestors 'none'`, `base-uri` and `form-action 'self'`. Scripts allow `'unsafe-inline'` because nonce-based CSP is incompatible with Next's Partial Prerendering (`cacheComponents`).
- `X-Frame-Options: DENY`, `nosniff`, a strict `Referrer-Policy`, HSTS, `Cross-Origin-Opener-Policy: same-origin`, and a `Permissions-Policy` allowing only the camera.

**Observability**
- Every failed API call is logged as one structured JSON line (`event: upstream_error`, method, route, status, the API's error code and message). Request bodies, IDs and tokens are never logged. Lines appear in Vercel's runtime logs.

**Data handling**
- Cross-origin writes are rejected (Origin check), `admin/*` is blocked, and request bodies are capped at 6 MB.
- The API URL is server-only; secrets stay in an ignored `.env`, and a pre-commit hook blocks committing one.
- BVN/NIN inputs have autocomplete off, account numbers are masked, user content is rendered through React (never raw HTML), and nothing sensitive is logged.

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

```bash
npm test        # 170 tests (unit + API contract)
npm run test:api  # live check against the real API (see below)
```

- **Money:** naira parsing and formatting, basis points, the PRD salary example, skip-not-partial, priority ties, over-allocation, payday rollover (short months, leap years, Lagos midnight).
- **Idempotency:** concurrent duplicates merged into one call, successes replayed, failures (422/429/503) never stored, key reuse rejected, expiry, per-client separation.
- **KYC state:** resuming from `currentStep`, attempts left, E.164 phone numbers and per-country lengths.
- **API contract** (`src/lib/api/endpoints.test.ts`): every endpoint function is called with `fetch` stubbed, and the test checks the exact method, path, query string, JSON body or multipart field, and idempotency header the API documents (41 endpoints), plus envelope unwrapping, list normalisation, 204s, and error mapping (domain codes, validation arrays → field errors, 429 + Retry-After, 401 session vs bad credentials, offline).
- **Split rules & settings:** rule amounts, bar segments, destination labels, run results; profile reading in nested/flat/junk shapes, preferences, phone splitting, dates.
- **Ledger & destinations:** transaction kind and amount labels, Lagos-time formats, pagination pages, rule values, goal progress, CSV escaping, wallet / beneficiary response shapes, finding a linked rule.
- **Dashboard data:** summary and cash-flow parsing in several shapes (and junk), axis steps, compact naira, date labels, onboarding percent.
- **Setup state:** reading `setupChecklist` in either shape (list or map), the resume step, payday ordinals, live naira formatting.

### Live API check

`npm run test:api` logs in to the real backend with a test account and checks every read endpoint the app uses: status, the fields the UI reads, and the top-level keys actually returned, so a change in the (undocumented) response shapes shows up straight away. `-- --write` also creates, reads, edits and deletes a test wallet. Set `PAYSPLIT_TEST_EMAIL` and `PAYSPLIT_TEST_PASSWORD` in `.env` (never committed); the token is never printed.

End-to-end checks were run in headless Chrome against a mock of the API, using a fake camera:
- sign-up through the welcome modal; KYC profile → BVN → liveness → approved;
- a name-mismatch error; three concurrent identical submissions producing **one** upstream call;
- the backend's `429` (with `Retry-After`) shown with its own message and a matching countdown, with every attempt reaching the backend; resuming after reload; international upload, with a renamed PDF rejected;
- the setup checklist: validation, all four steps saved, Go Back without duplicates, an unknown account showing the backend's message, the resolved name, an over-salary amount, a percentage rule to a beneficiary (`12.5` sent), resuming at the right step, and Esc to close;
- the dashboard with data and empty: hiding the balance, activity tabs and search, CSV export, chart keyboard navigation and range change, notifications from the carousel, creating a wallet, and the onboarding checklist links;
- Transactions and Destinations (49 checks, each asserting the exact request sent): pagination, tabs and search parameters, filtered CSV export, the details drawer and deep link, PDF receipts, exporting selected rows; creating a wallet (duplicate-name error, then Create Rule with the new wallet pre-selected), reconfiguring a rule, editing a wallet, moving funds (over-balance check, amount in kobo), deleting a non-empty wallet (backend message), filtering, editing, pausing, deleting and adding beneficiaries, and copying an account number;
- Split Rules and Profile & Setting (38 checks on the exact requests): summary maths and bar order, filters and search, pause/resume, create (beneficiary, kobo), edit (percentage, method + value together), delete, Run Now with a skipped rule; phone saved as E.164 with only changed fields, short phone caught, income PUT, a notification switch saving a partial update, a renamed PDF rejected as a photo, a PNG uploaded as multipart, wrong current password shown on the field, and staying signed in after a password change;
- every page checked for horizontal overflow at 320, 375, 768, 1024, 1280 and 1440 px.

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
- **Logo:** vector-traced from the Figma export so it stays sharp at every size and can render in brand blue (nav) or black (modals). The favicon (`favicon.ico` 16/32/48, `icon.svg`), Apple touch icon and web-manifest icons are generated from the same vector.
- **Loading:** a branded loader (the logo inside a rotating ring) shows while pages load, during sign-in and sign-out, and while a selfie is checked; inline lists use skeletons. It's announced to screen readers and stops spinning when reduced motion is on.
- **Setup modal copy:** the frames say "Complete 5 steps" (there are 4), "Lunch Dashboard" and "Fix Amount"; the build says "4 steps", "Launch Dashboard" and "Fixed Amount". Step 2's stepper reads "Savings Vault" in one frame and "Savings Pocket" in the others; the build uses "Savings Pocket".
- **Dashboard:** the chart's axis labels are computed from the data (round steps such as ₦200k) rather than the placeholder ₦65/₦45/₦25. The activity table's checkbox column isn't included, as the design gives it no action. The onboarding banner's text changes to "Add your salary source…" once KYC is done.
- **Destinations:** "Move" opens a move-to-salary form, and wallet detail has a Delete button (the API supports it), both in the existing modal style. Editing a beneficiary only changes category, narration and active/paused, as the API allows.
- **Split Rules / Settings:** "Run Split Now" and its result, the Change Password modal, and Save / Cancel rows on the settings forms are additions in the existing style. Notification rows use the API's four real preferences instead of the placeholder text. The modal subtitle is completed ("…according to your rules.").
- **Screens not in Figma** — set password, notifications drawer, idle-timeout warning, rate-limit notice, camera fallback, and loading/error states — reuse existing Figma patterns (auth modal, transaction details drawer).
- **KYC:** the active step uses an accessible blue (the Figma blue fails contrast on the light panel); on phones the stepper sits in a row above the form, and the BVN/NIN switch shows short labels.
- **Responsive:** Figma is designed at 1440 px. From 1280 px up the layout follows it exactly; below that, content stacks, and the nav collapses into a menu.
