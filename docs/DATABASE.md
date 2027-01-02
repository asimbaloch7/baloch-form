# Database and persistence — Baloch Form — Student Voice

## Current storage model

Schema includes campaigns, survey_responses, participants, prize_entries, lucky_draws and admins; older email-related migrations are historical and direct-submission migration `20261228030000_direct_submissions.sql` changes the active flow. Submit accepted response and entry atomically. Preserve one normalized email per campaign, RLS/private table grants and transactional draw constraints. Public statistics are aggregate only. Confirmed owner UUID is server-allowlisted, and every admin operation repeats authorization. Emails must not appear in public or research exports. No email ownership verification currently.

## Change checklist

- Inspect current schema/migrations, validation, authorization, and persistence tests first.
- Document invariants and data lifecycle; plan backward-compatible migrations and rollback when appropriate.
- Use isolated test data, never real private records. Confirm backup and recovery before any authorized production migration.
- Never imply that a proposed persistence service or a client-side storage layer is production database infrastructure.
