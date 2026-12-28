import { parseLegalDocuments } from '../_shared/legal.ts';
import { problemCategories } from '../_shared/contracts.ts';
import { parseSurvey, normalizeEmail, researchAnswers, isEmail } from '../_shared/survey.ts';
import { createToken, database, type Db, hashToken, HttpError, requireAdmin, requiredEnv, sendVerification, verifyTurnstile, requireSubmissionServices, missingSubmissionServices } from './security.ts';
import { getCampaignRow, getPublicCampaign, getAdminOverview, effectiveStatus } from './campaign.ts';

const adminActions = new Set(['admin.session', 'admin.overview', 'admin.configure', 'admin.reviewRules', 'admin.open', 'admin.close', 'admin.draw', 'admin.award', 'admin.tag']);
const categories = new Set<string>([...problemCategories, '']);
const safeDbMessages = new Set([
  'Survey is not accepting submissions', 'Rules changed; reload the survey',
  'Daily verification capacity reached; try again tomorrow', 'Invalid or expired verification link',
  'Verification expired or the campaign has closed', 'The draw is not available yet', 'A draw has already been recorded',
  'There are no eligible entries', 'Campaign not found', 'Invalid schedule',
  'Finalize and review campaign rules before opening', 'The schedule has already expired', 'Invalid campaign state transition', 'Only draft campaigns can change rules', 'Complete all four final policy texts',
]);

function checkDatabase(error: { code?: string; message?: string } | null) {
  if (!error) return;
  if (error.code === 'P0001' && error.message && safeDbMessages.has(error.message))
    throw new HttpError(error.message.startsWith('Daily verification') ? 429 : 409, error.message + '.');
  throw new Error('Database operation failed.');
}

async function deliverIfNeeded(
  db: Db, data: { send?: boolean; participantId?: string } | null,
  email: string, token: string, tokenHash: string,
): Promise<void> {
  if (!data?.send || !data.participantId) return;
  try { await sendVerification(email, token); }
  catch {
    // Allow retry without changing a newer token from a concurrent request.
    await db.from('participants').update({ last_send_at: null })
      .eq('id', data.participantId).eq('token_hash', tokenHash);
    throw new HttpError(503, 'Verification email could not be sent. Please try again.');
  }
}

