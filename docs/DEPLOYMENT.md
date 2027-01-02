# Deployment — Baloch Form — Student Voice

## Hosting and release model

Intended host `https://form.balochcoder.com`, Cloudflare Pages for Vite `dist` and Supabase for the Edge Function/database. Follow `DEPLOYMENT.md` with a separate test project first. Review migrations and target project before applying them. Configure Turnstile, disable public signups, bootstrap exactly the confirmed owner and validate a complete submission, counter and draft/published lifecycle. No Brevo or Resend configuration required for current direct submissions. Confirm policies and guardian-consent procedures before real collection.

## Release checklist

- Identify target environment, account/project and immutable source revision; verify the current setup before changes.
- Confirm the intended build, test results, configuration names, secret placement and rollback procedure.
- Obtain owner approval for production infrastructure or data changes. Use a staging or isolated test environment first when available.
- Never commit real secrets or claim successful deployment without checking its actual state.
