import { useState } from 'react';
import type { AdminOverview, ApiRequest } from '../../../supabase/functions/_shared/contracts';
import { legalFields, parseLegalDocuments } from '../../../supabase/functions/_shared/legal';
import { claimWindowOptions, defaultPolicySettings, deletionWindowOptions, generatePolicyDocuments, type ClaimWindow, type DeletionWindow } from './policy';
import { PolicyPreview } from './PolicyPreview';
import { Alert } from '../../components/Status';
import { formatDate, fromPakistanTime, toPakistanTime } from '../../lib/format';

const serviceLabels: Record<string, string> = {
  TURNSTILE_SECRET_KEY: 'Cloudflare Turnstile secret',
};

export function CampaignSettings({ overview, busy, act }: {
  overview: AdminOverview; busy: boolean; act: (payload: ApiRequest) => void;
}) {
  const { campaign, rulesReviewed, missingServices, localOnly } = overview;
  const draft = campaign.status === 'draft';
  const [opens, setOpens] = useState(toPakistanTime(campaign.opensAt));
  const [closes, setCloses] = useState(toPakistanTime(campaign.closesAt));
  const [draw, setDraw] = useState(toPakistanTime(campaign.drawAt));
  const [policy, setPolicy] = useState(defaultPolicySettings);
  const [editingRules, setEditingRules] = useState(!rulesReviewed || !campaign.legal);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const scheduleDirty = opens !== toPakistanTime(campaign.opensAt) || closes !== toPakistanTime(campaign.closesAt) || draw !== toPakistanTime(campaign.drawAt);
  const generated = generatePolicyDocuments(policy);
  // Previously approved documents remain authoritative until a new version is approved.
  const savedDocuments = rulesReviewed ? campaign.legal : null;
  const documents = editingRules || !savedDocuments ? generated : savedDocuments;
  const validDocuments = parseLegalDocuments(documents);
  const reviewSaved = Boolean(savedDocuments && validDocuments
    && legalFields.every((field) => validDocuments[field] === savedDocuments[field]));
  const blockers: string[] = [];
  if (campaign.submissionMode !== 'direct') blockers.push('Apply the direct-submissions database migration and deploy the updated Edge Function.');
  if (scheduleDirty) blockers.push('Save your updated schedule.');
  if (Date.parse(campaign.closesAt) <= Date.now()) blockers.push('Set a closing date in the future.');
  if (!reviewSaved) blockers.push('Review and approve the generated campaign rules below.');
  if (!Array.isArray(missingServices)) blockers.push('Deploy the updated student-voice Edge Function and refresh.');
  else if (missingServices.length) blockers.push('Set the missing Supabase Edge Function secrets: ' + missingServices.map((key) => serviceLabels[key] ?? key).join(', ') + '.');

  return <>
    <section className="admin-card">
      <div className="card-heading"><div><h2>Campaign settings</h2><p>All dates are in Pakistan Standard Time.</p></div><span className={`status-tag ${campaign.status}`}>{campaign.status}</span></div>
      {!draft && campaign.submissionMode === 'email_verified' && <Alert>This campaign was published with the previous email-verification rules. New submissions are paused; its existing entries and draw rules are preserved.</Alert>}
      <form onSubmit={(e) => {
        e.preventDefault(); setError('');
        try {
          const settings = { opensAt: fromPakistanTime(opens), closesAt: fromPakistanTime(closes), drawAt: fromPakistanTime(draw) };
          if (!(settings.opensAt < settings.closesAt && settings.closesAt <= settings.drawAt)) throw new Error('Opening must be before closing, and draw must be at or after closing.');
          if (Date.parse(settings.closesAt) <= Date.now()) throw new Error('Choose a closing date in the future.');
          act({ action: 'admin.configure', settings });
        } catch (err) { setError(err instanceof Error ? err.message : 'Invalid date.'); }
      }}>
        <div className="date-grid">
          <label className="input-label">Opens<input className="text-input" type="datetime-local" required value={opens} onChange={(e) => setOpens(e.target.value)} disabled={!draft || busy}/></label>
          <label className="input-label">Closes<input className="text-input" type="datetime-local" required value={closes} onChange={(e) => setCloses(e.target.value)} disabled={!draft || busy}/></label>
          <label className="input-label">Draw<input className="text-input" type="datetime-local" required value={draw} onChange={(e) => setDraw(e.target.value)} disabled={!draft || busy}/></label>
        </div>
        {error && <Alert>{error}</Alert>}
        {draft && <>
          <div className="publish-checklist" role="status">
            <strong>{blockers.length ? 'Before publishing' : 'Ready to publish'}</strong>
            {blockers.length ? <ul>{blockers.map((item) => <li key={item}>{item}</li>)}</ul>
              : <p>Rules are approved, the schedule is saved and required service configuration is present. Test a complete submission before sharing the survey.</p>}
            {localOnly && <p className="notice">Development only: the public site URL points to localhost. Do not invite real participants until the public domain and production services are configured.</p>}
          </div>
          <div className="action-row">
            <button className="button outline" disabled={busy || !scheduleDirty}>Save schedule</button>
            <button type="button" className="button primary" disabled={busy || blockers.length > 0} onClick={() => {
              if (window.confirm(`Publish the saved campaign? It opens ${formatDate(campaign.opensAt)} PKT and closes ${formatDate(campaign.closesAt)} PKT.`)) act({ action: 'admin.open' });
            }}>Publish campaign</button>
          </div>
        </>}
        {['active', 'scheduled'].includes(campaign.status) && <div className="action-row"><button type="button" className="button danger" disabled={busy} onClick={() => { if (window.confirm('Close the survey now? New responses will no longer be accepted.')) act({ action: 'admin.close' }); }}>Close submissions</button></div>}
        {['closed', 'completed'].includes(campaign.status) && <p className="muted">Submissions are closed. The draw cannot be rerun.</p>}
      </form>
    </section>
    {draft && <section className="admin-card" aria-labelledby="review-heading">
      <div className="card-heading"><div><h2 id="review-heading">Review campaign rules</h2><p>Finalize the actual public privacy notice and prize rules before opening the survey.</p></div>
        <span className={`status-tag ${reviewSaved ? 'completed' : 'draft'}`}>{reviewSaved ? 'Approved' : 'Review required'}</span>
      </div>
      <p className="muted">Choose the claim and data-deletion deadlines. The privacy notice and prize rules are generated in English and Urdu. No text editing is required.</p>
      <form className="legal-review-form" onSubmit={(e) => { e.preventDefault(); if (confirmed && validDocuments && !reviewSaved) act({ action: 'admin.reviewRules', documents: validDocuments, confirmed: true }); }}>
        {editingRules || !savedDocuments ? <>
          <div className="policy-settings-grid">
            <label className="input-label">Prize claim window
              <select value={policy.claimDays} disabled={busy} onChange={(e) => {
                setPolicy((current) => ({ ...current, claimDays: Number(e.target.value) as ClaimWindow })); setConfirmed(false);
              }}>{claimWindowOptions.map((days) => <option key={days} value={days}>{days} days after winner notification</option>)}</select>
            </label>
            <label className="input-label">Delete student data
              <select value={policy.deletionDays} disabled={busy} onChange={(e) => {
                setPolicy((current) => ({ ...current, deletionDays: Number(e.target.value) as DeletionWindow })); setConfirmed(false);
              }}>{deletionWindowOptions.map((days) => <option key={days} value={days}>{days === 0 ? 'As soon as all conditions are met' : 'Within ' + days + ' days after all conditions are met'}</option>)}</select>
            </label>
          </div>
          <div className="policy-summary">
            <strong>Data deletion begins once</strong>
            <ul><li>The campaign is closed.</li><li>The team has finalized the project idea.</li><li>The lucky draw and prize claim process are resolved.</li></ul>
            <p>Delete individual answers, email addresses and identifiable exports. Only non-identifying summaries may remain.</p>
          </div>
          <div className="policy-summary">
            <strong>Participation and prize eligibility</strong>
            <p>Matric, intermediate and university students; one submission per email address per campaign. Email ownership is not verified. Under-18 students need guardian permission and their guardian’s email. One winner, no redraw.</p>
          </div>
        </> : <div className="action-row">
          <button type="button" className="button outline" disabled={busy} onClick={() => { setEditingRules(true); setConfirmed(false); }}>Change policy settings</button>
          <span className="muted">Your previously approved version is still saved.</span>
        </div>}
        <PolicyPreview documents={documents}/>
        <p className="field-hint">The organizer must arrange appropriate guardian consent, contact the winner, track the claim deadline and delete the data manually. The app does not automate these tasks. Review applicable requirements before launch.</p>
        {!reviewSaved && <label className="checkbox-line neutral"><input type="checkbox" checked={confirmed} disabled={busy || !validDocuments} onChange={(e) => setConfirmed(e.target.checked)}/>
          I have reviewed both generated policy texts and confirm that our team will follow the eligibility, guardian-permission, prize-claim and data-deletion commitments.
        </label>}
        <div className="action-row">{!reviewSaved && <button className="button primary" disabled={busy || !confirmed || !validDocuments}>Save &amp; approve rules</button>}
          {savedDocuments && editingRules && !reviewSaved && <button type="button" className="button outline" disabled={busy} onClick={() => { setEditingRules(false); setConfirmed(false); }}>Cancel changes</button>}
          {reviewSaved && <span className="muted">Approved version: {campaign.termsVersion}</span>}</div>
      </form>
    </section>}
    {!draft && campaign.legal && <section className="admin-card"><h2>Published rules</h2><p className="muted">Version {campaign.termsVersion} · Rules are locked after publishing.</p>
      <div className="action-row"><a href="/privacy" target="_blank" rel="noreferrer" className="button outline">View privacy notice</a><a href="/rules" target="_blank" rel="noreferrer" className="button outline">View prize draw rules</a></div>
    </section>}
  </>;
}
