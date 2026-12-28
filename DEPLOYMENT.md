# Deploy Student Voice to form.balochcoder.com

This is a source project, not a deployed site. Complete these steps using accounts you own. Do not paste secrets into browser code or commit them to Git.

## 1. Create Supabase project (free plan)

Create a dedicated project and keep it on the free tier. In the project dashboard, obtain the project URL and the legacy anon/public key used by the browser. The Edge Function uses the service-role key on the server only.

Install the Supabase CLI using its supported installation procedure, then from this directory:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push --remote
```

The migration creates the campaign in **draft**. It creates private RLS-enabled tables, transactional verification and prize entry, and a secure one-time draw. It is intended for a fresh database; do not run it on an unrelated existing project.

## 2. Make yourself the owner administrator

Disable public user signups in Supabase Authentication settings. Students use the survey's independent email-confirmation flow, not Supabase Auth accounts.

On your own trusted laptop, copy `.env.admin.example` to `.env.admin.local` and fill:

```ini
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_PRIVATE_SERVICE_ROLE_KEY
ADMIN_EMAIL=YOUR_OWN_EMAIL_ADDRESS
ADMIN_USER_ID=
```

**Never commit this file or put the service-role key in a VITE variable.** The repository is suitable for public source control because credentials remain private. If your Auth account already exists, verify that it belongs to you and is email-confirmed in Supabase Authentication, then enter its exact UUID as ADMIN_USER_ID. Otherwise leave ADMIN_USER_ID empty and the script will create your account.

In the project root after applying all migrations:

```bash
npm ci
npm run setup:admin
```

The script creates your confirmed Auth account with a strong random initial password, or authorizes your exact existing confirmed account. The password is shown only in your local terminal for a newly created user. Save it in your password manager. Do not share your password or service-role key. The server-only RPC grants the first owner and refuses creating another admin once one exists. It is not callable by anonymous or authenticated browser clients.

Click **Admin** in the website footer and sign in. A valid session alone is insufficient: the API validates the Auth token, confirmed email and exact UUID in the private admins table before the dashboard is loaded. Every private operation repeats authorization. Unknown, ordinary and revoked users are denied. Direct dashboard URLs do not bypass the guard.

If you prefer manual setup, create and confirm your own Auth user in the dashboard, then run this service-role-only function in SQL Editor (replace the UUID):

```sql
select public.grant_initial_admin('YOUR_CONFIRMED_AUTH_USER_UUID');
```

Do not use another person's account, a public registration flow, or a hardcoded default password. There is no default admin login in the public code.

## 3. Configure free email delivery and bot protection

- Create a Brevo free account, verify the sender email/domain, complete the provider's transactional sending approval (if required), and create an API key. Set up SPF/DKIM according to the provider and your existing domain DNS. Do not overwrite the existing email configuration for balochcoder.com.
- Create a Cloudflare Turnstile widget for `form.balochcoder.com`. Obtain its site key (public) and secret key (server only). For local live integration, use a separate authorized test hostname/widget or Cloudflare's test keys with matching environment configuration; do not use test keys in production.
- The application sends confirmation emails through Brevo's transactional API, not Supabase Auth's built-in mailer. The production server checks Turnstile action and hostname, and caps verification send attempts at 250 per UTC day. Brevo's free 300/day allowance is shared with other messages and does not guarantee immediate delivery.

Set these Edge Function secrets through the Supabase dashboard or CLI; replace placeholders locally:

```bash
supabase secrets set PUBLIC_SITE_URL=https://form.balochcoder.com
supabase secrets set BREVO_API_KEY=YOUR_PRIVATE_BREVO_KEY
supabase secrets set SENDER_EMAIL=YOUR_VERIFIED_SENDER_EMAIL
supabase secrets set TURNSTILE_SECRET_KEY=YOUR_PRIVATE_TURNSTILE_SECRET
supabase secrets set CAMPAIGN_SLUG=student-voice
```

Supabase automatically supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to hosted Edge Functions. Do not expose the last key. For a controlled local integration, optionally set `ALLOWED_ORIGINS=http://localhost:5173` and `TURNSTILE_EXTRA_HOSTS=localhost` on a **test project**; remove these when launching.

```bash
supabase functions deploy student-voice --no-verify-jwt --use-api
```

This function accepts public requests, so gateway JWT verification is disabled intentionally. Admin actions authenticate their access token with Supabase Auth and check the server-side allowlist; never remove those checks.

## 4. Run connected frontend locally

Copy `.env.example` to `.env.local` and fill all three public values:

```ini
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
VITE_TURNSTILE_SITE_KEY=YOUR_PUBLIC_TURNSTILE_SITE_KEY
```

Any missing configuration = blocked. There is no demo data or admin bypass in the production application. Use a dedicated test database before real submissions. Restart the dev server after changing environment variables.

## 5. Cloudflare Pages and GitHub

Use the GitHub repository `asimbaloch7/baloch-form`. Create a Cloudflare Pages project connected to the repository (do not commit `.env.local`, `.env.admin.local`, or any secret).

