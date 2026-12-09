import { protocolLabel } from '../../shared/lib/protocolLabels';
import { useEffect, useRef, useState } from 'react';
import { Activity, BarChart3, ChevronLeft, ChevronRight, Clock3, Download, FileText, Plus, RefreshCw, ShieldAlert, Terminal, UserRound, Users, X } from 'lucide-react';
import { Table } from '../../shared/ui/workspace/WorkspaceShell';
import useModalFocus from '../../shared/hooks/useModalFocus';
import { downloadFile, workspaceApi } from '../../shared/api/workspaceApi';
import ReportTabs from './ReportTabs';
import './report-workspace.css';

const reports = {
  activity: ['Activity', 'Session and command evidence', Activity, 'Sessions'],
  sessions: ['Session activity', 'Who connected, when, and for how long', Clock3, 'Sessions'],
  failed: ['Terminated and failed', 'Interrupted sessions and end reasons', ShieldAlert, 'Sessions'],
  commands: ['Command audit', 'Operations and outcomes with command values withheld', Terminal, 'Commands'],
  violations: ['Policy violations', 'Denied command attempts', ShieldAlert, 'Risk'],
  'high-risk': ['High-risk sessions', 'Sessions with denied or unknown command outcomes', ShieldAlert, 'Risk'],
  approvals: ['Access requests and approvals', 'Requester, decision and time to approve', Users, 'Access'],
  reviews: ['Pending reviews', 'Smart Group reviews due in the period', Clock3, 'Access'],
  monitoring: ['Live monitoring log', 'Viewing and session control events', Activity, 'Monitoring'],
  playback: ['Playback and download log', 'Evidence access and source IP', FileText, 'Monitoring'],
  'admin-actions': ['Privileged admin actions', 'Administrator activity in this tenant', ShieldAlert, 'Administration'],
};
const dateOnlyReports = ['monitoring', 'playback', 'admin-actions', 'reviews'];
const categories = ['Sessions', 'Commands', 'Access', 'Monitoring', 'Risk', 'Administration'];
const availableFor = (role, type) => role === 'user' ? type === 'activity' : role === 'admin' || !dateOnlyReports.includes(type);
const filterFor = (type, filters) => Object.fromEntries(Object.entries(filters).filter(([key]) =>
  !dateOnlyReports.includes(type) ? type !== 'approvals' || !['protocol', 'status', 'risk'].includes(key) : ['from', 'to'].includes(key)));
