import type { Campaign, CampaignStatus, AdminOverview, ResponseRow, DrawResult } from '../_shared/contracts.ts';
import { parseLegalDocuments } from '../_shared/legal.ts';
import { HttpError, missingSubmissionServices, requiredEnv, type Db } from './security.ts';

interface CampaignRow {
  id: string; title: string; status: 'draft' | 'active' | 'closed' | 'completed';
  opens_at: string; closes_at: string; draw_at: string; closed_at: string | null;
  submission_mode: Campaign['submissionMode'];
  reward: number; terms_version: string; rules_reviewed: boolean;
  legal_documents: unknown; rules_reviewed_at: string | null; rules_reviewed_by: string | null;
}
export async function getCampaignRow(db: Db): Promise<CampaignRow> {
  const { data, error } = await db.from('campaigns').select('*')
    .eq('slug', Deno.env.get('CAMPAIGN_SLUG') ?? 'student-voice').single();
  if (error || !data) throw new HttpError(503, 'Campaign is not configured.');
  return data as CampaignRow;
}
export function effectiveStatus(row: CampaignRow): CampaignStatus {
  if (row.status !== 'active') return row.status;
  if (Date.now() < Date.parse(row.opens_at)) return 'scheduled';
  return Date.now() >= Date.parse(row.closes_at) ? 'closed' : 'active';
}

export async function getPublicCampaign(db: Db, row: CampaignRow): Promise<Campaign> {
  const { count, error } = await db.from('prize_entries').select('id', { count: 'exact', head: true }).eq('campaign_id', row.id);
  if (error) throw new Error('Unable to count accepted responses.');
  return {
    id: row.id, title: row.title, status: effectiveStatus(row), submissionMode: row.submission_mode, opensAt: row.opens_at,
    closesAt: row.closed_at ?? row.closes_at, drawAt: row.draw_at, reward: row.reward,
    termsVersion: row.terms_version, count: count ?? 0,
    legal: row.rules_reviewed ? parseLegalDocuments(row.legal_documents) : null,
  };
}
function pakistanMidnight(): string {
  const d = new Date(Date.now() + 5 * 3600000);
  const date = d.toISOString().slice(0, 10);
  return new Date(`${date}T00:00:00+05:00`).toISOString();
}

export async function getAdminOverview(db: Db, row: CampaignRow): Promise<AdminOverview> {
  const campaign = await getPublicCampaign(db, row);
  const responses: ResponseRow[] = [];
  // Fetch in bounded pages, avoiding Supabase's default row limit.
  // Intended for a small exploratory campaign. A very large campaign needs server-side pagination.
  if (campaign.count > 10000) throw new HttpError(409, 'This campaign exceeds the dashboard limit of 10,000 responses. Export via a secured database query or implement server-side pagination.');
  const size = 250;
  for (let offset = 0; offset < campaign.count; offset += size) {
    const { data, error } = await db.from('survey_responses').select('id,answers,created_at,accepted_at,category')
      .eq('campaign_id', row.id).not('accepted_at', 'is', null)
      .order('accepted_at', { ascending: false }).order('id').range(offset, offset + size - 1);
    if (error) throw new Error('Unable to load responses.');
    for (const r of data ?? []) responses.push({ id: r.id, answers: r.answers, createdAt: r.created_at, acceptedAt: r.accepted_at, category: r.category });
  }
  const [pending, today, result] = await Promise.all([
    db.from('survey_responses').select('id', { count: 'exact', head: true }).eq('campaign_id', row.id).is('accepted_at', null),
    db.from('survey_responses').select('id', { count: 'exact', head: true }).eq('campaign_id', row.id).gte('accepted_at', pakistanMidnight()),
    db.from('lucky_draws').select('*').eq('campaign_id', row.id).maybeSingle(),
  ]);
  if (pending.error || today.error || result.error) throw new Error('Unable to load campaign metrics.');
  let draw: DrawResult | null = null;
  if (result.data) {
    const d = result.data;
    const entry = await db.from('prize_entries').select('participant_id').eq('id', d.entry_id).single();
    if (entry.error || !entry.data) throw new Error('Unable to load draw record.');
    const contact = await db.from('participants').select('email').eq('id', entry.data.participant_id).single();
    if (contact.error) throw new Error('Unable to load winner contact.');
    draw = { id: d.id, entryId: d.entry_id, email: contact.data?.email ?? 'Contact removed',
      eligibleCount: d.eligible_count, drawnAt: d.drawn_at, awardedAt: d.awarded_at, snapshotHash: d.snapshot_hash };
  }
  return { campaign, responses,
    rulesReviewed: Boolean(row.rules_reviewed && campaign.legal && row.rules_reviewed_at && row.rules_reviewed_by),
    missingServices: missingSubmissionServices(),
    localOnly: ['localhost', '127.0.0.1', '[::1]'].includes(new URL(requiredEnv('PUBLIC_SITE_URL')).hostname),
    pendingCount: pending.count ?? 0, todayCount: today.count ?? 0, draw };
}

