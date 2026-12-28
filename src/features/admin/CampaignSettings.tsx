import { useState } from 'react';
import type { AdminOverview, ApiRequest } from '../../../supabase/functions/_shared/contracts';
import { draftLegalDocuments, legalFields, maxLegalLength, parseLegalDocuments, type LegalDocuments } from '../../../supabase/functions/_shared/legal';
import { Alert } from '../../components/Status';
import { formatDate, fromPakistanTime, toPakistanTime } from '../../lib/format';

const policyLabels: Record<keyof LegalDocuments, string> = {
  privacyEn: 'Privacy notice (English)', privacyUr: 'Privacy notice (Urdu)',
  rulesEn: 'Prize draw rules (English)', rulesUr: 'Prize draw rules (Urdu)',
};
const serviceLabels: Record<string, string> = {
  BREVO_API_KEY: 'Brevo API key', SENDER_EMAIL: 'Verified sender email', TURNSTILE_SECRET_KEY: 'Cloudflare Turnstile secret',
};

export function CampaignSettings({ overview, busy, act }: {
  overview: AdminOverview; busy: boolean; act: (payload: ApiRequest) => void;
}) {
  const { campaign, rulesReviewed, missingServices, localOnly } = overview;
  const draft = campaign.status === 'draft';
  const [opens, setOpens] = useState(toPakistanTime(campaign.opensAt));
  const [closes, setCloses] = useState(toPakistanTime(campaign.closesAt));
  const [draw, setDraw] = useState(toPakistanTime(campaign.drawAt));
  const [documents, setDocuments] = useState<LegalDocuments>(campaign.legal ?? draftLegalDocuments);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const scheduleDirty = opens !== toPakistanTime(campaign.opensAt) || closes !== toPakistanTime(campaign.closesAt) || draw !== toPakistanTime(campaign.drawAt);
  const validDocuments = parseLegalDocuments(documents);
  const reviewSaved = Boolean(rulesReviewed && campaign.legal && validDocuments
    && legalFields.every((field) => validDocuments[field] === campaign.legal?.[field]));
  const blockers: string[] = [];
  if (scheduleDirty) blockers.push('Save your updated schedule.');
  if (Date.parse(campaign.closesAt) <= Date.now()) blockers.push('Set a closing date in the future.');
  if (!reviewSaved) blockers.push('Complete and approve the campaign rules below.');
  if (!Array.isArray(missingServices)) blockers.push('Deploy the updated student-voice Edge Function and refresh.');
  else if (missingServices.length) blockers.push('Set the missing Supabase Edge Function secrets: ' + missingServices.map((key) => serviceLabels[key] ?? key).join(', ') + '.');

  return <>
    <section className="admin-card">
      <div className="card-heading"><div><h2>Campaign settings</h2><p>All dates are in Pakistan Standard Time.</p></div><span className={`status-tag ${campaign.status}`}>{campaign.status}</span></div>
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
              : <p>Rules are approved, the schedule is saved and required service configuration is present. Verify live email delivery before sharing the survey.</p>}
            {localOnly && <p className="notice">Development only: verification links point to localhost. Do not invite real participants until the public domain and production services are configured.</p>}
          </div>
          <div className="action-row">
            <button className="button outline" disabled={busy || !scheduleDirty}>Save schedule</button>
            <button type="button" className="button primary" disabled={busy || blockers.length > 0} onClick={() => {
              if (window.confirm(`Publish the saved campaign? It opens ${formatDate(campaign.opensAt)} PKT and closes ${formatDate(campaign.closesAt)} PKT.`)) act({ action: 'admin.open' });
            }}>Publish campaign</button>
          </div>
        </>}
        {['active', 'scheduled'].includes(campaign.status) && <div className="action-row"><button type="button" className="button danger" disabled={busy} onClick={() => { if (window.confirm('Close the survey now? Pending verifications will no longer qualify.')) act({ action: 'admin.close' }); }}>Close submissions</button></div>}
        {['closed', 'completed'].includes(campaign.status) && <p className="muted">Submissions are closed. The draw cannot be rerun.</p>}
      </form>
    </section>
    {draft && <section className="admin-card" aria-labelledby="review-heading">
      <div className="card-heading"><div><h2 id="review-heading">Review campaign rules</h2><p>Finalize the actual public privacy notice and prize rules before opening the survey.</p></div>
        <span className={`status-tag ${reviewSaved ? 'completed' : 'draft'}`}>{reviewSaved ? 'Approved' : 'Review required'}</span>
      </div>
      <p className="muted">The template is a draft. Replace every bracketed prompt with your final policy. Confirm eligibility, guardian permission, contact-data retention and the claim deadline. The application does not automatically enforce a claim deadline or delete contacts; arrange those operationally. Review applicable requirements before launch.</p>
      <form className="legal-review-form" onSubmit={(e) => { e.preventDefault(); if (confirmed && validDocuments) act({ action: 'admin.reviewRules', documents: validDocuments, confirmed: true }); }}>
        <div className="legal-review-grid">{legalFields.map((field) => <label className="input-label" key={field}>{policyLabels[field]}
          <textarea rows={9} dir={field.endsWith('Ur') ? 'rtl' : 'ltr'} lang={field.endsWith('Ur') ? 'ur' : 'en'} required maxLength={maxLegalLength}
            disabled={busy} value={documents[field]} onChange={(e) => { setDocuments((current) => ({ ...current, [field]: e.target.value })); setConfirmed(false); }}/>
        </label>)}</div>
        {!validDocuments && <p className="field-hint">Each text must be between 40 and {maxLegalLength.toLocaleString()} characters and contain no bracketed draft prompts.</p>}
        <label className="checkbox-line neutral"><input type="checkbox" checked={confirmed} disabled={busy || !validDocuments} onChange={(e) => setConfirmed(e.target.checked)}/>
          I have reviewed and finalized both languages, including guardian permission, eligibility, the prize claim procedure and data retention. These are the policies I will publish and follow.
        </label>
        <div className="action-row"><button className="button primary" disabled={busy || !confirmed || !validDocuments || reviewSaved}>Save &amp; approve rules</button>
          {reviewSaved && <span className="muted">Approved version: {campaign.termsVersion}</span>}</div>
      </form>
    </section>}
    {!draft && campaign.legal && <section className="admin-card"><h2>Published rules</h2><p className="muted">Version {campaign.termsVersion} · Rules are locked after publishing.</p>
      <div className="action-row"><a href="/privacy" target="_blank" rel="noreferrer" className="button outline">View privacy notice</a><a href="/rules" target="_blank" rel="noreferrer" className="button outline">View prize draw rules</a></div>
    </section>}
  </>;
}