const formatLabels = { csv: 'CSV', xlsx: 'Excel', pdf: 'PDF' };
const tabs = [{ id: 'catalog', label: 'Catalog', icon: BarChart3 }, { id: 'history', label: 'My reports', icon: FileText }];
const mime = { csv: 'text/csv;charset=utf-8', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf' };
const scopes = { team: ['Team', 'teams'], user: ['User', 'users'], group: ['Asset group', 'groups'], asset: ['Asset', 'assets'] };
const time = value => new Date(value).toLocaleString();
const number = new Intl.NumberFormat();
const historyPageSize = 10;
const previewLabels = { sessions: 'Sessions', commands: 'Commands', approvals: 'Approvals', audit: 'Audit events', reviews: 'Reviews' };
const validRange = ({ from, to }) => {
  const days = (Date.parse(to) - Date.parse(from)) / 86400000;
  return days >= 0 && days < 90;
};
function dates(days) {
  const now = Date.now();
  const utc = value => new Date(value).toISOString().slice(0, 10);
  return { from: utc(now - (days - 1) * 86400000), to: utc(now) };
}

function ReportPager({ label, page, pageSize, count, totalPages, onPage, busy = false }) {
  const start = count ? (page - 1) * pageSize + 1 : 0;
  const end = Math.min(page * pageSize, count);
  return <nav className="report-pagination" aria-label={label + ' pagination'}>
    <span role="status">{number.format(start)}–{number.format(end)} of {number.format(count)}</span>
    <div>
      <button type="button" className="rw-action" disabled={busy || page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft size={14} aria-hidden="true"/> Previous
      </button>
      <span>Page {page} of {totalPages}</span>
      <button type="button" className="rw-action" disabled={busy || page >= totalPages} onClick={() => onPage(page + 1)}>
        Next <ChevronRight size={14} aria-hidden="true"/>
      </button>
    </div>
  </nav>;
}

function ReportPerson({ name }) {
  return <span className="report-person"><span className="report-person-icon"><UserRound size={15} aria-hidden="true"/></span><span title={name || undefined}>{name || '—'}</span></span>;
}

function previewCell(key, value) {
  if (key === 'actor' || key === 'approver') return <ReportPerson name={value}/>;
  const text = String(value ?? '');
  if (key === 'action') return <span className="report-event-label" title={text}>{text.replace(/[._]+/g, ' ') || '—'}</span>;
  return <span className="report-cell" title={text || undefined}>{text || '—'}</span>;
}

function Bars({ title, rows }) {
  const max = Math.max(1, ...rows.map(row => row.count));
  return <section className="report-chart"><h3>{title}</h3>
    {rows.length ? <dl>{rows.map(({ label, count }, index) => <div key={label + index}>
      <dt>{label}</dt><dd>{number.format(count)}</dd>
      <span className="report-bar" aria-hidden="true"><span style={{ width: (count * 100 / max) + '%' }}/></span>
    </div>)}</dl> : <p>No activity</p>}
  </section>;
}

function TimeChart({ rows, range }) {
  const max = Math.max(1, ...rows.map(row => row.count));
  const counts = new Map(rows.map(row => [row.label, row.count]));
  const days = rows.length ? Array.from({ length: (Date.parse(range.to) - Date.parse(range.from)) / 86400000 + 1 }, (_, index) => {
    const label = new Date(Date.parse(range.from) + index * 86400000).toISOString().slice(0, 10);
    return { label, count: counts.get(label) || 0 };
  }) : [];
  return <section className="report-chart"><h3>Sessions over time</h3>
    {days.length ? <div className="report-time-chart">
      <div aria-label="Session counts by date" className="report-time-bars">
        {days.map(({ label, count }) => <span key={label} title={label + ' · ' + count} aria-label={label + ' · ' + count}
          style={{ height: count ? 100 * count / max + '%' : '2px' }} data-empty={!count}/>)}
      </div>
      <div><span>{range.from}</span><span>{range.to}</span></div>
    </div> : <p>No activity</p>}
  </section>;
}

function Heatmap({ hours }) {
  const values = new Map(hours.map(({ label, count }) => [Number(label), count]));
  const max = Math.max(1, ...values.values());
  return <section className="report-chart"><h3>Activity by hour <small>UTC</small></h3>
    <div className="report-heatmap">{Array.from({ length: 24 }, (_, hour) => {
      const count = values.get(hour) || 0;
      const label = String(hour).padStart(2, '0') + ':00 · ' + count;
      return <span key={hour} title={label} aria-label={label} style={{ '--activity': count ? 20 + count * 80 / max + '%' : '0%' }}>
        {String(hour).padStart(2, '0')}
      </span>;
    })}</div>
  </section>;
}
function ReportDrawer({ request, setRequest, preview, busy, queue, onClose, role, options, error }) {
  useModalFocus(true, onClose, Boolean(busy));
  const [format, setFormat] = useState('csv');
  const [reason, setReason] = useState('');
  const [integrity, setIntegrity] = useState(false);
  const datesValid = validRange(request.filters);
  const change = (key, value) => {
    const filters = { ...request.filters };
    if (value) filters[key] = value;
    else delete filters[key];
    setRequest({ ...request, filters });
  };
  function toggle(sectionKey, id, all) {
    const current = request.columns[sectionKey] || all;
    if (current.includes(id) && current.length === 1) return;
    const next = current.includes(id) ? current.filter(key => key !== id) : [...current, id];
    setRequest({ ...request, columns: { ...request.columns, [sectionKey]: next } }, { preserveColumns: true });
  }
  return <div className="se-drawer-backdrop" onClick={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="se-drawer report-drawer" role="dialog" aria-modal="true" aria-labelledby="report-builder-title">
      <header className="se-toolbar"><h2 id="report-builder-title">Report builder</h2><button type="button" className="rw-action" onClick={onClose} disabled={Boolean(busy)}><X size={15} aria-hidden="true"/> Close</button></header>
      <form className="report-form" aria-busy={Boolean(busy)} onSubmit={event => {
        event.preventDefault();
        if (datesValid && !busy && reason.trim().length >= 10) queue(format, reason, integrity);
      }}>
        <fieldset className="report-form-fields" disabled={Boolean(busy)}>
        <label>Report<select className="rw-search" value={request.type} onChange={event => setRequest({
          type: event.target.value, filters: filterFor(event.target.value, request.filters), columns: {},
        })}>
          {Object.entries(reports).filter(([key]) => availableFor(role, key)).map(([key, [name]]) => <option value={key} key={key}>{name}</option>)}
        </select></label>
        <div className="report-form-grid">
          <label>From (UTC)<input className="rw-search" type="date" required value={request.filters.from || ''} onChange={event => change('from', event.target.value)}/></label>
          <label>To (UTC)<input className="rw-search" type="date" required value={request.filters.to || ''} onChange={event => change('to', event.target.value)}/></label>
          {!dateOnlyReports.includes(request.type) && Object.entries(scopes).map(([key, [label, list]]) => options[list]?.length > 0 &&
            <label key={key}>{label}<select className="rw-search" value={request.filters[key] || ''} onChange={event => change(key, event.target.value)}>
              <option value="">All</option>{options[list].map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>)}
          {!dateOnlyReports.includes(request.type) && request.type !== 'approvals' && <>
          <label>Protocol<select className="rw-search" value={request.filters.protocol || ''} onChange={event => change('protocol', event.target.value)}>
            <option value="">All protocols</option>{['ssh', 'rdp', 'database', 'web'].map(value => <option key={value} value={value}>{protocolLabel(value)}</option>)}
          </select></label>
          <label>Status<select className="rw-search" value={request.filters.status || ''} onChange={event => change('status', event.target.value)}>
            <option value="">All</option>{['active', 'ended', 'failed', 'expired', 'terminated'].map(value => <option key={value}>{value}</option>)}
          </select></label>
          <label>Risk<select className="rw-search" value={request.filters.risk || ''} onChange={event => change('risk', event.target.value)}>
            <option value="">All</option><option value="flagged">Flagged</option><option value="clear">Clear</option>
          </select></label></>}
          <label>Format<select className="rw-search" value={format} onChange={event => setFormat(event.target.value)}>
            {Object.entries(formatLabels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
          </select></label>
        </div>
        {role === 'admin' && <label className="report-checkbox"><input type="checkbox" checked={integrity}
          onChange={event => setIntegrity(event.target.checked)}/> Include audit integrity statement</label>}
        {!datesValid && <p role="alert" className="se-error">Choose a valid UTC date range of up to 90 days.</p>}
        <button type="button" className="rw-action report-preview-button" disabled={!datesValid || Boolean(busy)} onClick={() => preview.load(request)}>
          {busy === 'preview' ? 'Loading preview…' : 'Preview'}
        </button>
        {preview.sections?.map(({ key, columns, allColumns, count, rows, page, pageSize, totalPages }) => <section className="report-preview report-results" key={key}>
          <h3>{previewLabels[key]} <small>{number.format(count)} rows</small></h3>
          <fieldset className="report-columns"><legend>Columns</legend>
            {allColumns.map(([id, label]) => {
              const checked = columns.some(([selected]) => selected === id);
              return <label key={id}><input type="checkbox" checked={checked} disabled={checked && columns.length === 1}
                onChange={() => toggle(key, id, allColumns.map(([item]) => item))}/>{label}</label>;
            })}
          </fieldset>
          <Table columns={columns.map(([, label]) => label)} rows={rows.map(row => row.map((value, index) => previewCell(columns[index][0], value)))} empty="No matching rows"/>
          <ReportPager label={previewLabels[key]} {...{ page, pageSize, count, totalPages }} busy={Boolean(busy)}
            onPage={next => preview.load(request, { ...Object.fromEntries(preview.sections.map(section => [section.key, section.page])), [key]: next })}/>
        </section>)}
        <label>Reason<textarea className="rw-search" placeholder="At least 10 characters" required minLength={10} maxLength={500}
          value={reason} onChange={event => setReason(event.target.value)}/></label>
        </fieldset>
        {error && <p role="alert" className="se-error">{error}</p>}
        <button className="rw-action rw-primary" disabled={Boolean(busy) || !datesValid || reason.trim().length < 10}>
          <FileText size={15} aria-hidden="true"/> {busy === 'queue' ? 'Queueing…' : 'Run now'}
        </button>
      </form>
    </section>
  </div>;
}

export default function ReportWorkspace({ token, role, revision }) {
  const root = '/api/v1/' + role + '/session-evidence/reporting';
  const [period, setPeriod] = useState('30');
  const [range, setRange] = useState(() => dates(30));
  const [scope, setScope] = useState('');
  const [target, setTarget] = useState('');
  const [tab, setTab] = useState('catalog');
  const [options, setOptions] = useState({});
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState(null);
  const [notification, setNotification] = useState('');
  const [summaryError, setSummaryError] = useState('');
  const [optionsError, setOptionsError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [request, changeRequest] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState('');
  const [drawerError, setDrawerError] = useState('');
  const [download, setDownload] = useState(null);
  const [downloadReason, setDownloadReason] = useState('');
  const [historyRevision, setHistoryRevision] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const historyPages = Math.max(1, Math.ceil((history?.length ?? 0) / historyPageSize));
  const currentHistoryPage = Math.min(historyPage, historyPages);
  const pendingJob = useRef(null);
  const filters = { ...range, ...(scope && target ? { [scope]: target } : {}) };
  const filterKey = JSON.stringify(filters);
  const datesValid = validRange(range);
  const own = role === 'user';
  const closeBuilder = () => { changeRequest(null); setPreview(null); setDrawerError(''); };
  useModalFocus(Boolean(download), () => setDownload(null), busy);

  useEffect(() => {
    let current = true;
    setOptionsError('');
    workspaceApi(root + '/options', token).then(result => { if (current) setOptions(result); })
      .catch(failure => { if (current) setOptionsError(failure.message); });
    return () => { current = false; };
  }, [root, token, revision]);
  useEffect(() => {
    let current = true;
    setSummary(null);
    setSummaryError('');
    if (!datesValid) return;
    workspaceApi(root + '/preview', token, 'POST', { type: 'activity', filters: JSON.parse(filterKey) })
      .then(result => { if (current) setSummary(result.summary); })
      .catch(failure => { if (current) setSummaryError(failure.message); });
    return () => { current = false; };
  }, [root, token, filterKey, revision, datesValid]);
  useEffect(() => {
    if (tab !== 'history') return;
    let current = true;
    let timer;
    setHistoryError('');
    async function load() {
      try {
        const result = await workspaceApi(root + '/jobs', token);
        if (current) {
          setHistory(result.reports);
          const tracked = result.reports.find(job => job.id === pendingJob.current);
          if (tracked && ['done', 'failed'].includes(tracked.status)) {
            setNotification(tracked.status === 'done' ? 'Report ready to download.' : 'Report generation failed.');
            pendingJob.current = null;
          }
          if (result.reports.some(job => ['queued', 'running'].includes(job.status))) timer = setTimeout(load, 3000);
        }
      } catch (failure) { if (current) setHistoryError(failure.message); }
    }
    void load();
    return () => { current = false; clearTimeout(timer); };
  }, [root, token, tab, historyRevision, revision]);

  function open(type) {
    const selected = own ? 'activity' : type;
    changeRequest({ type: selected, filters: filterFor(selected, filters), columns: {} });
    setPreview(null);
    setDrawerError('');
  }
  function setRequest(next, { preserveColumns = false } = {}) {
    changeRequest(next);
    if (preserveColumns) {
      setPreview(old => old && { ...old, sections: old.sections.map(section => {
        const selection = next.columns[section.key] || section.allColumns.map(([id]) => id);
        const indices = section.allColumns.map(([id], index) => selection.includes(id) ? index : -1).filter(index => index >= 0);
        return { ...section, columns: indices.map(index => section.allColumns[index]),
          rows: section.allRows.map(row => indices.map(index => row[index])) };
      }) });
    } else setPreview(null);
  }

  async function loadPreview(current, pages = {}) {
    if (busy || !validRange(current.filters)) return;
    setBusy('preview');
    setDrawerError('');
    try {
      const result = await workspaceApi(root + '/preview', token, 'POST', { ...current, columns: {}, pages });
      const sections = result.sections.map(section => ({ ...section, allColumns: section.columns, allRows: section.rows }));
      setPreview({ sections });
      setRequest(current, { preserveColumns: true });
    } catch (failure) { setDrawerError(failure.message); }
    finally { setBusy(''); }
  }
  async function queue(format, reason, includeIntegrity) {
    if (busy) return;
    setBusy('queue');
    setDrawerError('');
    try {
      const { id } = await workspaceApi(root + '/jobs', token, 'POST', { ...request, format, reason, includeIntegrity });
      pendingJob.current = id;
      closeBuilder();
      setNotification('Report queued.');
      setTab('history');
      setHistoryRevision(value => value + 1);
    } catch (failure) { setDrawerError(failure.message); }
    finally { setBusy(''); }
  }
  async function retrieve(event) {
    event.preventDefault();
    if (busy || downloadReason.trim().length < 10) return;
    setBusy('download');
    setDrawerError('');
    try {
      const { file, format } = await workspaceApi(root + '/jobs/' + download.id + '/download', token, 'POST', { reason: downloadReason });
      downloadFile('pam-report-' + download.id + '.' + format, new Blob([
        Uint8Array.from(atob(file), character => character.charCodeAt(0)),
      ], { type: mime[format] }));
      setDownload(null);
      setNotification('Download started.');
    } catch (failure) { setDrawerError(failure.message); }
    finally { setBusy(''); }
  }

  return <div className="report-workspace">
    <div className="report-header">
      <label>Period<select className="rw-search" value={period} onChange={event => {
        setPeriod(event.target.value); if (event.target.value !== 'custom') setRange(dates(Number(event.target.value)));
      }}><option value="1">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="custom">Custom</option></select></label>
      {period === 'custom' && ['from', 'to'].map(key => <label key={key}>{key === 'from' ? 'From (UTC)' : 'To (UTC)'}
        <input className="rw-search" type="date" value={range[key]} onChange={event => setRange({ ...range, [key]: event.target.value })}/></label>)}
      {!own && <label>Scope<select className="rw-search" value={scope} onChange={event => {
        const next = event.target.value;
        setScope(next);
        setTarget(next ? options[scopes[next][1]]?.[0]?.id || '' : '');
      }}>
        <option value="">{role === 'admin' ? 'Whole tenant' : 'Assigned users'}</option>
        {Object.entries(scopes).filter(([, [, list]]) => options[list]?.length).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
      </select></label>}
      {scope && <label>{scopes[scope][0]}<select className="rw-search" value={target} onChange={event => setTarget(event.target.value)}>
        {options[scopes[scope][1]]?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>}
      <button className="rw-action rw-primary report-new" type="button" disabled={!datesValid} onClick={() => open('activity')}><Plus size={16} aria-hidden="true"/> New report</button>
    </div>
    {!datesValid && <p role="alert" className="se-error report-message">Choose a valid UTC date range of up to 90 days.</p>}
    {optionsError && <p role="alert" className="se-error report-message">Scope filters unavailable. {optionsError}</p>}
    <ReportTabs label="Report views" views={tabs} value={tab} onChange={setTab}>
    {tab === 'catalog' ? <>
    {summaryError && <p role="alert" className="se-error report-message">{summaryError}</p>}
    {!summary && !summaryError && datesValid && <p className="report-message" role="status">Loading report overview…</p>}
    {summary && datesValid && <>
      <div className="report-stats">
        {[['sessions', 'Sessions', Clock3, 'sessions'], ['users', 'Users with sessions', Users, 'sessions'],
          ['highRisk', 'High-risk sessions', ShieldAlert, 'high-risk'], ['violations', 'Policy violations', Activity, 'violations'],
          ['pending', 'Pending reviews', FileText, 'reviews']].filter(([key]) => summary.totals[key] !== undefined).map(([key, label, Icon, type]) =>
          <button type="button" key={key} onClick={() => open(type)}><Icon size={18} aria-hidden="true"/><span>{label}</span>
            <strong>{number.format(summary.totals[key])}</strong></button>)}
      </div>
      <div className="report-charts">
        <TimeChart rows={summary.trend} range={range}/>
        <Bars title="Protocols" rows={summary.protocols}/>
        <Bars title="Top users" rows={summary.people}/>
        <Bars title="Top assets" rows={summary.assets}/>
        <Bars title="Command outcomes" rows={summary.outcomes}/>
        <Heatmap hours={summary.hours}/>
      </div>
    </>}
    <div className="report-catalog">
      {categories.filter(group => Object.entries(reports).some(([key, entry]) => entry[3] === group && availableFor(role, key))).map(group => <section key={group}>
        <h3>{own ? 'Own activity' : group}</h3>
        <div className="report-cards">{Object.entries(reports).filter(([key, entry]) => entry[3] === group && availableFor(role, key))
          .map(([key, [title, description, Icon]]) => <article key={key}>
            <Icon size={19} aria-hidden="true"/><div><h4>{title}</h4><p>{description}</p></div>
            <button type="button" className="rw-action" disabled={!datesValid} onClick={() => open(key)}>Run<span className="sr-only"> {title}</span></button>
          </article>)}</div>
      </section>)}
    </div></> : <section className="report-history">
      <header className="report-history-head">
        <h3>Generated reports</h3>
        <button type="button" className="rw-action" onClick={() => setHistoryRevision(value => value + 1)}>
          <RefreshCw size={14} aria-hidden="true"/> Refresh
        </button>
      </header>
      {notification && <p role="status" className="report-feedback">{notification}</p>}
      {historyError && <p role="alert" className="se-error report-message">{historyError}</p>}
      {!history && !historyError && <p role="status">Loading reports…</p>}
      {history && <div className="report-results">
      <Table columns={['Report', 'Status', 'Format', 'Size', 'Run by', 'Expires', 'File']} rows={history.slice((currentHistoryPage - 1) * historyPageSize, currentHistoryPage * historyPageSize).map(job => [
        <span className="report-history-title"><FileText size={15} aria-hidden="true"/>{reports[job.type]?.[0] || job.type}</span>,
        <div className="report-history-status"><span className="report-job-status" data-status={job.status}>{job.status === 'done' ? 'Ready' : job.status}{job.status === 'running' && ' · ' + job.progress + '%'}</span>
          {job.message && <span className="report-job-message">{job.message}</span>}</div>,
        formatLabels[job.format], job.size ? number.format(Math.ceil(job.size / 1024)) + ' KB' : '—',
        <ReportPerson name={job.by}/>, time(job.expiresAt), job.status === 'done' ? <div className="report-file-actions">
          <button type="button" className="rw-action" onClick={() => { setDownload(job); setDownloadReason(''); setDrawerError(''); }}>
            <Download size={15}/> Download
          </button>
          <details><summary>SHA-256</summary><code>{job.sha256}</code></details>
        </div> : '—',
      ])} empty="No reports generated"/>
      <ReportPager label="Generated reports" page={currentHistoryPage} pageSize={historyPageSize} count={history.length} totalPages={historyPages} onPage={setHistoryPage}/>
      </div>}
    </section>}
    </ReportTabs>
    {request && <ReportDrawer request={request} setRequest={setRequest} busy={busy} queue={queue}
      preview={{ ...preview, load: loadPreview }} onClose={closeBuilder} role={role} options={options} error={drawerError}/>}
    {download && <div className="se-drawer-backdrop" onClick={event => { if (!busy && event.target === event.currentTarget) setDownload(null); }}>
      <section className="se-drawer report-drawer" role="dialog" aria-modal="true" aria-labelledby="report-download-title">
      <header className="se-toolbar"><h2 id="report-download-title">Download report</h2>
        <button type="button" className="rw-action" disabled={Boolean(busy)} onClick={() => setDownload(null)}><X size={15} aria-hidden="true"/> Close</button></header>
      <form className="report-form" onSubmit={retrieve} aria-busy={Boolean(busy)}>
        <label>Reason<textarea className="rw-search" value={downloadReason} minLength={10} maxLength={500} required disabled={Boolean(busy)}
          onChange={event => setDownloadReason(event.target.value)}/></label>
        {drawerError && <p className="se-error" role="alert">{drawerError}</p>}
        <button className="rw-action rw-primary" disabled={Boolean(busy) || downloadReason.trim().length < 10}>
          <Download size={15} aria-hidden="true"/> {busy === 'download' ? 'Downloading…' : 'Download'}
        </button>
      </form>
    </section></div>}
  </div>;
}
