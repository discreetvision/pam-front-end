import { protocolLabel } from '../../shared/lib/protocolLabels';
import { formatSessionLocation } from "../session-access/browserLocation";
import { recordingStatusLabel } from '../sessions/recordingStatus.mjs';
import { useId, useState } from 'react';
import { ArrowUpRight, Cable, ChevronRight, Download, KeyRound, Monitor, MonitorPlay, Pencil, Play, Search, Trash2, Users } from 'lucide-react';
import { navigateBrowser } from '../../app/routing/useBrowserRoute';
import { primary, secondary, Status } from '../user-management/UserUi';

const database = s => ['mysql', 'mongodb', 'sql', 'pam_user'].includes(s.kind);
const live = (s, now = Date.now()) => !s.endedAt && Date.parse(s.expiresAt) > now && (database(s) ? s.status === 'active' && s.available : s.status === 'authorized');
function Empty({ children }) { return <div className="connection-panel-empty"><Cable size={25}/><p>{children}</p></div>; }

export function AssetsPanel({ data, loading, busy, protocol, setProtocol, query, setQuery, onSearch, onReset, page, setPage, onEdit, onRemove, onConnect, onGatewayAccounts }) {
  return <section className="connection-assets-panel">
    <div className="connection-protocol-grid">{['SSH', 'RDP', 'SQL', 'Web'].map(name => <button key={name} data-protocol={name} aria-pressed={protocol === name} onClick={() => { setProtocol(protocol === name ? 'All' : name); setPage(1); }}><span>{protocolLabel(name)}</span><strong>{loading && !Object.keys(data.counts).length ? '—' : data.counts[name] || 0}</strong><small>registered assets</small></button>)}</div>
    <form className="connection-toolbar mt-4" onSubmit={e => { e.preventDefault(); onSearch(); }}><button type="button" className={secondary} onClick={onReset}>All protocols</button><label className="flex flex-1 items-center gap-2"><Search size={16}/><input className="auth-input" aria-label="Search assets" placeholder="Search assets or destinations" value={query} maxLength={120} onChange={e => setQuery(e.target.value)}/></label><button className={primary}>Search</button></form>
    <div className="connection-asset-grid">{data.assets.map(asset => <article className="connection-asset-tile" key={asset.id} data-protocol={asset.protocol}><div className="flex items-center justify-between"><span className="connection-tile-icon"><Monitor size={18}/></span><Status tone={asset.status === 'enabled' ? 'green' : 'neutral'}>{asset.status}</Status></div><h2>{asset.name}</h2><p className="font-mono">{asset.host}:{asset.port}</p><div className="connection-tile-meta"><span>{protocolLabel(asset.protocol)}</span><span>{asset.environment}</span></div><div className="connection-assignment-count"><KeyRound size={13}/>{asset.assignments.filter(l => l.kind === 'account').length} accounts <Users size={13}/>{asset.assignments.filter(l => l.kind === 'user').length} users</div><div className="connection-tile-actions">{onConnect && ['SSH', 'RDP'].includes(asset.protocol) &&
      <button type="button" className={primary + ' connection-connect-button'} aria-label={'Connect to ' + asset.name}
        disabled={busy || asset.status !== 'enabled'} onClick={() => onConnect(asset)}><ArrowUpRight size={15}/> Connect</button>}
      {onGatewayAccounts && ['SSH', 'RDP'].includes(asset.protocol) && <button className={secondary} disabled={busy}
        onClick={() => onGatewayAccounts(asset)}>Gateway accounts</button>}
      {onEdit && <button className={secondary} disabled={busy} aria-label={'Edit ' + asset.name}
        onClick={() => onEdit(asset)}><Pencil size={13}/> Edit</button>}
      {onRemove && <button className={secondary} disabled={busy} aria-label={'Delete ' + asset.name}
        onClick={() => onRemove(asset)}><Trash2 size={13}/> Delete</button>}</div></article>)}</div>
    {!data.assets.length && <Empty>{loading ? 'Loading assets…' : 'No matching assets. Adjust your search or filters.'}</Empty>}
    <div className="connection-panel-pagination"><span>{data.total} matching assets · Page {page}</span><div><button className={secondary} disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button className={secondary} disabled={loading || page * 25 >= data.total} onClick={() => setPage(page + 1)}>Next</button></div></div>
  </section>;
}

