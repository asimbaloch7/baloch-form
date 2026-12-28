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
const hashA = 'a'.repeat(64);
const hashB = 'b'.repeat(64);
const hashC = 'c'.repeat(64);
async function pending(email: string, hash: string) {
  return (await db.query<{ result: { send: boolean } }>(
    'select public.create_pending_response($1,$2,$3::jsonb,$4,$5) as result',
    [campaignId, email, JSON.stringify({ level: 'university', problem: 'Test problem' }), termsVersion, hash],
  )).rows[0].result;
}
async function verify(hash: string) {
  return db.query('select public.verify_response($1)', [hash]);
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
  it('accepts pending submissions only during an active campaign, suppresses duplicate sends and verifies exactly once', async () => {
    await expect(pending('a@example.com', hashA)).rejects.toThrow(/not accepting/);
    await db.query("update public.campaigns set opens_at=now()-interval '1 minute', closes_at=now()+interval '1 day', draw_at=now()+interval '2 days' where id=$1", [campaignId]);
    await db.query("select public.manage_campaign($1,'open')", [campaignId]);
    await expect(db.query('select public.review_campaign_rules($1,$2,$3::jsonb)', [campaignId, owner, JSON.stringify(policy)])).rejects.toThrow(/draft/);
    expect((await pending('a@example.com', hashA)).send).toBe(true);
    expect((await pending('a@example.com', hashB)).send).toBe(false);
    expect((await db.query('select count(*)::int n from public.prize_entries')).rows[0]).toEqual({ n: 0 });
    await verify(hashA);
    await verify(hashA);
    expect((await pending('a@example.com', hashB)).send).toBe(false);
    expect((await db.query('select count(*)::int n from public.prize_entries')).rows[0]).toEqual({ n: 1 });
    expect((await pending('b@example.com', hashB)).send).toBe(true);
    await verify(hashB);
    expect((await db.query('select count(*)::int n from public.prize_entries')).rows[0]).toEqual({ n: 2 });
    expect((await pending('c@example.com', hashC)).send).toBe(true);
    await expect(db.query('select public.run_lucky_draw($1)', [campaignId])).rejects.toThrow(/not available/);
  });
  it('resends only a pending verification, enforces cooldown and replaces the previous token', async () => {
    const fresh = 'e'.repeat(64);
    const resend = async (email: string) => (await db.query<{ result: { send: boolean } }>(
      'select public.resend_verification($1,$2,$3) as result', [campaignId, email, fresh],
    )).rows[0].result;
    expect((await resend('unknown@example.com')).send).toBe(false);
    expect((await resend('a@example.com')).send).toBe(false);
    expect((await resend('c@example.com')).send).toBe(false);
    await db.exec("update public.participants set last_send_at=now()-interval '2 minutes' where email='c@example.com'");
    expect((await resend('c@example.com')).send).toBe(true);
    expect((await resend('c@example.com')).send).toBe(false);
    await expect(verify(hashC)).rejects.toThrow(/Invalid or expired/);
  });
  it('blocks verification after closing and records exactly one eligible draw with audit hash', async () => {
    await db.query("select public.manage_campaign($1,'close')", [campaignId]);
    await expect(verify('e'.repeat(64))).rejects.toThrow(/closed/);
    await expect(pending('new@example.com', 'd'.repeat(64))).rejects.toThrow(/not accepting/);
    await expect(db.query('select public.run_lucky_draw($1)', [campaignId])).rejects.toThrow(/not available/);
    // Move the test schedule into the past, simulating the scheduled draw time.
    await db.query("update public.campaigns set opens_at=now()-interval '2 days', closes_at=now()-interval '1 day', draw_at=now()-interval '1 minute' where id=$1", [campaignId]);
    await db.query('select public.run_lucky_draw($1)', [campaignId]);
    const { rows } = await db.query<{ eligible_count: number; snapshot_hash: string; entry_id: string }>('select eligible_count,snapshot_hash,entry_id from public.lucky_draws');
    expect(rows).toHaveLength(1);
    expect(rows[0].eligible_count).toBe(2);
    expect(rows[0].snapshot_hash).toMatch(/^[0-9a-f]{64}$/);
    const winner = await db.query('select p.verified_at from public.prize_entries e join public.participants p on p.id=e.participant_id where e.id=$1', [rows[0].entry_id]);
    expect(winner.rows[0]).toBeTruthy();
    await expect(db.query('select public.run_lucky_draw($1)', [campaignId])).rejects.toThrow();
    expect((await db.query('select count(*)::int n from public.lucky_draws')).rows[0]).toEqual({ n: 1 });
  });
});

