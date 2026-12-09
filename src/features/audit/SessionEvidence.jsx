import { protocolLabel } from '../../shared/lib/protocolLabels';
import { formatSessionLocation } from "../session-access/browserLocation";
import { useEffect, useState } from 'react';
import { ArrowRight, BarChart3, Check, Copy, Database, Monitor, RefreshCw, ScrollText, Search } from 'lucide-react';
import { Panel, Table } from '../../shared/ui/workspace/WorkspaceShell';
import { active, date, workspaceApi } from '../../shared/api/workspaceApi';
import useModalFocus from '../../shared/hooks/useModalFocus';
import ReportWorkspace from '../reporting/ReportWorkspace';
import AuditWorkspace from './AuditWorkspace';
import LiveSessionVideoDialog from '../sessions/LiveSessionVideoDialog';
import ConnectionRecordingDialog from '../sessions/ConnectionRecordingDialog';
import { recordingStatusLabel } from '../sessions/recordingStatus.mjs';
import './session-evidence.css';

const modes = { sessions: 'Sessions', commands: 'Command timeline', audit: 'Audit log', report: 'Reports', platform: 'Session usage' };
const viewTabs = { sessions: ['Sessions', Monitor], audit: ['Audit', ScrollText], report: ['Reports', BarChart3] };
const number = new Intl.NumberFormat();
const eventLabels = {
  'session.started': 'Session started', 'session.ended': 'Session ended', 'session.terminated': 'Session terminated',
  'session.paused': 'Session paused', 'session.resumed': 'Session resumed',
  'session.live_view': 'Live session viewed',
  'report.requested': 'Report requested', 'report.generated': 'Report generated', 'report.download': 'Report downloaded',
  'recording.playback': 'Recording playback authorized', 'recording.export': 'Recording download authorized',
};

function outcomeTone(value) {
  const outcome = value.toLowerCase();
  if (['authorized', 'succeeded', 'success', 'allowed'].includes(outcome)) return 'success';
  if (['blocked', 'denied', 'failed', 'error'].includes(outcome)) return 'danger';
  return 'neutral';
}

function TechnicalValue({ value, copy = false }) {
  const [feedback, setFeedback] = useState('');
  const label = value.length > 22 ? value.slice(0, 10) + '…' + value.slice(-8) : value;
  return <span className="se-technical">
    <code title={value} aria-label={value}>{label}</code>
    {copy && <button type="button" className="se-icon-button" aria-label="Copy full value" onClick={async () => {
      try {
        await navigator.clipboard.writeText(value);
        setFeedback('Copied');
      } catch {
        setFeedback('Copy unavailable');
      }
    }}>{feedback === 'Copied' ? <Check size={15}/> : <Copy size={15}/>}</button>}
    {copy && <small role="status">{feedback}</small>}
  </span>;
}

function sessionDuration(row) {
  const end = row.endedAt ? new Date(row.endedAt).getTime()
    : Math.min(Date.now(), new Date(row.expiresAt).getTime(), new Date(row.deadline).getTime());
  const seconds = Math.max(0, Math.floor((end - new Date(row.createdAt).getTime()) / 1000));
  if (!Number.isFinite(seconds)) return '—';
  if (seconds < 60) return seconds + ' sec';
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? minutes + ' min' : Math.floor(minutes / 60) + ' hr ' + minutes % 60 + ' min';
}

function recordingStatus(row) {
  if (row.recordingArchive) return recordingStatusLabel(row.recordingArchive);
  return (row.commandSummary?.audited ?? row.commandCount) > 0 ? 'Command audit only' : 'No screen capture';
}

function hasRiskSignal(row) {
  return row.commandSummary?.denied > 0 || row.commandSummary?.unknown > 0;
}