export function GatewayAccounts({ asset, accounts, busy, onLink, onUnlink }) {
  const [accountId, setAccountId] = useState('');
  const links = asset.assignments.filter(link => link.kind === 'account' && link.accountType === 'server');
  const options = accounts.filter(account => account.type === 'server' && account.host?.toLowerCase() === asset.host.toLowerCase() &&
    (asset.protocol === 'RDP' ? account.osType === 'windows' : account.port === asset.port) &&
    !links.some(link => link.subjectId === account.id));
  const selected = options.find(account => account.id === accountId);

  return <div className="space-y-4">
    <div><strong className="text-sm">{asset.name}</strong><p className="text-xs">{protocolLabel(asset.protocol)} · {asset.host}:{asset.port}</p></div>
    <ul className="connection-gateway-links">
      {links.map(link => <li key={link.id}>
        <span>{accounts.find(account => account.type === 'server' && account.id === link.subjectId)?.title || 'Unavailable account'}</span>
        <button type="button" className={secondary} disabled={busy} onClick={() => onUnlink(link)}>Unlink</button>
      </li>)}
    </ul>
    {!links.length && <p className="text-xs">No gateway accounts linked.</p>}
    {asset.status === 'enabled' && (options.length ? <form className="space-y-3" onSubmit={event => { event.preventDefault(); if (selected && !busy) onLink(selected); }}>
      <label className="block text-xs">Compatible server account
        <select className="auth-input mt-2" value={accountId} onChange={event => setAccountId(event.target.value)} disabled={busy} required>
          <option value="">Choose an account</option>
          {options.map(account => <option key={account.id} value={account.id}>{account.title} · {account.username}</option>)}
        </select>
      </label>
      <button className={primary} disabled={busy || !selected}>Link account</button>
    </form> : <p className="text-xs">No compatible server accounts available.</p>)}
  </div>;
}

const pageSize = 10;
const views = ['All', 'Live', 'History', 'Recordings'];
const sessionColumns = ['Address', 'Account title', 'Login name', 'Performed by', 'Start time', 'End time', 'Duration', 'Session video', 'Details'];
const shortDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const sessionDate = value => value ? shortDate.format(new Date(value)) : '—';
const address = ({address: host, port}) => host && (port ? (host.includes(':') ? '[' + host + ']' : host) + ':' + port : host);

function sessionDuration(session, now) {
  const end = session.endedAt ? Date.parse(session.endedAt) : live(session, now) ? now : null;
  if (end === null) return '—';
  const seconds = Math.max(0, Math.floor((end - Date.parse(session.createdAt)) / 1000));
  if (!Number.isFinite(seconds)) return '—';
  if (seconds >= 3600) return Math.floor(seconds / 3600) + 'h ' + Math.floor(seconds % 3600 / 60) + 'm';
  return seconds >= 60 ? Math.floor(seconds / 60) + 'm ' + seconds % 60 + 's' : seconds + 's';
}

function sessionStatus(session) {
  if (live(session)) return session.kind === 'remote' ? 'Authorized' : 'Connected';
  if (session.endedAt || session.status === 'ended') return 'Ended';
  if (session.status === 'active' || session.status === 'authorized') {
    return Date.parse(session.expiresAt) <= Date.now() ? 'Expired' : 'Unavailable';
  }
  return session.status.replaceAll('_', ' ');
}

