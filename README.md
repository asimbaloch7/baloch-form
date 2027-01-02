# Student Voice by Baloch Coder

A mobile-first education problem-discovery platform for matric, intermediate and university students in Pakistan.

**Status:** Production-oriented V1. All submission, participant count, admin and draw operations use the real Supabase backend. Missing configuration fails closed; there is no demo/admin bypass. Configure Supabase and Turnstile before launch.

## Quick start

Requirements: Node.js 22.12+ or Node.js 24, and npm.

```bash
npm ci
npm run dev
```

Copy `.env.example` to `.env.local` and enter your public Supabase and Turnstile values (see DEPLOYMENT.md). Start Vite and open the localhost URL:
- `/` — opens the five-step bilingual questionnaire immediately.
- `/survey` — same questionnaire (existing shared links still work).
- `/statistics` — public submission counter.
- `/admin` — login page for the owner; the dashboard is loaded only after server authorization.
- `/privacy` and `/rules` — draft legal notices, **to be reviewed before launch**.

All real data is stored in the configured Supabase project. Without configuration, the form and dashboard are unavailable. Automated browser tests use isolated provider mocks, and database tests run actual PostgreSQL SQL locally. No test fixtures are included in the production frontend.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local development |
| `npm run build` | Type-check and production build |
| `npm run preview` | Preview the compiled site |
| `npm run lint` | ESLint, including React hook rules |
| `npm test` | Unit tests and local PostgreSQL migration/lifecycle tests |
| `npm run check:backend` | Deno type-check of the Edge Function |
| `npm run setup:admin` | Create/authorize your one owner account using a local, ignored environment file |
| `npx playwright install chromium` | Install browser for end-to-end testing |
| `npm run test:e2e` | Browser tests with intercepted test-only provider endpoints |

## Project structure

```
student-voice/
├── src/
│   ├── components/            # Layout, language, shared UI, Turnstile
│   ├── features/
│   │   ├── survey/           # Form orchestration, steps and field controls
│   │   └── admin/            # Auth, analytics, classification, export and draw
│   ├── lib/                   # API client, configuration, formatting
│   ├── pages/                 # Public statistics and legal notices
│   ├── main.tsx               # Routes and lazy-loaded feature entry points
│   └── styles.css              # Tailwind setup, design tokens and component styles
├── supabase/
│   ├── functions/
│   │   ├── _shared/           # Shared survey types, validation and API contracts
│   │   └── student-voice/     # Request routing, authentication and data services
│   ├── migrations/            # Private schema and transactional state changes
│   └── config.toml
├── scripts/                   # Trusted, local first-owner bootstrap
├── tests/                     # Validation, admin authorization, SQL lifecycle tests
└── e2e/                       # Browser journey tests
```

## Design decisions

- React + TypeScript + Vite; Tailwind plus centralized CSS for reusable styling.
- UK/PK English and Urdu public UI with proper right-to-left layout. Admin is English.
- Supabase PostgreSQL, secure Edge Function, and admin-only Supabase Auth.
- No account signup or email confirmation for students. A complete submission is saved immediately with its prize entry in one database transaction.
- One accepted response per normalized email address per campaign. Email ownership is not verified; multiple or borrowed email addresses cannot be ruled out. It may exclude siblings sharing a guardian email; resolve an appropriate exception/consent process before recruiting minors.
- A student who reports no significant problem remains equally eligible. The form skips irrelevant follow-up steps.
- The public counter is a read-only, aggregate count of accepted responses and refreshes once per minute. It is not a verified count of distinct people.
- The email field are never part of research exports or the public endpoint. Student free-text may still contain incidental personal information: review/redact before sharing externally.
- No frontend secrets. All mutations use the Edge Function. The database uses RLS and private table grants, plus server-side admin allowlisting of a confirmed Auth UUID. Every admin action repeats verification; the Admin footer link grants no access. The first owner setup requires the service role and refuses to authorize another owner. Admin session storage is tab-scoped; closing the tab ends its browser session.
- Auth SDK, admin dashboard, and survey feature are loaded separately to reduce the initial browser bundle.
- Winner selection happens inside a PostgreSQL transaction with rejection sampling from cryptographic random bytes, saved with a snapshot hash and unique one-draw-per-campaign constraint.
- Manual winner contact and award recording. No notification or payout is automatically triggered. There is deliberately no arbitrary redraw button.

## Live setup guide

See [DEPLOYMENT.md](DEPLOYMENT.md) for exact environment variables, admin bootstrap, the launch checklist, and Cloudflare Pages deployment instructions.

**Do not collect real student information before campaign policies and guardian-consent procedures are finalized.** The initial database seed is a draft; publishing is blocked until rules are explicitly reviewed.

## Current scope and extension points

V1 supports one configured campaign slug. The schema is campaign-aware, but a campaign builder and multi-campaign management UI are not implemented. The admin dashboard reads up to 10,000 accepted records in batches; use server-side pagination and aggregated reports if growing beyond that scale. No automatic personal-data purge or redraw flow is implemented; see the retention procedure in the deployment guide. No automated mail provider or email-specific quota is required. Supabase and Turnstile limits still apply. A full live integration smoke test is required using test contacts and actual secrets before opening.

This project uses no paid UI or runtime services by design; the organizer's existing domain renewal and prize are separate expenses.

## AI agent and developer handover

Start with [AGENTS.md](AGENTS.md), the shared project and contributor guide. Claude Code, Gemini and GitHub Copilot have small adapter instruction files pointing to the same guide. The linked engineering documents cover architecture, persistence, development commands, deployment, roadmap and known issues. They distinguish current source from future plans and unverified live behavior.
