# Development — Baloch Form — Student Voice

## Setup and verification

Use Node 22.12+ or 24; `npm ci`, copy `.env.example` to ignored `.env.local` for public Supabase/Turnstile values, `npm run dev`. Run `npm run lint`, `npm run build`, `npm test`, `npm run check:backend` (Deno) and `npm run test:e2e` after Chromium install. Tests use isolated provider mocks and PostgreSQL SQL. Trusted owner bootstrap `npm run setup:admin` is for the intended test or owner project only; use `.env.admin.example` and never share service-role credentials.

## Contribution workflow

Read [AGENTS.md](../AGENTS.md), branch from current main, make a focused change, add regression tests, and review the diff before opening a PR. Report exactly what ran and what still needs manual or provider-level testing. Never use production credentials in local or CI tests.

## Project boundaries

Keep the student form simple, fast, responsive and bilingual. Never add forced login or email sending unless explicitly requested. Never expose service-role values, student emails or raw submissions. Never bypass owner role, Turnstile, reviewed rules or draw invariants. Do not delete campaign data without an approved retention plan and explicit confirmation.