export function SessionDetails({ session, groups, busy, onEnd }) {
  const groupNames = groups.filter(group => session.groupIds.includes(group.id)).map(group => group.name);
  const fields = {
    Address: address(session), Protocol: protocolLabel(session.protocol), Asset: session.assetName,
    'Account title': session.accountTitle, 'Login name': session.loginName,
    'Performed by': session.actorName, Email: session.actorEmail, 'Team / group': groupNames.join(', '),
    'Start time': sessionDate(session.createdAt), 'End time': sessionDate(session.endedAt),
    Duration: sessionDuration(session, Date.now()), Status: sessionStatus(session),
    'Source IP': session.ipAddress, 'Session location': formatSessionLocation(session.browserLocation), 
    'End reason': session.endReason?.replaceAll('_', ' '),
    'Session video': recordingStatusLabel(session.recordingArchive),
    'Archived at': session.recordingArchive && sessionDate(session.recordingArchive.archivedAt),
    'Retained until': session.recordingArchive && sessionDate(session.recordingArchive.retainUntil),
    'Session ID': session.id,
  };
  return <div className="space-y-4">
    <dl className="connection-session-details">
      {Object.entries(fields).map(([key, value]) => value != null && value !== '' &&
        <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
    </dl>
    <div className="connection-session-actions">
      {database(session) && live(session) && session.kind !== 'pam_user' &&
        <button type="button" className={primary}
          onClick={() => navigateBrowser('/connections/' + session.kind + '/' + session.id)}>Open</button>}
      {!session.endedAt && session.status !== 'ended' &&
        <button type="button" className={secondary} disabled={busy} onClick={() => onEnd(session)}>Revoke</button>}
    </div>
  </div>;
}

export function SessionsPanel({ sessions, groups, loading, busy, onDetails, onRecording }) {
  const tabsId = useId();
  const [view, setView] = useState('All');
  const [actor, setActor] = useState('');
  const [group, setGroup] = useState('');
  const [protocol, setProtocol] = useState('');
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get('session') || '');
  const [page, setPage] = useState(1);
  const now = Date.now();
  const actors = new Map();
  const protocols = new Map();
  for (const session of sessions) {
    if (session.actorId) actors.set(session.actorId, [session.actorName, session.actorEmail].filter(Boolean).join(' · ') || 'Unknown user');
    if (session.protocol) protocols.set(protocolLabel(session.protocol), protocolLabel(session.protocol));
  }
  const term = search.trim().toLowerCase();
  const rows = sessions.filter(session => {
    if (view === 'Live' && !live(session, now) || view === 'History' && live(session, now)) return false;
    if (view === 'Recordings' && !session.recordingArchive?.canPlay) return false;
    if (actor && actor !== session.actorId || group && !session.groupIds.includes(group) || protocol && protocol !== protocolLabel(session.protocol)) return false;
    return !term || [address(session), session.accountTitle, session.loginName, session.actorName,
      session.actorEmail, session.assetName, session.ipAddress, session.id].some(value => value?.toLowerCase().includes(term));
  });
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const start = (current - 1) * pageSize;
  const change = setter => event => { setter(event.target.value); setPage(1); };
  const ordered = options => [...options].sort((a, b) => a[1].localeCompare(b[1]));
  const activeCount = sessions.filter(session => live(session, now)).length;
  const counts = [sessions.length, activeCount, sessions.length - activeCount,
    sessions.filter(session => session.recordingArchive?.canPlay).length];
  const hasFilters = Boolean(search || actor || group || protocol);
  const tabIndex = views.indexOf(view);
  const selectView = next => { setView(views[next]); setPage(1); };
  function moveTab(event) {
    const next = { ArrowLeft: (tabIndex + views.length - 1) % views.length,
      ArrowRight: (tabIndex + 1) % views.length, Home: 0, End: views.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectView(next);
    event.currentTarget.children[next].focus();
  }
  return <section className="connection-session-panel" aria-label="Connection sessions" aria-busy={loading}>
    <div className="connection-session-tools">
      <div className="connection-session-tabs" role="tablist" aria-label="Session view" onKeyDown={moveTab}>
        {views.map((tab, index) => <button key={tab} id={tabsId + '-tab-' + index} type="button" role="tab"
          aria-selected={view === tab} aria-controls={tabsId + '-panel'} tabIndex={view === tab ? 0 : -1}
          onClick={() => selectView(index)}>{tab}<span className="connection-session-tab-count">{counts[index]}</span></button>)}
      </div>
      <div className="connection-session-filters">
        <label className="connection-session-search"><Search size={15} aria-hidden="true"/>
          <input className="auth-input" type="search" aria-label="Search sessions" placeholder="Search sessions"
            value={search} maxLength={120} onChange={change(setSearch)}/>
        </label>
        <select className="auth-input" aria-label="Performed by" value={actor} onChange={change(setActor)}>
          <option value="">All users</option>
          {ordered(actors).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <select className="auth-input" aria-label="Team or group" value={group} onChange={change(setGroup)}>
          <option value="">All teams / groups</option>
          {['team', 'group'].map(kind => {
            const options = ordered(groups.filter(item => item.kind === kind).map(item => [item.id, item.name]));
            return options.length > 0 && <optgroup key={kind} label={kind === 'team' ? 'Teams' : 'Smart Groups'}>
              {options.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </optgroup>;
          })}
        </select>
        <select className="auth-input" aria-label="Protocol" value={protocol} onChange={change(setProtocol)}>
          <option value="">All protocols</option>
          {ordered(protocols).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      {hasFilters && <button type="button" className="connection-session-reset" onClick={() => {
        setSearch(''); setActor(''); setGroup(''); setProtocol(''); setPage(1);
      }}>Clear filters</button>}
    </div>
    <div role="tabpanel" id={tabsId + '-panel'} aria-labelledby={tabsId + '-tab-' + tabIndex} tabIndex={0}>
    {rows.length ? <div className="connection-table connection-history-table">
      <table role="table" aria-label="Session history">
        <thead role="rowgroup"><tr role="row">{sessionColumns.map(label => <th key={label} scope="col" role="columnheader">{label}</th>)}</tr></thead>
        <tbody role="rowgroup">{rows.slice(start, start + pageSize).map(session => {
          const cells = [
            <><strong>{address(session) || '—'}</strong><small>{protocolLabel(session.protocol)}</small></>,
            session.accountTitle || '—',
            <code>{session.loginName || '—'}</code>,
            session.actorName || '—',
            <time dateTime={session.createdAt}>{sessionDate(session.createdAt)}</time>,
            session.endedAt ? <time dateTime={session.endedAt}>{sessionDate(session.endedAt)}</time> : '—',
            <>{sessionDuration(session, now)}<small data-live={live(session, now)}>{sessionStatus(session)}</small></>,
            session.recordingArchive?.canPlay ? <div className="connection-session-actions">
              {[['play', Play, 'Play'], ['download', Download, 'Download']].map(([action, Icon, label]) =>
                <button key={action} type="button" className="connection-session-button" data-action={action} disabled={busy}
                  onClick={() => onRecording({ id: session.id, action, format: session.recordingArchive.format, asset: session.accountTitle || session.assetName })}>
                  <Icon size={14} aria-hidden="true"/>{label}
                </button>)}
            </div> : (session.kind === 'remote' || session.kind === 'pam_user' && session.recordingLive) && live(session, now) ?
              <button type="button" className="connection-session-button" data-action="play" disabled={busy}
                onClick={() => onRecording({ id: session.id, action: session.kind === 'remote' ? 'watch-remote' : 'watch', asset: session.accountTitle || session.assetName })}>
                <MonitorPlay size={15} aria-hidden="true"/> Watch live
              </button> : recordingStatusLabel(session.recordingArchive),
            <button type="button" className="connection-session-detail" disabled={busy} onClick={() => onDetails(session)}>
              Details <ChevronRight size={14} aria-hidden="true"/>
            </button>,
          ];
          return <tr role="row" key={session.kind + ':' + session.id}>
            {cells.map((cell, index) => <td role="cell" key={sessionColumns[index]}>
              <span className="connection-session-cell-label" aria-hidden="true">{sessionColumns[index]}</span>
              <div>{cell}</div>
            </td>)}
          </tr>;
        })}</tbody>
      </table>
    </div> : <Empty>{loading ? 'Loading sessions' : hasFilters ? 'No sessions match your filters' : 'No sessions in this view'}</Empty>}
    <div className="connection-panel-pagination">
      <span aria-live="polite">{rows.length ? (start + 1) + '–' + Math.min(start + pageSize, rows.length) + ' of ' + rows.length : '0 sessions'}</span>
      <div>
        <button type="button" className={secondary} disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</button>
        <span>Page {current} of {pages}</span>
        <button type="button" className={secondary} disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</button>
      </div>
    </div>
    </div>
  </section>;
}
