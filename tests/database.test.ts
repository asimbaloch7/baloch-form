import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';

let db: PGlite;
let campaignId: string;
let termsVersion = 'v1-draft';
const owner = '00000000-0000-4000-8000-000000000001';
const policy = {
  privacyEn: 'A final reviewed privacy notice for this test campaign.',
  privacyUr: 'یہ اس آزمائشی مہم کے لیے حتمی رازداری کا نوٹس ہے۔',
  rulesEn: 'A final set of approved prize rules for the test campaign.',
  rulesUr: 'یہ آزمائشی مہم کے لیے انعام کے حتمی منظور شدہ اصول ہیں۔',
};
async function submit(email: string, problem = 'Test problem', terms = termsVersion) {
  return db.query('select public.submit_survey_response($1,$2,$3::jsonb,$4)',
    [campaignId, email, JSON.stringify({ level: 'university', problem, email, acceptedRules: true }), terms]);
}
describe('database migration and prize lifecycle (local PostgreSQL WASM)', () => {
  beforeAll(async () => {
    db = new PGlite({ extensions: { pgcrypto } });
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key, email_confirmed_at timestamptz);
    `);
    const directory = new URL('../supabase/migrations/', import.meta.url);
    for (const file of readdirSync(directory).filter((f) => f.endsWith('.sql')).sort())
      await db.exec(readFileSync(new URL(file, directory), 'utf8'));
    campaignId = (await db.query<{ id: string }>('select id from public.campaigns')).rows[0].id;
  }, 30000);
  afterAll(async () => { await db?.close(); });
  it('starts private and draft, and refuses publishing until the rules have been reviewed', async () => {
    await expect(db.query("select public.manage_campaign($1,'open')", [campaignId])).rejects.toThrow(/review/);
    await db.exec('set role anon');
    await expect(db.query('select email from public.participants')).rejects.toThrow(/permission denied/);
    await expect(submit('a@example.com')).rejects.toThrow(/permission denied/);
    await expect(db.query('select public.run_lucky_draw($1)', [campaignId])).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
  });
  it('grants the first confirmed owner only from the privileged server role', async () => {
    const ordinary = '00000000-0000-4000-8000-000000000002';
    const unconfirmed = '00000000-0000-4000-8000-000000000003';
    await db.query('insert into auth.users values ($1,now()),($2,now()),($3,null)', [owner, ordinary, unconfirmed]);
    await db.exec('set role authenticated');
    await expect(db.query('select public.grant_initial_admin($1)', [owner])).rejects.toThrow(/permission denied/);
    await expect(db.query('select * from public.admins')).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
    await db.exec('set role service_role');
    await expect(db.query('select public.grant_initial_admin($1)', [unconfirmed])).rejects.toThrow(/confirmed/);
    await db.query('select public.grant_initial_admin($1)', [owner]);
    await db.query('select public.grant_initial_admin($1)', [owner]);
    await expect(db.query('select public.grant_initial_admin($1)', [ordinary])).rejects.toThrow(/already exists/);
    expect((await db.query('select user_id from public.admins')).rows).toEqual([{ user_id: owner }]);
    await db.exec('reset role');
  });
  it('requires a confirmed allowlisted owner, complete documents and recorded review before publishing', async () => {
    await db.exec('set role authenticated');
    await expect(db.query('select public.review_campaign_rules($1,$2,$3::jsonb)', [campaignId, owner, JSON.stringify(policy)])).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
    await db.exec('set role service_role');
    await expect(db.query('select public.review_campaign_rules($1,$2,$3::jsonb)', [campaignId, '00000000-0000-4000-8000-000000000002', JSON.stringify(policy)])).rejects.toThrow(/Unauthorized/);
    await expect(db.query('select public.review_campaign_rules($1,$2,$3::jsonb)', [campaignId, owner, JSON.stringify({ ...policy, rulesEn: policy.rulesEn + ' [Complete me]' })])).rejects.toThrow(/Complete/);
    await db.query('update public.campaigns set rules_reviewed=true where id=$1', [campaignId]);
    await expect(db.query("select public.manage_campaign($1,'open')", [campaignId])).rejects.toThrow(/review/);
    await db.query('select public.review_campaign_rules($1,$2,$3::jsonb)', [campaignId, owner, JSON.stringify({ ...policy, unrelated: 'never public' })]);
    const record = (await db.query<{ rules_reviewed: boolean; legal_documents: typeof policy; rules_reviewed_by: string; terms_version: string }>('select rules_reviewed,legal_documents,rules_reviewed_by,terms_version from public.campaigns where id=$1', [campaignId])).rows[0];
    expect(record.rules_reviewed).toBe(true);
    expect(record.legal_documents).toEqual(policy);
    expect(record.rules_reviewed_by).toBe(owner);
    expect(record.terms_version).not.toBe('v1-draft');
    termsVersion = record.terms_version;
    await db.exec('reset role');
  });
  it('accepts answers immediately during the published campaign and never marks email verified', async () => {
    await expect(submit('a@example.com')).rejects.toThrow(/not accepting/);
    await db.query("update public.campaigns set opens_at=now()-interval '1 minute', closes_at=now()+interval '1 day', draw_at=now()+interval '2 days' where id=$1", [campaignId]);
    await db.query("select public.manage_campaign($1,'open')", [campaignId]);
    await expect(db.query('select public.review_campaign_rules($1,$2,$3::jsonb)', [campaignId, owner, JSON.stringify(policy)])).rejects.toThrow(/draft/);
    await db.exec('set role service_role');
    await expect(submit('a@example.com', 'Test problem', 'stale')).rejects.toThrow(/Rules changed/);
    await expect(submit('invalid')).rejects.toThrow(/Invalid submission/);
    await submit(' A@Example.com ');
    expect((await db.query('select count(*)::int n from public.prize_entries')).rows[0]).toEqual({ n: 1 });
    await submit('a@example.com', 'Do not overwrite');
    expect((await db.query('select count(*)::int n from public.prize_entries')).rows[0]).toEqual({ n: 1 });
    const saved = (await db.query<{ answers: Record<string, unknown>; accepted_at: string; verified_at: string | null; email: string; contact_verified: string | null; token_hash: string | null }>('select r.answers, r.accepted_at, r.verified_at, p.email, p.verified_at as contact_verified, p.token_hash from public.survey_responses r join public.participants p on p.response_id=r.id')).rows[0];
    expect(saved).toMatchObject({ answers: { level: 'university', problem: 'Test problem' }, email: 'a@example.com', verified_at: null, contact_verified: null, token_hash: null });
    expect(saved.accepted_at).toBeTruthy();
    expect(saved.answers).not.toHaveProperty('email');
    expect(saved.answers).not.toHaveProperty('acceptedRules');
    await submit('b@example.com');
    expect((await db.query('select count(*)::int n from public.prize_entries')).rows[0]).toEqual({ n: 2 });
    expect((await db.query('select count(*)::int n from public.email_send_events')).rows[0]).toEqual({ n: 0 });
    await expect(db.query('select public.run_lucky_draw($1)', [campaignId])).rejects.toThrow(/not available/);
    await db.exec('reset role');
  });
  it('retires the old email-verification RPCs even for the service role', async () => {
    await db.exec('set role service_role');
    await expect(db.query('select public.create_pending_response($1,$2,$3::jsonb,$4,$5)', [campaignId, 'c@example.com', '{}', termsVersion, 'c'.repeat(64)])).rejects.toThrow(/permission denied/);
    await expect(db.query('select public.verify_response($1)', ['c'.repeat(64)])).rejects.toThrow(/permission denied/);
    await expect(db.query('select public.resend_verification($1,$2,$3)', [campaignId, 'c@example.com', 'd'.repeat(64)])).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
  });
  it('blocks new responses after closing and records exactly one eligible draw with audit hash', async () => {
    await db.query("select public.manage_campaign($1,'close')", [campaignId]);
    await expect(submit('new@example.com')).rejects.toThrow(/not accepting/);
    await expect(db.query('select public.run_lucky_draw($1)', [campaignId])).rejects.toThrow(/not available/);
    // Move the test schedule into the past, simulating the scheduled draw time.
    await db.query("update public.campaigns set opens_at=now()-interval '2 days', closes_at=now()-interval '1 day', draw_at=now()-interval '1 minute' where id=$1", [campaignId]);
    await db.query('select public.run_lucky_draw($1)', [campaignId]);
    const { rows } = await db.query<{ eligible_count: number; snapshot_hash: string; entry_id: string }>('select eligible_count,snapshot_hash,entry_id from public.lucky_draws');
    expect(rows).toHaveLength(1);
    expect(rows[0].eligible_count).toBe(2);
    expect(rows[0].snapshot_hash).toMatch(/^[0-9a-f]{64}$/);
    const winner = await db.query<{ accepted_at: string }>('select r.accepted_at from public.prize_entries e join public.participants p on p.id=e.participant_id join public.survey_responses r on r.id=p.response_id where e.id=$1', [rows[0].entry_id]);
    expect(winner.rows[0].accepted_at).toBeTruthy();
    await expect(db.query('select public.run_lucky_draw($1)', [campaignId])).rejects.toThrow();
    expect((await db.query('select count(*)::int n from public.lucky_draws')).rows[0]).toEqual({ n: 1 });
  });
});


describe('direct-submission upgrade preserves historical data', () => {
  it('requires draft reapproval and keeps accepted historical entries without upgrading pending emails', async () => {
    const prior = new PGlite({ extensions: { pgcrypto } });
    try {
      await prior.exec(`
        create role anon; create role authenticated; create role service_role bypassrls;
        create schema auth; create table auth.users(id uuid primary key, email_confirmed_at timestamptz);
      `);
      const directory = new URL('../supabase/migrations/', import.meta.url);
      const files = readdirSync(directory).filter((f) => f.endsWith('.sql')).sort();
      for (const file of files.slice(0, -1)) await prior.exec(readFileSync(new URL(file, directory), 'utf8'));
      await prior.query('insert into auth.users values ($1,now())', [owner]);
      await prior.query('select public.grant_initial_admin($1)', [owner]);
      const draftId = (await prior.query<{ id: string }>('select id from public.campaigns')).rows[0].id;
      await prior.query('select public.review_campaign_rules($1,$2,$3::jsonb)', [draftId, owner, JSON.stringify(policy)]);
      const legacyId = (await prior.query<{ id: string }>(`
        insert into public.campaigns(slug,title,status,opens_at,closes_at,draw_at,reward,terms_version,rules_reviewed)
        values('old-campaign','Previous campaign','active',now()-interval '1 day',now()+interval '1 day',now()+interval '2 days',1000,'old-rules',true)
        returning id
      `)).rows[0].id;
      for (const [email, hash] of [['old@example.com', 'a'.repeat(64)], ['pending@example.com', 'b'.repeat(64)]]) {
        await prior.query('select public.create_pending_response($1,$2,$3::jsonb,$4,$5)', [legacyId, email, '{"problem":"Test"}', 'old-rules', hash]);
      }
      await prior.query('select public.verify_response($1)', ['a'.repeat(64)]);
      await prior.exec(readFileSync(new URL(files.at(-1)!, directory), 'utf8'));
      const draft = (await prior.query('select submission_mode,rules_reviewed,rules_reviewed_at,rules_reviewed_by from public.campaigns where id=$1', [draftId])).rows[0];
      expect(draft).toMatchObject({ submission_mode: 'direct', rules_reviewed: false, rules_reviewed_at: null, rules_reviewed_by: null });
      const legacy = (await prior.query('select submission_mode,terms_version,rules_reviewed from public.campaigns where id=$1', [legacyId])).rows[0];
      expect(legacy).toEqual({ submission_mode: 'email_verified', terms_version: 'old-rules', rules_reviewed: true });
      const counts = (await prior.query('select count(*)::int total,count(accepted_at)::int accepted,count(verified_at)::int verified from public.survey_responses')).rows[0];
      expect(counts).toEqual({ total: 2, accepted: 1, verified: 1 });
      expect((await prior.query('select count(*)::int n from public.prize_entries')).rows[0]).toEqual({ n: 1 });
      expect((await prior.query('select user_id from public.admins')).rows[0]).toEqual({ user_id: owner });
      await expect(prior.query('select public.submit_survey_response($1,$2,$3::jsonb,$4)', [legacyId, 'new@example.com', '{}', 'old-rules'])).rejects.toThrow(/not accepting/);
    } finally { await prior.close(); }
  }, 30000);
});
