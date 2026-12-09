import { protocolCategories, protocolLabel } from '../../shared/lib/protocolLabels';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Database, Download, Fingerprint, KeyRound, Link, LockKeyhole, Monitor, Pause, Play, ScrollText, Search, ShieldCheck, SlidersHorizontal, UserRound, X } from 'lucide-react';
import { Table } from '../../shared/ui/workspace/WorkspaceShell';
import ReportTabs from '../reporting/ReportTabs';
import useModalFocus from '../../shared/hooks/useModalFocus';
import { downloadFile, workspaceApi } from '../../shared/api/workspaceApi';
import './audit-workspace.css';

const tabItems = [
  { id: 'all', label: 'All events', icon: ScrollText },
  { id: 'authentication', label: 'Authentication', icon: Fingerprint },
  { id: 'access', label: 'Access', icon: LockKeyhole },
  { id: 'sessions', label: 'Sessions', icon: Monitor },
  { id: 'credentials', label: 'Credentials', icon: KeyRound },
  { id: 'evidence', label: 'Playback & export', icon: Download },
  { id: 'administration', label: 'Admin changes', icon: SlidersHorizontal },
  { id: 'integrity', label: 'Integrity', icon: ShieldCheck },
];
const fieldLabels = { q: 'Search', actor: 'Actor', action: 'Action', target: 'Asset', protocol: 'Protocol', result: 'Result',
  risk: 'Risk', ip: 'Source IP', sessionId: 'Session ID', eventId: 'Event ID', user: 'User', team: 'Team', group: 'Asset group' };
const columns = { time: 'Time', actor: 'Actor', action: 'Action', target: 'Target', result: 'Result', ip: 'Source IP', risk: 'Risk', related: 'Related' };
const roleLabels = { admin: 'Admin', Lead: 'Team Lead', super_admin: 'Super Admin', user: 'User' };
const scopes = { user: 'users', team: 'teams', group: 'groups' };
const number = new Intl.NumberFormat();
const utc = input => new Date(input).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
const label = value => (value || '—').replaceAll('.', ' ').replaceAll('_', ' ');
function interval(hours, before = Date.now()) {
  return { from: new Date(before - hours * 3600000).toISOString(), to: new Date(before).toISOString() };
}
function defaultFilter() {
  const query = new URLSearchParams(window.location.search);
  const id = query.get('auditEvent');
  const at = Date.parse(query.get('at'));
  if (id && id.length <= 90 && Number.isFinite(at)) return { ...interval(1, at + 1000), eventId: id };
  return interval(24);
}
function scopeKey(token, role) {
  try {
    const encoded = token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/');
    const subject = JSON.parse(atob(encoded)).sub;
    return subject ? 'pam.audit.views.' + role + '.' + subject : null;
  } catch { return null; }
}
function savedViews(key) {
  try {
    const list = key && JSON.parse(localStorage.getItem(key));
    return Array.isArray(list) ? list.filter(view => typeof view?.name === 'string' && view.filters) : [];
  } catch { return []; }
}
function timeInput(value) { return value?.slice(0, 16) || ''; }
function absolute(value) { return value ? value + ':00.000Z' : ''; }

function Related({ row, role, onTimeline }) {
  if (!row.sessionId) return '—';
  if (row.relatedKind === 'commands') return <button type="button" className="rw-action" onClick={() => onTimeline(row)}><Link size={14} aria-hidden="true"/> Timeline</button>;
  return role === 'admin' && row.relatedKind === 'gateway' ?
    <a className="rw-action" href={'/connections/sessions?session=' + encodeURIComponent(row.sessionId)}><Link size={14} aria-hidden="true"/> Session</a> : '—';
}

function Integrity({ integrity, busy, verify }) {
  return <section className="audit-integrity" data-state={integrity?.status} aria-label="Session audit chain">
    <ShieldCheck size={22} aria-hidden="true"/>
    <div><strong>{({ verified: 'Session audit chain verified', failed: 'Tampering detected', empty: 'Session audit chain is empty',
      checkpoint_invalid: 'Checkpoint signature invalid' })[integrity?.status] || 'Session audit integrity'}</strong>
      <p>{integrity?.checkedAt ? utc(integrity.checkedAt) : 'Verify hash-linked session audit records'}</p>
    </div>
    <button className="rw-action" type="button" disabled={busy} onClick={verify}>{busy ? 'Verifying…' : 'Verify chain'}</button>
  </section>;
}