function display(row, mode) {
  switch (mode) {
    case 'sessions': return [
      row.actor || 'Unavailable user', row.asset || 'Unavailable asset',
      <span className="rw-inline"><Database size={14} aria-hidden="true"/>{protocolLabel(row.provider)}</span>,
      date(row.createdAt), sessionDuration(row),
      <span className="se-outcome" data-tone={active(row) ? 'success' : row.displayStatus === 'failed' ? 'danger' : 'neutral'}>
        {active(row) && row.pausedAt ? 'Paused' : row.displayStatus || row.status}
      </span>,
      row.commandCount,
      hasRiskSignal(row) ? <span className="se-outcome" data-tone="danger">High risk</span> : '—',
      recordingStatus(row),
      '—',
    ];
    case 'audit': return [
      date(row.occurredAt),
      <div className="se-event">
        <strong>{eventLabels[row.summary] || row.summary}</strong>
        {row.sessionId && <details><summary>Session ID</summary><code>{row.sessionId}</code></details>}
      </div>,
      row.outcome ? <span className="se-outcome" data-tone={outcomeTone(row.outcome)}>{row.outcome}</span> : '—',
      <div>
        {row.durationMs == null ? '—' : number.format(row.durationMs) + ' ms'}
        {row.affectedRows != null ? <small>{number.format(BigInt(row.affectedRows))} affected</small>
          : row.returnedRows != null && <small>{number.format(row.returnedRows)} returned</small>}
      </div>,
    ];
    case 'platform': return [row.tenant, protocolLabel(row.protocol), row.count];
    default: return [];
  }
}

const columns = {
  sessions: ['User', 'Asset', 'Protocol', 'Started', 'Duration', 'Status', 'Commands', 'Risk', 'Recording', 'Integrity', 'Details'],
  audit: ['Time', 'Event', 'Outcome', 'Duration / rows'],
  commands: ['Time', 'Event', 'Outcome', 'Duration / rows'],
  platform: ['Tenant', 'Protocol', 'Sessions'],
};

