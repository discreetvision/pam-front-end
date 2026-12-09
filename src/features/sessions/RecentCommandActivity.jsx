import { useEffect, useState } from 'react';
import { Download, RefreshCw, Search } from 'lucide-react';
import DashboardRows from '../../shared/ui/DashboardRows';
import { Badge, Panel, Table } from '../../shared/ui/workspace/WorkspaceShell';
import { date, downloadReport, workspaceApi } from '../../shared/api/workspaceApi';

const outcomes = ['All outcomes', 'Succeeded', 'Failed', 'Denied', 'Unknown', 'Requested'];

export default function RecentCommandActivity({ token, lead = false, revision = 0, exportCsv = false }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [outcome, setOutcome] = useState(outcomes[0]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    workspaceApi('/api/v1/' + (lead ? 'team-lead' : 'user') + '/activity', token)
      .then(result => {
        if (live) { setData(result); setError(''); }
      })
      .catch(cause => {
        if (live) {
          setError(cause.message);
          if ([401, 403].includes(cause.status)) setData(null);
        }
      });
    return () => { live = false; };
  }, [token, lead, revision, tick]);

  useEffect(() => {
    if (exportCsv) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') setTick(value => value + 1);
    }, 15000);
    return () => clearInterval(timer);
  }, [exportCsv]);

  const query = search.trim().toLowerCase();
  const rows = (data?.activity ?? []).filter(row =>
    (outcome === outcomes[0] || row.outcome === outcome) &&
    [row.actor, row.asset, row.summary, row.database].join(' ').toLowerCase().includes(query));
  const columns = [...(lead ? ['User'] : []), 'Command', 'Asset / database', 'Interface', 'Outcome', 'Time', 'Duration'];
  const interfaceName = mode => mode === 'terminal' ? 'Terminal' : mode === 'web' ? 'Web' : '—';

  function exportAudit() {
    downloadReport('command-audit.csv', ['User', 'Command', 'Asset', 'Database', 'Interface', 'Outcome', 'Time', 'Duration (ms)'],
      rows.map(row => [row.actor, row.summary, row.asset, row.database, interfaceName(row.mode), row.outcome, row.occurredAt, row.durationMs]));
  }

  return <Panel title={lead ? 'Command audit' : 'Recent activity'}
    description={lead ? 'Up to 200 recent events from teams and groups in your scope.' : 'Your latest database commands and outcomes.'}
    action={<div className="rw-inline">
      <button className="rw-action" onClick={() => setTick(value => value + 1)}>{lead && <RefreshCw size={14}/>} Refresh</button>
      {exportCsv && <button className="rw-action rw-primary" disabled={!rows.length} onClick={exportAudit}><Download size={14}/> Export CSV</button>}
    </div>}>
    <div className="rw-form">
      <div className="rw-inline">
        {lead ? <label className="rw-search lead-audit-search"><Search size={14}/><input type="search" aria-label="Search recent activity" placeholder="Search commands, users or assets" value={search} onChange={event => setSearch(event.target.value)}/></label>
          : <input className="rw-search" aria-label="Search recent activity" placeholder="Search activity..." value={search} onChange={event => setSearch(event.target.value)}/>}
        <select className="rw-search" aria-label="Activity outcome" value={outcome} onChange={event => setOutcome(event.target.value)}>
          {outcomes.map(value => <option key={value}>{value}</option>)}
        </select>
        {lead && data && <span className="lead-audit-count" role="status">{rows.length} {rows.length === 1 ? 'event' : 'events'}</span>}
      </div>
      {error && <p role="alert" className="rw-message rw-error">{error}</p>}
    </div>
    <DashboardRows rows={rows} label={lead ? 'Command audit' : 'Recent activity'} filterKey={JSON.stringify([search,outcome])} hideSinglePage={lead}>{page =>
      <Table columns={columns} rows={page.map(row => [
        ...(lead ? [row.actor] : []), <strong>{row.summary}</strong>,
        <>{row.asset}<small>{row.database}</small></>, interfaceName(row.mode),
        <Badge value={row.outcome}/>, date(row.occurredAt), row.durationMs == null ? '—' : row.durationMs + ' ms',
      ])} empty={error && !data ? 'Command activity could not load' : !data ? 'Loading activity…' : 'No matching activity'}/>
    }</DashboardRows>
  </Panel>;
}
