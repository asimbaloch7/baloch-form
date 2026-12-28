import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { adminAccess } from '../_shared/admin.ts';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function requiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing server configuration: ${name}`);
  return value;
}
export const database = () => createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { autoRefreshToken: false, persistSession: false },
});
export type Db = ReturnType<typeof database>;

export async function requireAdmin(req: Request, db: Db): Promise<string> {
  let authorizedId = '';
  const auth = createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_ANON_KEY'), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const status = await adminAccess(req.headers.get('authorization'), async (token) => {
    const { data, error } = await auth.auth.getUser(token);
    return error || !data.user ? null : { id: data.user.id, emailConfirmed: Boolean(data.user.email_confirmed_at) };
  }, async (userId) => {
    const { data, error } = await db.from('admins').select('user_id').eq('user_id', userId).maybeSingle();
    if (error) throw new Error('Admin authorization lookup failed.');
    if (data) authorizedId = userId;
    return Boolean(data);
  });
  if (status === 401) throw new HttpError(401, 'Admin sign-in required.');
  if (status === 403) throw new HttpError(403, 'This account is not authorized.');
  return authorizedId;
}

/** Report only the names of missing services, never secret values. */
export function missingSubmissionServices(): string[] {
  return ['BREVO_API_KEY', 'SENDER_EMAIL', 'TURNSTILE_SECRET_KEY'].filter((key) => !Deno.env.get(key)?.trim());
}
export function requireSubmissionServices(): void {
  if (missingSubmissionServices().length) throw new HttpError(503, 'Email verification or bot protection is not configured. Contact the organizer.');
}

export async function verifyTurnstile(token: unknown): Promise<void> {
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048)
    throw new HttpError(400, 'A valid security check is required.');
  const body = new URLSearchParams({ secret: requiredEnv('TURNSTILE_SECRET_KEY'), response: token });
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(10000) });
  const data = await res.json();
  const allowedHosts = [new URL(requiredEnv('PUBLIC_SITE_URL')).hostname,
    ...(Deno.env.get('TURNSTILE_EXTRA_HOSTS') ?? '').split(',').map((h) => h.trim()).filter(Boolean)];
  if (!res.ok || !data.success || data.action !== 'student-survey' || !allowedHosts.includes(data.hostname))
    throw new HttpError(400, 'Security check expired or failed. Please try again.');
}
export function createToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
export async function hashToken(token: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
export async function sendVerification(email: string, token: string): Promise<void> {
  const url = new URL('/verify', requiredEnv('PUBLIC_SITE_URL'));
  url.searchParams.set('token', token);
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': requiredEnv('BREVO_API_KEY'), 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Student Voice by Baloch Coder', email: requiredEnv('SENDER_EMAIL') },
      to: [{ email }],
      subject: 'Confirm your Student Voice survey',
      textContent: `You submitted a Student Voice survey. Confirm your email and enter the prize draw: ${url.href}\nThe link expires in an hour or when the survey closes, whichever comes first. If you did not submit a survey, ignore this message. No payment is required.`,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new HttpError(503, 'Verification email could not be sent. Please try again shortly.');
}

