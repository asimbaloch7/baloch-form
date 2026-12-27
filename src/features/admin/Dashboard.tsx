import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, UsersRound, CircleCheck, Clock3, Inbox, RefreshCw, Gift, ChevronDown } from 'lucide-react';
import { problemCategories as categoryOptions, type AdminOverview, type ApiRequest, type Campaign, type ResponseRow } from '../../../supabase/functions/_shared/contracts';
import { labels, levels, frequencies } from '../../../supabase/functions/_shared/survey';
import { getOverview, request, isAccessError } from '../../lib/api';
import { csvCell, formatDate, fromPakistanTime, pkr, toPakistanTime } from '../../lib/format';
import { Alert, Loading } from '../../components/Status';


function downloadCsv(rows: ResponseRow[]) {
  const fields = ['id', 'verified_at', 'level', 'institution', 'district', 'age_group', 'no_problem', 'problem', 'frequency', 'severity', 'impacts', 'time_loss', 'workarounds', 'existing_tool', 'resolution', 'gap', 'desired_outcome', 'interested', 'category'];
  const records = rows.map(({ id, verifiedAt, answers: a, category }) =>
    [id, verifiedAt, a.level, a.institution, a.district, a.ageGroup, a.noProblem, a.problem, a.frequency, a.severity || '', a.impacts.join('; '), a.timeLoss, a.workarounds.join('; '), a.existingTool, a.resolution, a.gap, a.desiredOutcome, a.interestedInTesting, category]);
  const csv = [fields, ...records].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'student-voice-research.csv'; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Metric({ label, value, Icon }: { label: string; value: number; Icon: typeof UsersRound }) {
  return <article className="metric-card"><div><span>{label}</span><strong>{value.toLocaleString()}</strong></div><span className="metric-icon"><Icon size={22}/></span></article>;
}
function ChartPanel({ title, data }: { title: string; data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return <section className="admin-card chart-panel"><h2>{title}</h2>
    {data.length === 0 && <p className="muted">No classified responses yet.</p>}
    {data.map((row) => <div className="bar-row" key={row.label}><div><span>{row.label}</span><strong>{row.value}</strong></div><div className="bar-track"><span style={{ width: `${row.value / max * 100}%` }}/></div></div>)}
  </section>;
}

function CampaignSettings({ campaign, busy, act }: { campaign: Campaign; busy: boolean; act: (payload: ApiRequest) => void }) {
  const [opens, setOpens] = useState(toPakistanTime(campaign.opensAt));
  const [closes, setCloses] = useState(toPakistanTime(campaign.closesAt));
  const [draw, setDraw] = useState(toPakistanTime(campaign.drawAt));
  const [error, setError] = useState('');
  return <section className="admin-card">
    <div className="card-heading"><div><h2>Campaign settings</h2><p>All dates are in Pakistan Standard Time.</p></div><span className={`status-tag ${campaign.status}`}>{campaign.status}</span></div>
    <form onSubmit={(e) => {
      e.preventDefault(); setError('');
      try {
        const settings = { opensAt: fromPakistanTime(opens), closesAt: fromPakistanTime(closes), drawAt: fromPakistanTime(draw) };
        if (!(settings.opensAt < settings.closesAt && settings.closesAt <= settings.drawAt)) throw new Error('Opening must be before closing, and draw must be at or after closing.');
        act({ action: 'admin.configure', settings });
      } catch (err) { setError(err instanceof Error ? err.message : 'Invalid date.'); }
    }}>
      <div className="date-grid">
        <label className="input-label">Opens<input className="text-input" type="datetime-local" required value={opens} onChange={(e) => setOpens(e.target.value)} disabled={campaign.status !== 'draft'}/></label>
        <label className="input-label">Closes<input className="text-input" type="datetime-local" required value={closes} onChange={(e) => setCloses(e.target.value)} disabled={campaign.status !== 'draft'}/></label>
        <label className="input-label">Draw<input className="text-input" type="datetime-local" required value={draw} onChange={(e) => setDraw(e.target.value)} disabled={campaign.status !== 'draft'}/></label>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="action-row">
        {campaign.status === 'draft' && <><button className="button outline" disabled={busy}>Save schedule</button><button type="button" className="button primary" disabled={busy} onClick={() => { if (window.confirm('Publish the saved schedule? Confirm that privacy and draw rules are finalized.')) act({ action: 'admin.open' }); }}>Publish campaign</button></>}
        {['active', 'scheduled'].includes(campaign.status) && <button type="button" className="button danger" disabled={busy} onClick={() => { if (window.confirm('Close the survey now? Pending verifications will no longer qualify.')) act({ action: 'admin.close' }); }}>Close submissions</button>}
        {['closed', 'completed'].includes(campaign.status) && <p className="muted">Submissions are closed. The draw cannot be rerun.</p>}
      </div>
    </form>
  </section>;
}

function DrawPanel({ overview, busy, act }: { overview: AdminOverview; busy: boolean; act: (payload: ApiRequest) => void }) {
  const { campaign, draw } = overview;
  const canDraw = campaign.status === 'closed' && campaign.count > 0 && Date.now() >= Date.parse(campaign.drawAt);
  return <section className="admin-card draw-card">
    <div className="card-heading"><div><h2>Lucky draw</h2><p>{pkr(campaign.reward)} · one winner</p></div><Gift size={27}/></div>
    {draw ? <div className="winner">
      <strong>Selected winner</strong>
      <p>{draw.email}</p><p className="muted">Selected {formatDate(draw.drawnAt)} from {draw.eligibleCount} eligible entries.</p>
      <details><summary>Draw audit</summary><p className="mono">Entry: {draw.entryId}<br/>Snapshot: {draw.snapshotHash}</p></details>
      {draw.awardedAt ? <span className="status-tag completed">Award recorded</span> :
        <button className="button outline" disabled={busy} onClick={() => { if (window.confirm('Record that the prize has been paid?')) act({ action: 'admin.award' }); }}>Mark prize awarded</button>}
      <p className="field-hint">Contact the selected winner manually using the verified email. Do not publish personal information.</p>
    </div> : <>
      <p>{campaign.count} verified responses eligible, subject to the published rules.</p>
      <p className="muted">Draw scheduled: {formatDate(campaign.drawAt)} PKT. The server permits a single draw after closure and the scheduled time.</p>
      <button className="button primary" disabled={!canDraw || busy} onClick={() => { if (window.confirm('Run the one-time random draw? This decision cannot be undone.')) act({ action: 'admin.draw' }); }}><Gift size={18}/>Run lucky draw</button>
    </>}
  </section>;
}

function ResponseList({ rows, act, busy }: { rows: ResponseRow[]; act: (payload: ApiRequest) => void; busy: boolean }) {
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('');
  const [category, setCategory] = useState('');
  const [institution, setInstitution] = useState('');
  const [severity, setSeverity] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const filtered = rows.filter((r) => (!level || r.answers.level === level) &&
    (!category || r.category === category) && (!institution || r.answers.institution === institution) &&
    (!severity || r.answers.severity >= Number(severity)) &&
    (!search || [r.answers.problem, r.answers.district, r.answers.gap, r.answers.existingTool].join(' ').toLowerCase().includes(search.toLowerCase())));
  const pageCount = Math.max(1, Math.ceil(filtered.length / 10));
  const currentPage = Math.min(page, pageCount);
  return <section className="admin-card">
    <div className="card-heading"><div><h2>Verified responses</h2><p>Read, classify and export research answers. Email addresses are excluded.</p></div><button className="button outline" onClick={() => downloadCsv(filtered)}><Download size={17}/>Export CSV</button></div>
    <div className="filters">
      <input className="text-input" aria-label="Search responses" placeholder="Search problems, districts…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}/>
      <select aria-label="Education level" value={level} onChange={(e) => { setLevel(e.target.value); setPage(1); }}><option value="">All levels</option>{levels.map((v) => <option key={v} value={v}>{labels[v].en}</option>)}</select>
      <select aria-label="Institution type" value={institution} onChange={(e) => { setInstitution(e.target.value); setPage(1); }}><option value="">All institutions</option><option value="government">Government</option><option value="private">Private</option><option value="other">Other</option></select>
      <select aria-label="Minimum severity" value={severity} onChange={(e) => { setSeverity(e.target.value); setPage(1); }}><option value="">Any severity</option><option value="3">3 or higher</option><option value="4">4 or higher</option><option value="5">5 only</option></select>
      <select aria-label="Problem category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}><option value="">All categories</option>{categoryOptions.map((v) => <option key={v}>{v}</option>)}</select>
    </div>
    <p className="muted">{filtered.length} matching responses</p>
    <div className="response-list">
      {filtered.slice((currentPage - 1) * 10, currentPage * 10).map((r) => <article className="response" key={r.id}>
        <button className="response-summary" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>
          <div><small>{labels[r.answers.level]?.en} · {r.answers.district || 'District not provided'}</small><strong>{r.answers.noProblem ? 'No significant problem' : r.answers.problem}</strong></div>
          <span className="severity-pill">{r.answers.severity ? `${r.answers.severity}/5` : 'N/A'}</span><ChevronDown size={18}/>
        </button>
        {open === r.id && <div className="response-details">
          <dl>
            <div><dt>Verified</dt><dd>{r.verifiedAt ? formatDate(r.verifiedAt) : '—'}</dd></div>
            <div><dt>Institution</dt><dd>{labels[r.answers.institution]?.en}</dd></div>
            <div><dt>Frequency</dt><dd>{labels[r.answers.frequency]?.en ?? '—'}</dd></div>
            <div><dt>Impact</dt><dd>{r.answers.impacts.map((v) => labels[v]?.en).join(', ') || '—'}</dd></div>
            <div><dt>Time lost</dt><dd>{labels[r.answers.timeLoss]?.en ?? '—'}</dd></div>
            <div><dt>Current approaches</dt><dd>{r.answers.workarounds.map((v) => labels[v]?.en).join(', ') || '—'}</dd></div>
            <div><dt>Existing tool</dt><dd>{r.answers.existingTool || '—'}</dd></div>
            <div><dt>Resolution</dt><dd>{labels[r.answers.resolution]?.en ?? '—'}</dd></div>
            <div><dt>Solution gap</dt><dd>{r.answers.gap || '—'}</dd></div>
            <div><dt>Desired outcome</dt><dd>{r.answers.desiredOutcome || '—'}</dd></div>
          </dl>
          <label className="input-label">Research category<select disabled={busy} value={r.category ?? ''} onChange={(e) => act({ action: 'admin.tag', id: r.id, category: e.target.value })}><option value="">Unclassified</option>{categoryOptions.map((v) => <option key={v}>{v}</option>)}</select></label>
        </div>}
      </article>)}
      {filtered.length === 0 && <p className="empty-state">No matching verified responses.</p>}
    </div>
    <div className="pagination"><button className="button outline" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Previous</button><span>Page {currentPage} of {pageCount}</span><button className="button outline" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>Next</button></div>
  </section>;
}

export function Dashboard({ onAccessDenied }: { onAccessDenied: () => void }) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'overview' | 'responses' | 'campaign'>('overview');
  const refresh = useCallback(async () => {
    try { setOverview(await getOverview()); setError(''); }
    catch (err) { if (isAccessError(err)) { setOverview(null); onAccessDenied(); } else setError(err instanceof Error ? err.message : 'Unable to load admin dashboard.'); }
  }, [onAccessDenied]);
  useEffect(() => { void refresh(); }, [refresh]);
  const levelData = useMemo(() => levels.map((level) => ({ label: labels[level].en, value: overview?.responses.filter((r) => r.answers.level === level).length ?? 0 })), [overview]);
  const categoryData = useMemo(() => categoryOptions.map((label) => ({ label, value: overview?.responses.filter((r) => r.category === label).length ?? 0 })).filter((r) => r.value > 0), [overview]);
  async function perform(payload: ApiRequest) {
    setBusy(true); setError('');
    try { await request(payload); await refresh(); }
    catch (err) { if (isAccessError(err)) { setOverview(null); onAccessDenied(); } else setError(err instanceof Error ? err.message : 'Action failed.'); }
    finally { setBusy(false); }
  }
  if (!overview) return error ? <Alert>{error}</Alert> : <Loading/>;
  const { campaign } = overview;
  const verified = overview.responses;
  const act = (payload: ApiRequest) => { void perform(payload); };
  return <>
    <div className="admin-toolbar"><div className="tabs">
      {(['overview', 'responses', 'campaign'] as const).map((v) => <button key={v} className={tab === v ? 'active' : ''} onClick={() => setTab(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
    </div><button className="button outline" disabled={busy} onClick={() => void refresh()}><RefreshCw size={16}/>Refresh</button></div>
    {error && <Alert>{error}</Alert>}
    {tab === 'overview' && <>
      <div className="metrics-grid">
        <Metric label="Total received" value={campaign.count + overview.pendingCount} Icon={Inbox}/>
        <Metric label="Verified responses" value={campaign.count} Icon={UsersRound}/>
        <Metric label="Verified today" value={overview.todayCount} Icon={CircleCheck}/>
        <Metric label="Pending verification" value={overview.pendingCount} Icon={Clock3}/>
      </div>
      <div className="admin-two"><ChartPanel title="Education levels" data={levelData}/><ChartPanel title="Classified problem categories" data={categoryData}/></div>
      <div className="admin-two"><ChartPanel title="Problem frequency" data={frequencies.map((v) => ({ label: labels[v].en, value: verified.filter((r) => r.answers.frequency === v).length }))}/><ChartPanel title="Reported problems" data={[{ label: 'Experienced a problem', value: verified.filter((r) => !r.answers.noProblem).length }, { label: 'No significant problem', value: verified.filter((r) => r.answers.noProblem).length }]}/></div>
      <div className="admin-two"><ChartPanel title="Reported severity" data={[1,2,3,4,5].map((n) => ({ label: `${n} / 5`, value: verified.filter((r) => r.answers.severity === n).length }))}/><ChartPanel title="Existing solution effectiveness" data={['fully','partly','not_at_all'].map((v) => ({ label: labels[v].en, value: verified.filter((r) => r.answers.resolution === v).length }))}/></div>
    </>}
    {tab === 'responses' && <ResponseList rows={verified} act={act} busy={busy}/>}
    {tab === 'campaign' && <><CampaignSettings key={campaign.id + campaign.opensAt + campaign.closesAt + campaign.drawAt} campaign={campaign} busy={busy} act={act}/><DrawPanel overview={overview} busy={busy} act={act}/></>}
  </>;
}
