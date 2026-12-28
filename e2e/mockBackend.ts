/** Browser boundary mocks are test-only. The actual SQL and authorization are tested independently. */
import type { Page, Route } from '@playwright/test';
import type { AdminOverview, ApiRequest, Campaign, ResponseRow } from '../supabase/functions/_shared/contracts';
import { parseLegalDocuments, type LegalDocuments } from '../supabase/functions/_shared/legal';
import { initialAnswers, researchAnswers } from '../supabase/functions/_shared/survey';

const origin = 'https://student-voice-test.supabase.co';
export const verificationToken = 'a'.repeat(64);
const ownerId = '00000000-0000-4000-8000-000000000001';
const ordinaryId = '00000000-0000-4000-8000-000000000002';
const makeToken = (id: string) =>
  Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url') + '.' +
  Buffer.from(JSON.stringify({ sub: id, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url') + '.test-signature';
const ownerToken = makeToken(ownerId);
const ordinaryToken = makeToken(ordinaryId);
const headers = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
  'access-control-allow-headers': '*',
  'content-type': 'application/json',
};
function respond(route: Route, data: unknown, status = 200) {
  return route.fulfill({ status, headers, json: data });
}
function authUser(id: string, email: string) {
  return { id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, email_confirmed_at: new Date().toISOString(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
}
export async function mockBackend(page: Page, seeded = false, draft = false) {
  const now = Date.now();
  let campaign: Campaign = {
    id: 'test-campaign', title: 'Student Voice', status: draft ? 'draft' : 'active', reward: 1000,
    opensAt: new Date(now - 3600000).toISOString(), closesAt: new Date(now + 86400000).toISOString(),
    drawAt: new Date(now + 2 * 86400000).toISOString(), termsVersion: 'test', count: seeded ? 2 : 0, legal: null,
  };
  const responses: ResponseRow[] = seeded ? ['matric', 'university'].map((level, index) => ({
    id: `test-${index}`, category: null, createdAt: new Date(now).toISOString(), verifiedAt: new Date(now).toISOString(),
    answers: researchAnswers({ ...initialAnswers, level: level as 'matric' | 'university', institution: 'government',
      ageGroup: '18plus', problem: 'Announcements are difficult to find in different places.', frequency: 'daily', severity: 4,
      impacts: ['time'], timeLoss: '15to30', workarounds: ['manual'], resolution: 'partly', gap: 'Information is scattered.' }),
  })) : [];
  const actions: string[] = [];
  let pending = false;
  let draw: AdminOverview['draw'] = null;
  let revoked = false;
  let rulesReviewed = !draft;
  let missingServices: string[] = draft ? ['BREVO_API_KEY'] : [];
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: "window.turnstile={render:(el,opts)=>{el.textContent='Security check complete';setTimeout(()=>opts.callback('test-turnstile-token'),0);return 'widget'},remove:()=>{}};" }));
  await page.route(origin + '/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/auth/v1/token') {
      const { email, password } = req.postDataJSON();
      if (password !== 'test-password' || !['owner@example.test', 'student@example.test'].includes(email))
        return respond(route, { message: 'Invalid credentials' }, 400);
      const owner = email === 'owner@example.test';
      return respond(route, { access_token: owner ? ownerToken : ordinaryToken, refresh_token: 'test-refresh-token',
        expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: 'bearer',
        user: authUser(owner ? ownerId : ordinaryId, email) });
    }
    if (url.pathname === '/auth/v1/logout') return respond(route, {});
    if (url.pathname === '/auth/v1/user') {
      const owner = req.headers().authorization === `Bearer ${ownerToken}`;
      return respond(route, authUser(owner ? ownerId : ordinaryId, owner ? 'owner@example.test' : 'student@example.test'));
    }
    if (url.pathname !== '/functions/v1/student-voice') return respond(route, { error: 'Unknown test endpoint' }, 404);
    const payload = req.postDataJSON() as ApiRequest;
    actions.push(payload.action);
    if (payload.action.startsWith('admin.')) {
      const token = req.headers().authorization;
      if (token !== `Bearer ${ownerToken}` && token !== `Bearer ${ordinaryToken}`)
        return respond(route, { error: 'Admin sign-in required.' }, 401);
      if (token !== `Bearer ${ownerToken}` || revoked) return respond(route, { error: 'This account is not authorized.' }, 403);
    }
    switch (payload.action) {
      case 'campaign': return respond(route, campaign);
      case 'submit':
        if (payload.turnstileToken !== 'test-turnstile-token') return respond(route, { error: 'Security check required' }, 400);
        if (campaign.status !== 'active') return respond(route, { error: 'Survey is closed' }, 409);
        pending = true; return respond(route, { message: 'Check your inbox' });
      case 'resend': return payload.turnstileToken === 'test-turnstile-token'
        ? respond(route, { message: 'If eligible, check your inbox' }) : respond(route, { error: 'Security check required' }, 400);
      case 'verify':
        if (payload.token !== verificationToken || !pending) return respond(route, { error: 'Invalid or expired verification link' }, 409);
        pending = false; campaign = { ...campaign, count: campaign.count + 1 };
        return respond(route, { message: 'Email verified' });
      case 'admin.session': return respond(route, { authorized: true });
      case 'admin.overview': return respond(route, { campaign, responses, rulesReviewed, missingServices, localOnly: true, pendingCount: pending ? 1 : 0, todayCount: campaign.count, draw });
      case 'admin.tag': {
        const item = responses.find((r) => r.id === payload.id);
        if (item) item.category = payload.category;
        return respond(route, { ok: true });
      }
      case 'admin.reviewRules': {
        const legal = parseLegalDocuments(payload.documents);
        if (!legal || !payload.confirmed || campaign.status !== 'draft') return respond(route, { error: 'Complete all four final policy texts' }, 409);
        rulesReviewed = true;
        campaign = { ...campaign, legal: legal as LegalDocuments, termsVersion: 'test-final' };
        return respond(route, { ok: true });
      }
      case 'admin.configure':
        campaign = { ...campaign, ...payload.settings };
        return respond(route, { ok: true });
      case 'admin.open':
        if (!rulesReviewed || missingServices.length) return respond(route, { error: 'Campaign not ready.' }, 409);
        campaign = { ...campaign, status: Date.parse(campaign.opensAt) > Date.now() ? 'scheduled' : 'active' };
        return respond(route, { ok: true });
      case 'admin.close': campaign = { ...campaign, status: 'closed' }; return respond(route, { ok: true });
      case 'admin.draw':
        if (campaign.status !== 'closed' || Date.now() < Date.parse(campaign.drawAt)) return respond(route, { error: 'The draw is not available yet' }, 409);
        draw = { id: 'test-draw', entryId: 'test-entry', email: 'winner@example.test', eligibleCount: campaign.count, drawnAt: new Date().toISOString(), awardedAt: null, snapshotHash: 'test-only' };
        campaign = { ...campaign, status: 'completed' };
        return respond(route, { ok: true });
      default: return respond(route, { error: 'Unsupported test action' }, 400);
    }
  });
  return {
    actions,
    configureEmail: () => { missingServices = []; },
    revokeAdmin: () => { revoked = true; },
    advanceDraw: () => { campaign = { ...campaign, drawAt: new Date(Date.now() - 1000).toISOString() }; },
  };
}

