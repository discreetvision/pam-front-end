import { protocolLabel } from '../../shared/lib/protocolLabels';
import { formatSessionLocation } from "../session-access/browserLocation";
import DashboardRows from '../../shared/ui/DashboardRows';
import { useEffect, useState } from 'react';
import { Activity, RefreshCw, Search } from 'lucide-react';
import { connectionApi } from './connectionApi';
import { Modal } from '../user-management/UserImportDialogs';
import './connections.css';

const time = value => value ? new Date(value).toLocaleString() : '—';
const device = agent => /Windows/i.test(agent || '') ? 'Windows' : /Android/i.test(agent || '') ? 'Android' : /iPhone|iPad/i.test(agent || '') ? 'iOS' : /Macintosh/i.test(agent || '') ? 'macOS' : /Linux/i.test(agent || '') ? 'Linux' : 'Unknown device';
const active = row => ['active', 'authorized'].includes(row.status) && new Date(row.expiresAt) > new Date();
export default function AssetActivity({ accessToken }) {
  const [data, setData] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(true), [revision, setRevision] = useState(0);
  const [search, setSearch] = useState(''), [protocol, setProtocol] = useState('All'), [status, setStatus] = useState('All'), [selected, setSelected] = useState(null);
  useEffect(() => {
    let live = true;
    async function load() {
      if (live) setLoading(true);
      try { const response = await connectionApi(accessToken, '/activity'); if (live) { setData(response); setError(''); } }
      catch (err) { if (live) setError(err.message); }
      finally { if (live) setLoading(false); }
    }
    load(); const timer = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30000);
    return () => { live = false; clearInterval(timer); };
  }, [accessToken, revision]);
  const rows = (data?.rows || []).filter(row => (protocol === 'All' || protocolLabel(row.protocol) === protocol) && (status === 'All' || (status === 'Open' ? active(row) : !active(row))) && [row.actor, row.asset, row.host, row.account, row.sourceIp, row.database].some(value => String(value || '').toLowerCase().includes(search.toLowerCase())));
  return <section className="asset-activity mt-6" aria-label="Asset access activity">
    <header className="asset-activity-header"><div><h2><Activity size={18}/> Asset access activity</h2><p>Who accessed what, and from where · Latest 100 sessions</p></div><button aria-label="Refresh asset activity" disabled={loading} onClick={() => setRevision(n => n + 1)}><RefreshCw size={15} className={loading ? 'animate-spin' : ''}/></button></header>
    <div className="asset-activity-filters"><label><Search size={14}/><input aria-label="Search asset activity" placeholder="Search person, asset, account or IP" value={search} onChange={e => { setSearch(e.target.value); }}/></label><select aria-label="Filter activity protocol" value={protocol} onChange={e => { setProtocol(e.target.value); }}>{['All', ...new Set((data?.rows || []).map(row => protocolLabel(row.protocol)).filter(Boolean))].map(value => <option key={value}>{value}</option>)}</select><select aria-label="Filter activity status" value={status} onChange={e => { setStatus(e.target.value); }}>{['All', 'Open', 'Closed'].map(value => <option key={value}>{value}</option>)}</select></div>
    {error && <p role="alert" className="m-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}{data ? ' Showing previous records.' : ''}</p>}
    <DashboardRows rows={rows} label="Access sessions" filterKey={JSON.stringify([search,protocol,status])}>{pageRows=><div className="overflow-x-auto"><table><thead><tr>{['Person / account', 'Asset / destination', 'Connected from', 'Started', 'Status', ''].map((label, i) => <th key={i}>{label}</th>)}</tr></thead><tbody>{pageRows.map(row => <tr key={row.provider + row.id}><td><strong>{row.actor}</strong><small>{row.account || 'Unknown account'}</small></td><td><strong>{row.asset}</strong><small><span className="asset-provider" data-provider={row.provider}>{protocolLabel(row.protocol)}</span> {row.host}:{row.port}{row.database ? ` / ${row.database}` : ''}</small></td><td><span className="font-mono">{row.sourceIp || 'Unknown IP'}</span><small>{device(row.userAgent)} · {row.mode === 'terminal' ? 'Terminal' : 'Web'}</small></td><td className="whitespace-nowrap">{time(row.startedAt)}</td><td><span className={'asset-session-status ' + (active(row) ? 'is-open' : '')}>{active(row) && row.status === 'authorized' ? 'Authorized' : active(row) ? 'Active' : row.status === 'active' ? 'Expired' : row.status.replaceAll('_', ' ')}</span></td><td><button className="asset-detail-button" onClick={() => setSelected(row)} aria-label={`View ${row.asset} session details`}>Details</button></td></tr>)}</tbody></table></div>}</DashboardRows>
    {!rows.length && <p className="p-8 text-center text-xs text-slate-500">{!data && loading ? 'Loading access activity…' : !data ? 'Activity unavailable' : 'No matching access sessions'}</p>}
    <footer><span>{rows.length} matching sessions</span></footer>
    {selected && <Modal title="Asset session details" subtitle={`${protocolLabel(selected.protocol)} · ${selected.asset}`} onClose={() => setSelected(null)}><dl className="grid grid-cols-2 gap-3 text-xs">{Object.entries({ Person: selected.actor, Account: selected.account, Destination: `${selected.host}:${selected.port}`, Database: selected.database, 'Source IP': selected.sourceIp, 'Session location': formatSessionLocation(selected.browserLocation), Device: device(selected.userAgent), Mode: selected.mode, Status: selected.status, Started: time(selected.startedAt), 'Last query': time(selected.lastActivityAt), Ended: time(selected.endedAt), Expires: time(selected.expiresAt), Queries: selected.queryCount, 'End reason': selected.endReason?.replaceAll('_', ' '), 'Session ID': selected.id }).map(([label, value]) => <div key={label}><dt className="text-slate-400">{label}</dt><dd className="mt-1 break-words text-slate-800">{value ?? '—'}</dd></div>)}</dl><p className="mt-4 text-[11px] text-slate-500">Remote sessions record gateway authorization, not a confirmed desktop connection. Source IP is the address observed by the API.</p></Modal>}
  </section>;
}
