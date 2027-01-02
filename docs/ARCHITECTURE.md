# Architecture — Baloch Form — Student Voice

## Purpose

Collect genuine education problems from students in Pakistan via a short English/Urdu questionnaire, public aggregate counter, owner-only administration and campaign-aware prize entry. Minimize distractions and collect an email without automated email sending.

## Current state

Production-oriented source project with simplified direct survey submission; live Supabase/Turnstile integration and campaign launch must be verified, not assumed.

## Implementation map and data flow

React/TypeScript/Vite, Tailwind/central CSS, Supabase PostgreSQL, Supabase Auth for the owner only, and a Supabase Edge Function. `src/main.tsx` routes; `src/features/survey` implements form; `src/features/admin` manages campaign and dashboard; `src/lib/api.ts` is the API boundary. `supabase/functions/student-voice` implements routing, campaign and security; `_shared` contains validation and contracts. `supabase/migrations` and tests are the source of truth.

## Design boundaries

Keep the student form simple, fast, responsive and bilingual. Never add forced login or email sending unless explicitly requested. Never expose service-role values, student emails or raw submissions. Never bypass owner role, Turnstile, reviewed rules or draw invariants. Do not delete campaign data without an approved retention plan and explicit confirmation.

## Sources

See [AGENTS.md](../AGENTS.md) and the linked repository references. This describes the inspected source baseline, not production verification.
