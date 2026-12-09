# Tool choices

Required writeup for the assessment: the framework, libraries and tools used, and why.

## Framework

**Next.js 16 (App Router) + React 19 + TypeScript (strict)**

- The deciding feature is **route handlers**: they let the app run a small backend-for-frontend that keeps the API's bearer token in an httpOnly cookie. With a client-only SPA (e.g. Vite + React) the token would have to live in JavaScript-readable storage, where any XSS can steal it. For a fintech app handling salaries, that trade-off isn't worth it.
- `proxy.ts` (Next 16's middleware) gives a cheap server-side route guard.
- First-class on Vercel, which the brief suggests for hosting.
- TypeScript strict mode catches money and API-shape mistakes at compile time.

*Considered:* Vite + React Router (simpler, but no server to hold the token); Remix (similar BFF story, smaller ecosystem for the rest of this stack).

## Data and state

**TanStack Query** for all server state.
- Caching, background refetch and request de-duplication out of the box, plus a loading/error/success state per query, which maps directly to the brief's "every screen handles loading, empty, error and success".
- Central query keys make invalidation after money movements predictable.
- Retries are opt-in per error type: network/5xx queries retry, **mutations never do**, so a flaky connection can't cause a double transfer.

*Not used:* Redux/Zustand. Nearly all state here is server state; the little UI state left is local to components or in the URL.

## Forms and validation

**React Hook Form + Zod**
- Uncontrolled inputs keep large forms fast; Zod schemas give one source of truth for validation and types.
- Cross-field rules (password confirmation, "this rule would over-allocate your salary") are easy to express.

## UI

- **Tailwind CSS v4.** Figma tokens become CSS theme variables in one file (`globals.css`), so spacing, colour and radius match the design without a separate token pipeline.
- **Radix UI primitives** (Dialog, DropdownMenu, Slot). Unstyled, so they take the Figma look, but they handle the hard accessibility work: focus trapping, Esc, focus return, ARIA roles.
- **class-variance-authority + tailwind-merge** for typed component variants (button sizes and styles) without class conflicts.
- **lucide-react** for UI icons; **simple-icons** for the official Apple and Google Play marks on the store badges.
- **Fontsource** (Inter, Arimo, Poppins) to self-host the Figma fonts. No request to Google Fonts at runtime, and builds don't depend on an external font server.
- **sonner** for toasts (accessible live region).

## Charts, PDFs

- **Recharts** for the dashboard cash-flow chart and salary partition donut: composable, React-native and good enough for this data size.
- **jsPDF + jspdf-autotable** for receipts and PDF statements, because the API only exports CSV. Generating in the browser keeps it free and needs no backend.

## Testing and quality

- **Vitest** for unit tests on the money maths. It's fast and shares the TypeScript config, so tests run against the same code paths.
- **Playwright** (headless Chrome) during development for end-to-end checks of the auth flow, responsive layouts and screenshots against a mock API.
- **ESLint** (Next config) and `tsc --noEmit`.

## Hosting and tooling

- **Vercel (free tier).** Git-connected: every push to `main` deploys. Environment variables hold the API URL, so nothing secret is committed.
- **GitHub** for source; a pre-commit hook blocks committing real `.env` files.
- **Figma** as the design source of truth; assets come from Figma exports.

## Money and dates (no library)

Money is integer kobo and percentages are basis points, handled by ~80 lines of tested code (`src/lib/money.ts`, `src/lib/allocation.ts`). A decimal library would add weight without adding safety once floats are kept out entirely. Dates use the built-in `Intl` API with the `Africa/Lagos` time zone rather than a date library.