export default function AuditWorkspace({ token, role, revision, onTimeline }) {
  const api = '/api/v1/' + role + '/session-evidence';
  const viewKey = scopeKey(token, role);
  const [draft, setDraft] = useState(defaultFilter);
  const [applied, setApplied] = useState(draft);
  const [period, setPeriod] = useState(draft.eventId ? 'custom' : '24');
  const [tab, setTab] = useState('all');
  const [scope, setScope] = useState('');
  const [page, setPage] = useState(1);
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [options, setOptions] = useState({});
  const [detail, setDetail] = useState(null);
  const openedLink = useRef(false);
  const [selected, setSelected] = useState([]);
  const [showExport, setShowExport] = useState(false);
  const [format, setFormat] = useState('csv');
  const [reason, setReason] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [visible, setVisible] = useState(() => Object.keys(columns).filter(key => key !== 'ip'));
  const [density, setDensity] = useState('comfortable');
  const [integrity, setIntegrity] = useState(null);
  const [checkpoints, setCheckpoints] = useState([]);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState('');
  const [views, setViews] = useState(() => savedViews(viewKey));
  const [viewName, setViewName] = useState('');
  const tenant = role === 'admin';
  const canExport = role !== 'user';
  const close = () => { setDetail(null); setShowExport(false); };
  useModalFocus(Boolean(detail || showExport), close, exporting);
  const request = useMemo(() => ({ ...applied, ...(tab === 'all' || tab === 'integrity' ? {} : { category: tab }) }), [applied, tab]);
  const tabs = tabItems.filter(item => tenant || (canExport ? !['credentials', 'administration', 'integrity'].includes(item.id)
    : ['all', 'authentication', 'access', 'sessions'].includes(item.id)));
  const shownColumns = Object.keys(columns).filter(key => visible.includes(key));
  const total = result?.total ?? 0;
  const currentPage = result?.page ?? page;
  const pageSize = result?.pageSize ?? 10;
  const totalPages = result?.totalPages ?? Math.max(1, Math.ceil(total / pageSize));
  const pageStart = (currentPage - 1) * pageSize;
  const range = total ? number.format(pageStart + 1) + "-" + number.format(pageStart + (result?.rows?.length || 0)) : "0";
  const filterLabels = Object.entries(applied).filter(([key]) => key in fieldLabels);

  useEffect(() => {
    if (!canExport) return;
    let active = true;
    workspaceApi(api + '/reporting/options', token).then(data => { if (active) setOptions(data); }).catch(() => {});
    return () => { active = false; };
  }, [api, token, canExport]);
  useEffect(() => {
    if (!tenant) return;
    let active = true;
    workspaceApi(api + '/investigation/checkpoints', token).then(data => {
      if (!active) return;
      setCheckpoints(data.checkpoints);
      setIntegrity(data.checkpoints[0] || null);
    }).catch(failure => { if (active) setCheckError(failure.message); });
    return () => { active = false; };
  }, [api, token, tenant, revision]);
  useEffect(() => {
    if (tab === 'integrity') return;
    let active = true;
    let timer;
    setLoading(true);
    setError('');
    setResult(null);
    async function load() {
      const fields = live && period !== 'custom' ? { ...request, ...interval(Number(period)) } : request;
      try {
        const response = await workspaceApi(api + '/investigation/search', token, 'POST', { filters: fields, page });
        if (active) {
          setResult({ ...response, filters: fields });
          setError('');
          if (fields.eventId && !openedLink.current) {
            const event = response.rows.find(row => row.id === fields.eventId);
            if (event) { setDetail(event); openedLink.current = true; }
          }
        }
      } catch (failure) {
        if (active) setError(failure.message);
      } finally {
        if (active) {
          setLoading(false);
          if (live) timer = setTimeout(load, 15000);
        }
      }
    }
    void load();
    return () => { active = false; clearTimeout(timer); };
  }, [api, token, request, page, revision, live, period, tab]);

  function apply(next = draft) {
    const duration = Date.parse(next.to) - Date.parse(next.from);
    if (!(duration > 0 && duration <= 31 * 86400000)) {
      setError('Choose a UTC time range of up to 31 days.');
      return;
    }
    if (next.sessionId && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(next.sessionId)) {
      setError('Enter a valid session ID.');
      return;
    }
    const clean = Object.fromEntries(Object.entries(next).filter(([, value]) => value?.trim()).map(([key, value]) => [key, value.trim()]));
    setDraft(clean); setApplied(clean); setPage(1); setSelected([]);
  }
  function narrow(key, value) {
    setDetail(null);
    apply({ ...applied, [key]: value });
  }
  function switchTab(value) { setTab(value); setPage(1); setSelected([]); }
  async function verify() {
    setChecking(true); setCheckError('');
    try {
      const result = await workspaceApi(api + '/investigation/checkpoints', token, 'POST', {});
      setIntegrity(result);
      setCheckpoints(rows => [{ ...result, source: 'manual' }, ...rows].slice(0, 30));
    }
    catch (failure) { setCheckError(failure.message); }
    finally { setChecking(false); }
  }
  async function exportFile(event) {
    event.preventDefault();
    if (exporting || reason.trim().length < 10) return;
    setExporting(true); setExportError('');
    try {
      const output = await workspaceApi(api + '/investigation/export', token, 'POST', {
        format, reason, selected, filters: result?.filters || request,
      });
      downloadFile('pam-audit-' + output.id + '.' + output.format, new Blob([
        Uint8Array.from(atob(output.file), character => character.charCodeAt(0)),
      ], { type: output.format === 'pdf' ? 'application/pdf' : 'text/csv;charset=utf-8' }));
      setMessage('Export SHA-256: ' + output.sha256);
      setShowExport(false);
    } catch (failure) { setExportError(failure.message); }
    finally { setExporting(false); }
  }
  function saveView() {
    const name = viewName.trim();
    if (!name) return;
    const { q, eventId, ...saved } = applied;
    const next = [...views.filter(view => view.name !== name), { name, filters: saved, tab, period, scope }].slice(-12);
    setViews(next);
    try { if (viewKey) localStorage.setItem(viewKey, JSON.stringify(next)); } catch { /* The current view remains available. */ }
    setViewName('');
  }
  async function copyLink(row) {
    const link = new URL(role === 'user' ? '/user/sessions' : role === 'team-lead' ? '/dashboard' : '/audit', window.location.origin);
    link.searchParams.set('auditEvent', row.id);
    link.searchParams.set('at', row.occurredAt);
    try { await navigator.clipboard.writeText(link.toString()); setMessage('Audit link copied.'); }
    catch { setMessage(link.toString()); }
  }
  const clickFilter = (key, value) => value ? <button type="button" className="se-event-link" onClick={() => narrow(key, value)}>{value}</button> : '—';
  const rows = (result?.rows || []).map(row => {
    const cells = {
      time: <time dateTime={row.occurredAt}>{utc(row.occurredAt)}</time>,
      actor: <div className="audit-actor">
        <span className="audit-actor-icon"><UserRound size={15} aria-hidden="true"/></span>
        {row.actor ? clickFilter('actor', row.actor) : <span className="audit-missing">Unknown actor</span>}
        {row.actorRole && <span className="audit-cell-badge">{roleLabels[row.actorRole] || row.actorRole}</span>}
      </div>,
      action: <button type="button" className="se-event-link audit-action-label" title={label(row.action)} onClick={() => setDetail(row)}>{label(row.action)}</button>,
      target: <div className="audit-target">
        {clickFilter('target', row.target)}
        {row.protocol && <span className="audit-cell-badge"><Database size={12} aria-hidden="true"/>{protocolLabel(row.protocol)}</span>}
      </div>,
      result: row.outcome ? <span className="se-outcome" data-tone={row.result === 'failed' ? 'danger' : row.result === 'success' ? 'success' : 'neutral'}>{label(row.outcome)}</span> : '—',
      ip: row.ip || '—',
      risk: row.risk === 'flagged' ? <span className="se-outcome" data-tone="danger">Flagged</span> : row.risk === 'unknown' ? <span className="audit-missing">Unknown</span> : '—',
      related: <Related row={row} role={role} onTimeline={onTimeline}/>,
    };
    const cellsOrdered = shownColumns.map(key => cells[key]);
    if (canExport) cellsOrdered.unshift(<input type="checkbox" aria-label={'Select ' + row.id}
      checked={selected.includes(row.id)} disabled={selected.length >= 100 && !selected.includes(row.id)}
      onChange={event => setSelected(event.target.checked ? [...selected, row.id] : selected.filter(id => id !== row.id))}/>);
    return cellsOrdered;
  });

  return <div className="audit-workspace" data-density={density}>
    <form className="audit-header" onSubmit={event => { event.preventDefault(); apply(); }}>
      <label>Range<select className="rw-search" value={period} onChange={event => {
        const value = event.target.value;
        setPeriod(value);
        if (value !== 'custom') apply({ ...draft, ...interval(Number(value)) });
      }}><option value="24">Last 24 hours</option><option value="168">Last 7 days</option><option value="720">Last 30 days</option><option value="custom">Custom</option></select></label>
      {period === 'custom' && ['from', 'to'].map(key => <label key={key}>{key === 'from' ? 'From (UTC)' : 'To (UTC)'}
        <input className="rw-search" type="datetime-local" value={timeInput(draft[key])} onChange={event => setDraft({ ...draft, [key]: absolute(event.target.value) })}/></label>)}
      {canExport && <label>Scope<select className="rw-search" value={scope} onChange={event => {
        const key = event.target.value;
        const next = Object.fromEntries(Object.entries(draft).filter(([field]) => !(field in scopes)));
        if (key) next[key] = options[scopes[key]][0].id;
        setScope(key); apply(next);
      }}><option value="">{tenant ? 'Whole tenant' : 'Assigned users'}</option>
        {Object.keys(scopes).filter(key => options[scopes[key]]?.length).map(key => <option key={key} value={key}>{fieldLabels[key]}</option>)}
      </select></label>}
      {scope && <label>{fieldLabels[scope]}<select className="rw-search" value={draft[scope] || ''}
        onChange={event => apply({ ...draft, [scope]: event.target.value })}>
        {options[scopes[scope]]?.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
      </select></label>}
      <label className="audit-search">Search<input type="search" className="rw-search" maxLength={120} placeholder="Event, actor, asset or IP"
        value={draft.q || ''} onChange={event => setDraft({ ...draft, q: event.target.value })}/></label>
      <button className="rw-action rw-primary"><Search size={15} aria-hidden="true"/> Search</button>
      <button type="button" className="rw-action" aria-pressed={live} onClick={() => { setLive(!live); setPage(1); }}>
        {live ? <Pause size={15} aria-hidden="true"/> : <Play size={15} aria-hidden="true"/>}{live ? 'Pause live' : 'Go live'}
      </button>
      {canExport && <button type="button" className="rw-action" disabled={!total || tab === 'integrity'} onClick={() => {
        setReason(''); setExportError(''); setShowExport(true);
      }}><Download size={15} aria-hidden="true"/> Export{selected.length ? ' (' + selected.length + ')' : ''}</button>}
    </form>
    {tenant && <Integrity integrity={integrity} busy={checking} verify={verify}/>}
    {checkError && <p className="se-error" role="alert">{checkError}</p>}
    {message && <p role="status" className="audit-message">{message}</p>}
    <ReportTabs label="Audit views" views={tabs} value={tab} onChange={switchTab}>
      {tab === 'integrity' ? <section className="audit-integrity-detail">
        <h3>Session audit chain</h3>
        <p>Verification covers hash-linked session audit records. Imported authentication and administrative events have separate evidence sources.</p>
        {integrity?.sequence && <dl><dt>Sequence</dt><dd>{integrity.sequence}</dd><dt>Head SHA-256</dt><dd><code>{integrity.hash}</code></dd></dl>}
        <h3>Signed checkpoints</h3>
        <Table columns={['Checked (UTC)', 'Source', 'Status', 'Sequence', 'Signature']} rows={checkpoints.map(row => [
          row.checkedAt ? utc(row.checkedAt) : '—', row.source || '—', label(row.status), row.sequence || '—',
          row.signature ? <code className="audit-signature">{row.signature}</code> : '—',
        ])} empty="No checkpoints yet" stacked/>
      </section> : <>
        <div className="audit-summary">
          {[['Matching events', total, ScrollText], ['Failed logins', result?.summary?.failedLogins, Fingerprint], ['Flagged events', result?.summary?.flagged, ShieldCheck],
            ['Policy changes', result?.summary?.policyChanges, SlidersHorizontal]].map(([name, count, Icon]) =>
            <div key={name}><span><Icon size={14} aria-hidden="true"/>{name}</span><strong>{count == null || !result ? '—' : number.format(count)}</strong></div>)}
        </div>
        <div className="audit-controls">
          <details><summary><SlidersHorizontal size={14} aria-hidden="true"/> Filters</summary>
            <form className="audit-filter-grid" onSubmit={event => { event.preventDefault(); apply(); }}>
              {['actor', 'action', 'target', 'ip', 'sessionId'].map(key => <label key={key}>{fieldLabels[key]}
                <input className="rw-search" type="search" maxLength={key === 'ip' ? 64 : key === 'action' ? 100 : 120}
                  value={draft[key] || ''} onChange={event => setDraft({ ...draft, [key]: event.target.value })}/></label>)}
              <label>Protocol<select className="rw-search" value={protocolLabel(draft.protocol) || ''} onChange={event => setDraft({ ...draft, protocol: event.target.value })}>
                <option value="">All protocols</option>
                {protocolCategories.map(category => <option key={category}>{category}</option>)}
              </select></label>
              <label>Result<select className="rw-search" value={draft.result || ''} onChange={event => setDraft({ ...draft, result: event.target.value })}>
                <option value="">All</option><option value="success">Success</option><option value="failed">Failed</option><option value="other">Other</option>
              </select></label>
              <label>Risk<select className="rw-search" value={draft.risk || ''} onChange={event => setDraft({ ...draft, risk: event.target.value })}>
                <option value="">All</option><option value="flagged">Flagged</option><option value="unknown">Unknown</option>
              </select></label>
              <button className="rw-action rw-primary">Apply filters</button>
            </form>
          </details>
          <details><summary>Columns</summary><div className="audit-column-list">
            {Object.entries(columns).map(([key, name]) => <label key={key}><input type="checkbox" checked={visible.includes(key)}
              disabled={key === 'action'} onChange={() => setVisible(visible.includes(key) ? visible.filter(id => id !== key) : [...visible, key])}/>{name}</label>)}
          </div></details>
          <details><summary>Saved views</summary><div className="audit-saved">
            <form onSubmit={event => { event.preventDefault(); saveView(); }}><input className="rw-search" aria-label="View name" maxLength={36}
              placeholder="Name this view" value={viewName} onChange={event => setViewName(event.target.value)}/><button className="rw-action" disabled={!viewName.trim()}>Save</button></form>
            {views.map(view => <button type="button" className="rw-action" key={view.name} onClick={() => {
              setScope(view.scope || ''); setPeriod(view.period); switchTab(tabs.some(item => item.id === view.tab) ? view.tab : 'all');
              apply({ ...view.filters, ...(view.period === 'custom' ? {} : interval(Number(view.period))) });
            }}>{view.name}</button>)}
          </div></details>
          <select className="rw-search" aria-label="Table density" value={density} onChange={event => setDensity(event.target.value)}>
            <option value="comfortable">Comfortable</option><option value="compact">Compact</option>
          </select>
        </div>
        {!!filterLabels.length && <div className="audit-chips" aria-label="Applied filters">
          {filterLabels.map(([key, value]) => <button key={key} type="button" className="rw-action"
            onClick={() => { if (key === scope) setScope(''); const next = { ...applied }; delete next[key]; apply(next); }}>
            {fieldLabels[key]} · {options[scopes[key]]?.find(item => item.id === value)?.name || value}<X size={13} aria-hidden="true"/>
          </button>)}
        </div>}
        {error && <p className="se-error" role="alert">{error}</p>}
        {loading && <div className="audit-loading" role="status"><span aria-hidden="true"/><span aria-hidden="true"/><span aria-hidden="true"/><p>Loading audit events</p></div>}
        {result && <div className="audit-results">
          <div className="audit-results-heading"><strong>{tabs.find(item => item.id === tab)?.label}</strong>
            <span>{number.format(total)} {total === 1 ? "event" : "events"}{selected.length ? " / " + selected.length + " selected" : ""}</span></div>
          <Table columns={[...(canExport ? ['Select'] : []), ...shownColumns.map(key => columns[key])]} rows={rows} empty="No matching events"/>
          <nav className="audit-pagination" aria-label="Audit event pagination">
            <span role="status">{range} of {number.format(total)} events</span>
            <button type="button" className="rw-action" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
              <ChevronLeft size={14} aria-hidden="true"/> Previous
            </button>
            <span className="audit-page-number">Page {currentPage} of {totalPages}</span>
            <button type="button" className="rw-action" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>
              Next <ChevronRight size={14} aria-hidden="true"/>
            </button>
          </nav>
        </div>}
      </>}
    </ReportTabs>
    {(detail || showExport) && <div className="se-drawer-backdrop" onClick={event => { if (event.currentTarget === event.target && !exporting) close(); }}>
      <section className="se-drawer audit-drawer" role="dialog" aria-modal="true" aria-labelledby="audit-workspace-detail">
        <header className="se-toolbar"><h2 id="audit-workspace-detail">{detail ? label(detail.action) : 'Export audit evidence'}</h2>
          <button className="rw-action" type="button" disabled={exporting} onClick={close}><X size={16} aria-hidden="true"/> Close</button></header>
        {detail ? <>
          <dl>{Object.entries({ 'Time (UTC)': utc(detail.occurredAt), 'Local time': new Date(detail.occurredAt).toLocaleString(), Actor: detail.actor, Role: roleLabels[detail.actorRole] || detail.actorRole,
            Target: detail.target, Protocol: protocolLabel(detail.protocol), Result: detail.outcome, Risk: detail.risk, 'Source IP': detail.ip,
            Browser: detail.device, 'Session ID': detail.sessionId, 'Event ID': detail.id, Sequence: detail.sequence, 'Chain SHA-256': detail.hash,
            Integrity: detail.sequence && integrity?.status === 'verified' && BigInt(detail.sequence) <= BigInt(integrity.sequence) ? 'Verified within checked sequence' : undefined,
            ...detail.details }).filter(([, value]) => value != null && value !== '').map(([key, value]) =>
            <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
          <div className="se-toolbar">
            <button type="button" className="rw-action" onClick={() => copyLink(detail)}><Link size={15} aria-hidden="true"/> Copy link</button>
            {detail.sessionId && <button type="button" className="rw-action" onClick={() => narrow('sessionId', detail.sessionId)}>Filter session</button>}
            <Related row={detail} role={role} onTimeline={onTimeline}/>
          </div>
          {message && <p className="se-message" role="status">{message}</p>}
        </> : <form className="report-form" onSubmit={exportFile}>
          <p>{selected.length ? selected.length + ' selected events' : 'All events matching your filters'}</p>
          <label>Format<select className="rw-search" value={format} onChange={event => setFormat(event.target.value)} disabled={exporting}>
            <option value="csv">CSV</option><option value="pdf">PDF</option>
          </select></label>
          <label>Reason<textarea className="rw-search" value={reason} onChange={event => setReason(event.target.value)}
            required minLength={10} maxLength={500} disabled={exporting} placeholder="At least 10 characters"/></label>
          {exportError && <p className="se-error" role="alert">{exportError}</p>}
          <button className="rw-action rw-primary" disabled={exporting || reason.trim().length < 10}><Download size={15} aria-hidden="true"/>
            {exporting ? 'Exporting…' : 'Export'}
          </button>
        </form>}
      </section>
    </div>}
  </div>;
}
