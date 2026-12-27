/**
 * Run on the owner's trusted computer after applying both database migrations.
 * Provide secrets only in .env.admin.local (ignored by Git).
 * No public registration path or browser-based self-promotion exists.
 */
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL, ADMIN_USER_ID } = process.env;
const email = ADMIN_EMAIL?.trim().toLowerCase();
const validUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value ?? '');

async function main() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error('Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and your own ADMIN_EMAIL in .env.admin.local.');
  if (ADMIN_USER_ID && !validUuid(ADMIN_USER_ID)) throw new Error('ADMIN_USER_ID must be an exact Supabase Auth user UUID.');
  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const existing = await db.from('admins').select('user_id');
  if (existing.error) throw new Error('Cannot read admin table. Apply database migrations first and check the service key.');
  if (existing.data.length > 0 && (!ADMIN_USER_ID || !existing.data.some((a) => a.user_id === ADMIN_USER_ID)))
    throw new Error('An administrator already exists. No additional owner was created.');

  let userId;
  let generatedPassword;
  if (ADMIN_USER_ID) {
    const { data, error } = await db.auth.admin.getUserById(ADMIN_USER_ID);
    if (error || data.user?.email?.toLowerCase() !== email || !data.user.email_confirmed_at)
      throw new Error('Existing account must match your exact confirmed Auth UUID and email.');
    userId = data.user.id;
  } else {
    // This is a one-time strong random password printed only to the local terminal.
    generatedPassword = randomBytes(32).toString('base64url') + 'aA1!';
    const result = await db.auth.admin.createUser({ email, password: generatedPassword, email_confirm: true });
    if (result.error || !result.data.user) throw new Error('Account creation failed. If your email already exists, confirm ownership in Auth and set ADMIN_USER_ID.');
    userId = result.data.user.id;
  }
  const { error } = await db.rpc('grant_initial_admin', { p_user_id: userId });
  if (error) {
    console.error('Owner role was not granted. Check the owner RPC and migrations. Auth user ID:', userId);
    if (generatedPassword) console.error('A new Auth account was created; reset its password in the Supabase dashboard if necessary.');
    process.exitCode = 1;
    return;
  }
  console.log('Owner administrator configured successfully.');
  console.log('Auth user ID:', userId);
  if (generatedPassword) {
    console.log('Your initial password (save privately, shown only now):', generatedPassword);
    console.log('Sign in with your email and this password. Do not commit or share it.');
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Owner setup failed.');
  process.exitCode = 1;
});