function corsHeaders(req: Request): HeadersInit {
  const primary = new URL(requiredEnv('PUBLIC_SITE_URL')).origin;
  const allowed = [primary, ...(Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map((o) => o.trim()).filter(Boolean)];
  const origin = req.headers.get('Origin');
  if (origin && !allowed.includes(origin)) throw new HttpError(403, 'Origin not allowed.');
  return {
    'Access-Control-Allow-Origin': origin ?? primary,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin', 'Cache-Control': 'no-store',
    'Content-Type': 'application/json',
  };
}

Deno.serve(async (req) => {
  let headers: HeadersInit = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });
  try {
    headers = corsHeaders(req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
    // Bound incoming request size before parsing (the gateway also limits bodies).
    if (Number(req.headers.get('content-length')) > 80000) throw new HttpError(413, 'Request is too large.');
    const raw = await req.text();
    const requestBytes = new TextEncoder().encode(raw).length;
    if (requestBytes > 80000) throw new HttpError(413, 'Request is too large.');
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw);
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    } catch { throw new HttpError(400, 'Invalid request.'); }
    const action = body.action;
    if (action !== 'admin.reviewRules' && requestBytes > 20000) throw new HttpError(413, 'Request is too large.');
    if (typeof action !== 'string') throw new HttpError(400, 'Invalid action.');
    const db = database();

    let adminId = '';
    if (action.startsWith('admin.')) {
      if (!adminActions.has(action)) throw new HttpError(404, 'Unknown action.');
      adminId = await requireAdmin(req, db);
      if (action === 'admin.session') return json({ authorized: true });
    }
    const row = await getCampaignRow(db);

    switch (action) {
      case 'campaign':
        return json(await getPublicCampaign(db, row));

      case 'submit': {
        if (effectiveStatus(row) !== 'active') throw new HttpError(409, 'Survey is not accepting submissions.');
        if (typeof body.termsVersion !== 'string' || body.termsVersion !== row.terms_version)
          throw new HttpError(409, 'Rules changed; reload the survey.');
        const parsed = parseSurvey(body.answers);
        if (!parsed || Object.keys(parsed.errors).length) throw new HttpError(400, 'Some survey answers are missing or invalid.');
        requireSubmissionServices();
        await verifyTurnstile(body.turnstileToken);
        const token = createToken();
        const tokenHash = await hashToken(token);
        const email = normalizeEmail(parsed.answers.email);
        const { data, error } = await db.rpc('create_pending_response', {
          p_campaign: row.id, p_email: email, p_answers: researchAnswers(parsed.answers),
          p_terms: body.termsVersion, p_token_hash: tokenHash,
        });
        checkDatabase(error);
        await deliverIfNeeded(db, data, email, token, tokenHash);
        // Generic response avoids disclosing whether an email has already participated.
        return json({ message: 'If eligible, check your inbox to confirm your email.' });
      }

      case 'resend': {
        if (effectiveStatus(row) !== 'active') throw new HttpError(409, 'Survey is not accepting submissions.');
        if (typeof body.email !== 'string' || !isEmail(normalizeEmail(body.email)))
          throw new HttpError(400, 'Enter a valid email address.');
        requireSubmissionServices();
        await verifyTurnstile(body.turnstileToken);
        const email = normalizeEmail(body.email);
        const token = createToken();
        const tokenHash = await hashToken(token);
        const { data, error } = await db.rpc('resend_verification', {
          p_campaign: row.id, p_email: email, p_token_hash: tokenHash,
        });
        checkDatabase(error);
        await deliverIfNeeded(db, data, email, token, tokenHash);
        return json({ message: 'If eligible, check your inbox to confirm your email.' });
      }

      case 'verify': {
        if (typeof body.token !== 'string' || !/^[0-9a-f]{64}$/.test(body.token))
          throw new HttpError(400, 'Invalid verification link.');
        const { error } = await db.rpc('verify_response', { p_token_hash: await hashToken(body.token) });
        checkDatabase(error);
        return json({ message: 'Email verified.' });
      }

      case 'admin.overview':
        return json(await getAdminOverview(db, row));

      case 'admin.configure': {
        const s = body.settings as Record<string, unknown> | undefined;
        if (!s || !['opensAt', 'closesAt', 'drawAt'].every((key) => typeof s[key] === 'string' && Number.isFinite(Date.parse(s[key] as string))))
          throw new HttpError(400, 'Invalid schedule.');
        const { error } = await db.rpc('manage_campaign', { p_campaign: row.id, p_action: 'configure',
          p_opens: s.opensAt, p_closes: s.closesAt, p_draw: s.drawAt });
        checkDatabase(error);
        return json({ ok: true });
      }

      case 'admin.reviewRules': {
        const documents = parseLegalDocuments(body.documents);
        if (body.confirmed !== true || !documents) throw new HttpError(400, 'Complete all four final policy texts and confirm review.');
        const { error } = await db.rpc('review_campaign_rules', { p_campaign: row.id, p_user_id: adminId, p_documents: documents });
        checkDatabase(error);
        return json({ ok: true });
      }

      case 'admin.open':
      case 'admin.close': {
        if (action === 'admin.open' && missingSubmissionServices().length) throw new HttpError(409, 'Configure email verification and bot protection before publishing.');
        const { error } = await db.rpc('manage_campaign', { p_campaign: row.id, p_action: action.slice(6) });
        checkDatabase(error);
        return json({ ok: true });
      }

      case 'admin.draw': {
        const { error } = await db.rpc('run_lucky_draw', { p_campaign: row.id });
        checkDatabase(error);
        return json({ ok: true });
      }

      case 'admin.award': {
        const { error } = await db.from('lucky_draws').update({ awarded_at: new Date().toISOString() })
          .eq('campaign_id', row.id).is('awarded_at', null);
        checkDatabase(error);
        return json({ ok: true });
      }

      case 'admin.tag': {
        if (typeof body.id !== 'string' || typeof body.category !== 'string' || !categories.has(body.category))
          throw new HttpError(400, 'Invalid category.');
        const { error } = await db.from('survey_responses').update({ category: body.category || null })
          .eq('id', body.id).eq('campaign_id', row.id).not('verified_at', 'is', null);
        checkDatabase(error);
        return json({ ok: true });
      }

      default: throw new HttpError(404, 'Unknown action.');
    }
  } catch (err) {
    // Never log raw requests, survey responses, email addresses, verification tokens or secrets.
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error('student-voice: unexpected request failure');
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
});

