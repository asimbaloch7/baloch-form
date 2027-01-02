# AI agent and contributor guide — Baloch Form — Student Voice

## Start here

- **Purpose:** Collect genuine education problems from students in Pakistan via a short English/Urdu questionnaire, public aggregate counter, owner-only administration and campaign-aware prize entry. Minimize distractions and collect an email without automated email sending.
- **Current state:** Production-oriented source project with simplified direct survey submission; live Supabase/Turnstile integration and campaign launch must be verified, not assumed.
- **Source baseline:** inspected `main` commit `0bda8fc8c729f49da74f6ae0f029bd33e0de9f1d` on 2027-01-02. This is a documentation snapshot, not a new runtime or deployment verification.
- Read [README.md](README.md) and the relevant guides below. Current checked-in code, configuration and tests take precedence over stale prose. Distinguish shipped, reported, planned and verified behavior.

## Engineering context

React/TypeScript/Vite, Tailwind/central CSS, Supabase PostgreSQL, Supabase Auth for the owner only, and a Supabase Edge Function. `src/main.tsx` routes; `src/features/survey` implements form; `src/features/admin` manages campaign and dashboard; `src/lib/api.ts` is the API boundary. `supabase/functions/student-voice` implements routing, campaign and security; `_shared` contains validation and contracts. `supabase/migrations` and tests are the source of truth.

## Non-negotiable project boundaries

Keep the student form simple, fast, responsive and bilingual. Never add forced login or email sending unless explicitly requested. Never expose service-role values, student emails or raw submissions. Never bypass owner role, Turnstile, reviewed rules or draw invariants. Do not delete campaign data without an approved retention plan and explicit confirmation.

## Working agreement

1. Inspect the existing implementation and nearest applicable instructions before proposing changes. Ask for missing requirements or provider configuration rather than guessing. Keep changes focused and backward compatible.
2. Create a feature/fix/docs branch from the current default branch; do not force-push, rewrite history, discard user changes, or modify production configuration without authorization.
3. Preserve the lockfile, conventions and existing architecture; use the current manifest/configuration rather than assumed SDK or dependency versions. Do not add paid services without discussing cost first.
4. Never commit credentials, private data, signing keys, raw production records, provider tokens or populated environment files. Use placeholders in examples.
5. Run the relevant lint, test, build and integration checks. Add regression tests for changed behavior. Report commands/results and untested acceptance steps honestly; do not claim a live deployment was verified by local tests.
6. Open a focused pull request. Review the diff and available CI checks before merge; do not bypass failing checks. Explicitly seek approval for destructive operations, database migrations in production, payments, provider-account changes or production DNS changes.
7. Update docs when behavior, schema, environment setup or deployment changes. Preserve roadmap and known-issue status and distinguish proposed work from implemented work. Explain engineering choices, tradeoffs and why commands are used when the owner requests learning guidance.

## Documentation map

- [Architecture](docs/ARCHITECTURE.md)
- [Database and persistence](docs/DATABASE.md)
- [Development and verification](docs/DEVELOPMENT.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Roadmap](docs/ROADMAP.md)
- [Known issues](docs/KNOWN_ISSUES.md)
- [Environment variable template](.env.example)
- [DEPLOYMENT.md](DEPLOYMENT.md)
- [supabase/migrations/20261228030000_direct_submissions.sql](supabase/migrations/20261228030000_direct_submissions.sql)
- [supabase/functions/student-voice/index.ts](supabase/functions/student-voice/index.ts)
- [tests/database.test.ts](tests/database.test.ts)

## Local verification

Use Node 22.12+ or 24; `npm ci`, copy `.env.example` to ignored `.env.local` for public Supabase/Turnstile values, `npm run dev`. Run `npm run lint`, `npm run build`, `npm test`, `npm run check:backend` (Deno) and `npm run test:e2e` after Chromium install. Tests use isolated provider mocks and PostgreSQL SQL. Trusted owner bootstrap `npm run setup:admin` is for the intended test or owner project only; use `.env.admin.example` and never share service-role credentials.