- Build command: `npm run build`
- Build output directory: `dist`
- Root: project root
- Node: 24 (set `NODE_VERSION=24` if needed)
- Set the three `VITE_*` variables in production build settings. These are public configuration, not server secrets.
- The included `public/_redirects` supports SPA routes; `public/_headers` adds security/referrer headers.
- Attach `form.balochcoder.com` from Pages **Custom domains**, and create/confirm the CNAME record with your DNS provider. Do not modify the main `balochcoder.com` website's DNS records.

A subsequent Git push can trigger a Pages deployment. Database migrations and function deployment are separate intentional changes via Supabase CLI, not automatically deployed by Pages.

## 6. Finalize campaign before going live

1. Review the privacy notice and prize promotion rules with applicable local requirements, especially participation by minors. Finalize the age/guardian-consent process, email sharing policy, prize claim deadline, eligibility and any redraw procedure. A checkbox is only a self-attestation, not verified guardian consent. Revise the UI and operational process as required.
2. Sign in as the owner and open **Campaign**. In **Review campaign rules**, choose the prize-claim window and deletion deadline. The editor generates both English and Urdu privacy notices and prize rules, with no manual text fields or placeholders. Preview both languages and confirm review, then **Save & approve rules**. The public legal pages render the saved version. The application does not automatically enforce a prize claim deadline or delete data; organize these processes yourself. Previously approved documents are kept until the owner explicitly approves a replacement.
3. Set the campaign dates in Pakistan time and **Save schedule** if changed. The publish checklist shows unsaved dates, missing review, expired closing time and missing email/bot protection secrets. Do not publish a live campaign while the public URL points to localhost.
4. Once ready, **Publish campaign**. The backend permits submissions only from scheduled opening until closing. Manual closure stops both new submissions and unfinished verification; there is no grace period. Rules and their recorded version are locked after publishing.

For an existing installation, the structured editor uses the same approval API. If the campaign review migration has already been applied and the updated Edge Function deployed, simply pull the new frontend and restart the dev server. Otherwise, run `supabase db push --remote` and `supabase functions deploy student-voice --no-verify-jwt --use-api` first. Do not manually mark rules reviewed.

## 7. Live smoke-test checklist (test project, not real students)

- Verify a submission using an email you control; check receipt and expiry.
- Confirm the verified response adds exactly one entry and one count. Reusing the same verified email must not add a response or entry.
- Confirm a no-problem response is eligible and does not require made-up details.
- Request a new verification link from /resend after the cooldown. Check that it invalidates the old link without creating a new response.
- Check the public counter without login. Inspect network responses: no individual data or email should appear.
- Send a malformed request, an invalid Turnstile token, and an unauthorized admin request. They must fail.
- Verify that a permitted admin can filter, tag and export research records; the export excludes contact fields and guards CSV formulas. Review free text before sharing.
- Verify anonymous visitors see only the admin sign-in screen, an unprivileged Auth account receives access denied without dashboard data, and a revoked owner loses dashboard access on subsequent requests.
- Use a disposable campaign/DB to close, confirm pending links fail, and run one draw after the draw time. Attempt a second draw; it must fail. The winner must be an eligible verified entry.
- Confirm English and Urdu on a real Android device with a slow connection; pilot with appropriately consented students and measure completion time.
- Use the free quota dashboards and confirm email delivery capacity.

Do not perform a real draw while testing. In production, export appropriately de-identified data after the campaign, contact the winner manually, and record the award once paid. If a winner cannot claim, follow pre-published rules; V1 intentionally does not allow redraws.

## 8. Data retention and operations

The system stores the minimum structured background data; it never requests names, IDs, roll numbers, phone numbers, or exact addresses. The student may nevertheless accidentally enter sensitive details in free text. Keep research data private until reviewed.

The structured policy generator follows this event-based retention policy: delete individual survey responses and contact information after the campaign has closed, the project idea has been finalized by the team, and prize administration (including any claim deadline) is resolved. The organizer chooses the cleanup window. The default is as soon as all three conditions are complete. Only non-identifying aggregate findings may be retained.

**Important:** this is an organizer-operated process, not an automatic delete job. Keep the campaign, admin accounts and service credentials intact. Before deletion, confirm the campaign ID, that submissions are closed, that the team no longer needs individual answers, and that the prize/claim process is finished. Save only non-identifying aggregate findings if needed. Remove identifiable survey exports, copies and contact details from team-controlled systems.

When carrying out a future authorized campaign cleanup, account for the existing foreign keys: the draw record references the prize entry, which references the participant, which references the survey response. Delete the finished campaign's draw record and prize entries before deleting its survey responses (participant and email-send rows then cascade). Carry out the scoped cleanup as one transaction only after verifying the campaign ID and operational conditions. The existing public counter is derived from prize entries, so it will reset after full deletion; if you want to keep the historical total visible, implement an aggregate archive before deleting records. The application does not yet provide a dedicated full-deletion action or archive.

Review backups, provider logs and data deletion requirements too. Supabase free projects can pause after inactivity; export appropriate research and check project status before future campaigns.

## 9. Infrastructure and limitations

The target stack is designed for zero infrastructure subscription cost within provider free tiers. Recheck published limits and account eligibility before launch. The first practical constraint is verification email availability, not the frontend. One email per campaign means shared guardian emails require a deliberate eligibility/consent policy before launch. V1 supports configuring one campaign slug; additional campaigns require a controlled database record and configuration update (no campaign-builder UI yet).