export default function SessionEvidence({ token, role, mode, revision, selectable = false, onViewChange }) {
  const [selection, setSelection] = useState(mode);
  const [session, setSession] = useState(null);
  const [timelineOrigin, setTimelineOrigin] = useState('sessions');
  const [sessionPage, setSessionPage] = useState(1);
  const [commandPage, setCommandPage] = useState(1);
  const [density, setDensity] = useState('comfortable');
  const [status, setStatus] = useState('');
  const [liveGrid, setLiveGrid] = useState(false);
  const [highRiskOnly, setHighRiskOnly] = useState(false);
  const view = session ? 'commands' : selectable ? selection : mode;
  const page = view === 'commands' ? commandPage : sessionPage;
  const setPage = view === 'commands' ? setCommandPage : setSessionPage;
  const [query, setQuery] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [sessionDetail, setSessionDetail] = useState(null);
  const [watchedSession, setWatchedSession] = useState(null);
  const [recording, setRecording] = useState(null);
  const [terminateReason, setTerminateReason] = useState('');
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [sessionAction, setSessionAction] = useState('terminate');
  const [terminating, setTerminating] = useState(false);
  const [terminateError, setTerminateError] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');
  useModalFocus(Boolean(sessionDetail), closeDetails, terminating);
  const base = '/api/v1/' + role + '/session-evidence/';
  const params = new URLSearchParams();
  if (view === 'sessions' || view === 'commands') params.set('page', page);
  if (view === 'sessions' && (liveGrid || status)) params.set('status', liveGrid ? 'active' : status);
  if (view === 'sessions' && liveGrid && highRiskOnly) params.set('highRisk', 'true');
  if (view === 'commands' && query.trim()) params.set('q', query.trim());
  const endpoint = view === 'commands' ? 'sessions/' + session.id + '/commands' : view;
  const path = view === 'platform' ? '/api/v1/admin/platform/session-usage' :
    base + endpoint + (params.size ? '?' + params : '');

  function switchView(value) {
    setSelection(value);
    onViewChange?.(value);
    setSession(null);
  }

  function closeDetails() {
    setSessionDetail(null);
    setTerminateOpen(false);
    setTerminateReason('');
    setTerminateError('');
  }

  function openTimeline(row, origin) {
    setTimelineOrigin(origin);
    setSession(row);
    setCommandPage(1);
    setQuery('');
    closeDetails();
  }

  async function terminate(event) {
    event.preventDefault();
    if (terminating || terminateReason.trim().length < 10) return;
    setTerminating(true);
    setTerminateError('');
    try {
      const terminatingSession = sessionAction === 'terminate';
      const response = await workspaceApi(base + 'sessions/' + sessionDetail.id + (terminatingSession ? '/terminate' : '/pause'), token, 'POST', {
        reason: terminateReason,
        ...(terminatingSession ? {} : { paused: sessionAction === 'pause' }),
      });
      closeDetails();
      setSessionNotice(response.message);
      setRefresh(value => value + 1);
    } catch (error) {
      setTerminateError(error.message);
    } finally {
      setTerminating(false);
    }
  }

  useEffect(() => {
    if (view === 'report' || view === 'audit') return;
    let current = true;
    let timer;
    setError('');
    setResult(null);
    const poll = liveGrid && (view === 'sessions' || view === 'commands');
    async function load() {
      try {
        const data = await workspaceApi(path, token);
        if (current) {
          setResult({ path, rows: data.rows, hasMore: data.hasMore });
          setError('');
        }
      } catch (err) {
        if (current) setError(err.message);
      } finally {
        if (current && poll) timer = setTimeout(load, 10000);
      }
    }
    load();
    return () => { current = false; clearTimeout(timer); };
  }, [path, token, revision, refresh, liveGrid, view]);

  const rows = result?.path === path ? result.rows : null;
  const search = query.trim().toLowerCase();
  const displayed = rows?.map(row => {
    const cells = display(row, view === 'commands' ? 'audit' : view);
    if (view !== 'sessions') return cells;
    return [...cells, <button type="button" className="rw-action" onClick={() => {
      setSessionNotice('');
      setSessionDetail(row);
    }}>Details <ArrowRight size={13} aria-hidden="true"/></button>];
  });
  const searchable = view === 'commands';
  const overview = ['audit', 'report', 'platform'].includes(view);
  const ViewIcon = view === 'audit' ? ScrollText : BarChart3;
  const title = view === 'audit' && role === 'user' ? 'My activity' : overview ? modes[view] : selectable ? 'Session activity' : modes[view];
  const switcher = selectable && <div className="se-switch" role="group" aria-label="Session activity">
      {Object.entries(viewTabs).map(([value, [label, Icon]]) =>
        <button key={value} className="rw-action" type="button" aria-pressed={view === value || (value === 'sessions' && session !== null)} onClick={() => switchView(value)}>
          <Icon size={15} aria-hidden="true"/>{label}
        </button>)}
    </div>;
  if (view === 'report') {
    return <section className="report-page min-w-0 space-y-4" aria-label="Reports">
      <header className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><BarChart3 size={21} aria-hidden="true"/>{modes.report}</h2>
        <button className="rw-action se-refresh" type="button" onClick={() => setRefresh(value => value + 1)}
          aria-label="Refresh reports" title="Refresh reports"><RefreshCw size={15} aria-hidden="true"/></button>
      </header>
      {switcher}
      <ReportWorkspace token={token} role={role} revision={revision + ":" + refresh}/>
    </section>;
  }
  return <div className="se-panel" data-view={view} data-density={density}><Panel title={(overview || (role === "admin" && view === "audit")) ? <>
    <span className="se-heading-icon"><ViewIcon size={21} aria-hidden="true"/></span>{title}
  </> : title} action={
    <div className="se-panel-actions">
      {view !== 'audit' && <select className="rw-search se-density" aria-label="Table density" value={density} onChange={event => setDensity(event.target.value)}>
        <option value="comfortable">Comfortable</option><option value="compact">Compact</option>
      </select>}
    <button className="rw-action se-refresh" type="button" onClick={() => setRefresh(value => value + 1)}
      disabled={view !== 'audit' && !rows && !error} aria-label="Refresh activity" title="Refresh activity"><RefreshCw size={15}/></button>
    </div>
  }>
    {switcher}
    {view === 'audit' ? <AuditWorkspace token={token} role={role} revision={revision + ":" + refresh} onTimeline={row => openTimeline({ id: row.sessionId, asset: row.target }, 'audit')}/> : <>
    {session && <div className="se-toolbar">
      <button type="button" className="rw-action" onClick={() => switchView(timelineOrigin)}>{timelineOrigin === 'audit' ? 'Back to audit' : 'Back to sessions'}</button>
      {session.asset && <span>{session.asset}{session.createdAt ? ' · ' + date(session.createdAt) : ''}</span>}
    </div>}
    {view === 'sessions' && <div className="se-toolbar">
      {['admin', 'team-lead'].includes(role) && <button type="button" className="rw-action" aria-pressed={liveGrid}
        onClick={() => { setLiveGrid(value => !value); setPage(1); }}>Live activity</button>}
      {liveGrid && <label title="A policy denial or unknown command outcome flags a session">
        <input type="checkbox" checked={highRiskOnly} onChange={event => {
          setHighRiskOnly(event.target.checked);
          setPage(1);
        }}/> High risk only
      </label>}
      <select aria-label="Session status" className="rw-search" value={liveGrid ? 'active' : status} disabled={liveGrid} onChange={event => { setStatus(event.target.value); setPage(1); }}>
        <option value="">All statuses</option><option value="active">Active</option>
        <option value="expired">Expired</option><option value="ended">Ended</option>
        <option value="terminated">Terminated</option><option value="failed">Failed</option>
      </select>
    </div>}
    {searchable && <div className="se-toolbar se-investigation-toolbar">
      <label className="se-search"><Search size={15} aria-hidden="true"/>
        <input className="rw-search" type="search" aria-label="Search commands" placeholder="Search commands"
          value={query} maxLength={120} onChange={event => { setQuery(event.target.value); setPage(1); }}/>
      </label>
    </div>}
    {error && <p className="se-message se-error" role="alert">{error}</p>}
    {view === 'sessions' && sessionNotice && <p className="se-message" role="status">{sessionNotice}</p>}
    {!rows && !error && <div className="se-loading" role="status" aria-label="Loading activity">
      {[0, 1, 2].map(index => <span key={index} aria-hidden="true"/>)}
    </div>}
    {rows && !displayed.length && <p className={'se-message' + (overview ? ' se-empty-state' : '')}>
      {overview && <ViewIcon size={24} aria-hidden="true"/>}
      {search ? 'No matches' : 'No activity yet'}
    </p>}
    {!!displayed?.length && (view === 'sessions' && liveGrid ? <div className="se-report-grid">
        {rows.map(row => <section key={row.id} className="se-metric">
          <h3>{row.asset || 'Unavailable asset'}</h3>
          <p>{row.actor || 'Unavailable user'} · {protocolLabel(row.provider)}</p>
          <p>{sessionDuration(row)} · {number.format(row.commandCount)} commands</p>
          {hasRiskSignal(row) &&
            <span className="se-outcome" data-tone="danger">High risk</span>}
          <div className="se-toolbar">
            <button type="button" className="rw-action" onClick={() => openTimeline(row, 'sessions')}>View command feed</button>
            <button type="button" className="rw-action" onClick={() => {
              setSessionNotice('');
              setSessionDetail(row);
            }}>Review session</button>
          </div>
        </section>)}
      </div> : <Table columns={columns[view]} rows={displayed} stacked/>)}
    {rows && (view === 'sessions' || view === 'commands') && (page > 1 || result.hasMore) && <div className="se-toolbar se-pagination">
      <button type="button" className="rw-action" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
      <span>Page {page}</span>
      <button type="button" className="rw-action" disabled={!result.hasMore || page >= 1000} onClick={() => setPage(page + 1)}>Next</button>
    </div>}
    </>}
  </Panel>
  {sessionDetail && <div className="se-drawer-backdrop" onClick={event => {
    if (event.target === event.currentTarget && !terminating) closeDetails();
  }}>
    <section className="se-drawer" role="dialog" aria-modal="true" aria-labelledby="session-detail-title">
      <div className="se-toolbar"><h2 id="session-detail-title">{active(sessionDetail) ? 'Session details' : 'Post-session summary'}</h2>
        <button type="button" className="rw-action" disabled={terminating} onClick={closeDetails}>Close</button></div>
      <dl>{Object.entries({
        User: sessionDetail.actor, Asset: sessionDetail.asset,
        Protocol: protocolLabel(sessionDetail.provider),
        Status: active(sessionDetail) && sessionDetail.pausedAt ? 'Paused' : sessionDetail.displayStatus || sessionDetail.status, Started: date(sessionDetail.createdAt),
        Ended: sessionDetail.endedAt && date(sessionDetail.endedAt), Duration: sessionDuration(sessionDetail),
        Commands: sessionDetail.commandCount, 'End reason': sessionDetail.endReason?.replaceAll('_', ' '),
        'Audited attempts': sessionDetail.commandSummary?.audited,
        'Policy denials': sessionDetail.commandSummary?.denied,
        'Failed commands': sessionDetail.commandSummary?.failed,
        'Unknown outcomes': sessionDetail.commandSummary?.unknown,
        Recording: recordingStatus(sessionDetail),
        'Session location': formatSessionLocation(sessionDetail.browserLocation), 'Session ID': sessionDetail.id,
      }).filter(([, value]) => value != null).map(([label, value]) => <div key={label}><dt>{label}</dt>
        <dd>{label === 'Session ID' ? <TechnicalValue value={value} copy/> : value}</dd></div>)}</dl>
      {!terminateOpen && <div className="se-toolbar">
        <button type="button" className="rw-action" onClick={() => openTimeline(sessionDetail, 'sessions')}>View commands</button>
        {sessionDetail.recordingArchive?.canDownload && <button type="button" className="rw-action" onClick={() => {
          setRecording({ id: sessionDetail.id, action: 'download', format: sessionDetail.recordingArchive.format, asset: sessionDetail.asset });
          closeDetails();
        }}>Download video</button>}
        {role === 'admin' && sessionDetail.recordingArchive?.canPlay && <button type="button" className="rw-action" onClick={() => {
          setRecording({ id: sessionDetail.id, action: 'play', format: sessionDetail.recordingArchive.format, asset: sessionDetail.asset });
          closeDetails();
        }}>Play recording</button>}
        {['admin', 'team-lead'].includes(role) && active(sessionDetail) &&
          <>
            {sessionDetail.recordingLive && !sessionDetail.pausedAt && <button type="button" className="rw-action" onClick={() => {
              setWatchedSession(sessionDetail);
              closeDetails();
            }}><Monitor size={15} aria-hidden="true"/> Watch live</button>}
            <button type="button" className="rw-action" onClick={() => {
              setSessionAction(sessionDetail.pausedAt ? 'resume' : 'pause');
              setTerminateOpen(true);
            }}>{sessionDetail.pausedAt ? 'Resume' : 'Pause'}</button>
            <button type="button" className="rw-action" onClick={() => {
              setSessionAction('terminate');
              setTerminateOpen(true);
            }}>Terminate</button>
          </>}
      </div>}
      {terminateOpen && <form className="se-toolbar se-export" onSubmit={terminate}>
        <label>Reason<textarea className="rw-search" autoFocus value={terminateReason}
          onChange={event => setTerminateReason(event.target.value)} minLength={10} maxLength={500} required disabled={terminating}/></label>
        <button className="rw-action rw-primary" disabled={terminating || terminateReason.trim().length < 10}>
          {{ terminate: 'Confirm termination', pause: 'Confirm pause', resume: 'Confirm resume' }[sessionAction]}
        </button>
        <button type="button" className="rw-action" disabled={terminating} onClick={() => {
          setTerminateOpen(false);
          setTerminateError('');
          setTerminateReason('');
        }}>Cancel</button>
        {terminateError && <p role="alert" className="se-error">{terminateError}</p>}
      </form>}
    </section>
  </div>}
  {recording && <ConnectionRecordingDialog token={token} role={role} recording={recording} onClose={() => setRecording(null)} />}
  {watchedSession && <LiveSessionVideoDialog token={token} role={role} session={watchedSession}
    onClose={() => setWatchedSession(null)}/>}
  </div>;
}
