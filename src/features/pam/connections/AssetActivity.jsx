import { useEffect, useState } from 'react';
import { Activity, RefreshCw, Search } from 'lucide-react';
import { connectionApi } from './connectionApi';
import { Modal } from '../users/UserImportDialogs';
import './connections.css';

const time = value => value ? new Date(value).toLocaleString() : '—';
const device = agent => /Windows/i.test(agent || '') ? 'Windows' : /Android/i.test(agent || '') ? 'Android' : /iPhone|iPad/i.test(agent || '') ? 'iOS' : /Macintosh/i.test(agent || '') ? 'macOS' : /Linux/i.test(agent || '') ? 'Linux' : 'Unknown device';
const active = row => ['active', 'authorized'].includes(row.status) && new Date(row.expiresAt) > new Date();
export default function AssetActivity({ accessToken }) {
  const [data, setData] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(true), [revision, setRevision] = useState(0);
  const [search, setSearch] = useState(''), [provider, setProvider] = useState('All'), [status, setStatus] = useState('All'), [selected, setSelected] = useState(null), [page, setPage] = useState(1);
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
  const rows = (data?.rows || []).filter(row => (provider === 'All' || row.provider === provider) && (status === 'All' || (status === 'Open' ? active(row) : !active(row))) && [row.actor, row.asset, row.host, row.account, row.sourceIp, row.database].some(value => String(value || '').toLowerCase().includes(search.toLowerCase())));
  const pages = Math.max(1, Math.ceil(rows.length / 8)), current = Math.min(page, pages);
  return <section className="asset-activity mt-6" aria-label="Asset access activity">
    <header className="asset-activity-header"><div><h2><Activity size={18}/> Asset access activity</h2><p>Who accessed what, and from where · Latest 100 sessions</p></div><button aria-label="Refresh asset activity" disabled={loading} onClick={() => setRevision(n => n + 1)}><RefreshCw size={15} className={loading ? 'animate-spin' : ''}/></button></header>
    <div className="asset-activity-filters"><label><Search size={14}/><input aria-label="Search asset activity" placeholder="Search person, asset, account or IP" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}/></label><select aria-label="Filter activity provider" value={provider} onChange={e => { setProvider(e.target.value); setPage(1); }}>{['All', 'MySQL', 'MongoDB', 'Remote'].map(value => <option key={value}>{value}</option>)}</select><select aria-label="Filter activity status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>{['All', 'Open', 'Closed'].map(value => <option key={value}>{value}</option>)}</select></div>
    {error && <p role="alert" className="m-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}{data ? ' Showing previous records.' : ''}</p>}
    <div className="overflow-x-auto"><table><thead><tr>{['Person / account', 'Asset / destination', 'Connected from', 'Started', 'Status', ''].map((label, i) => <th key={i}>{label}</th>)}</tr></thead><tbody>{rows.slice((current - 1) * 8, current * 8).map(row => <tr key={row.provider + row.id}><td><strong>{row.actor}</strong><small>{row.account || 'Unknown account'}</small></td><td><strong>{row.asset}</strong><small><span className="asset-provider" data-provider={row.provider}>{row.protocol}</span> {row.host}:{row.port}{row.database ? ` / ${row.database}` : ''}</small></td><td><span className="font-mono">{row.sourceIp || 'Unknown IP'}</span><small>{device(row.userAgent)} · {row.mode === 'terminal' ? 'Terminal' : 'Web'}</small></td><td className="whitespace-nowrap">{time(row.startedAt)}</td><td><span className={'asset-session-status ' + (active(row) ? 'is-open' : '')}>{active(row) && row.status === 'authorized' ? 'Authorized' : active(row) ? 'Active' : row.status === 'active' ? 'Expired' : row.status.replaceAll('_', ' ')}</span></td><td><button className="asset-detail-button" onClick={() => setSelected(row)} aria-label={`View ${row.asset} session details`}>Details</button></td></tr>)}</tbody></table></div>
    {!rows.length && <p className="p-8 text-center text-xs text-slate-500">{!data && loading ? 'Loading access activity…' : !data ? 'Activity unavailable' : 'No matching access sessions'}</p>}
    <footer><span>{rows.length} matching sessions{data ? ` · Updated ${new Date(data.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</span><div><button disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</button><span>{current} / {pages}</span><button disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</button></div></footer>
    {selected && <Modal title="Asset session details" subtitle={`${selected.provider} · ${selected.asset}`} onClose={() => setSelected(null)}><dl className="grid grid-cols-2 gap-3 text-xs">{Object.entries({ Person: selected.actor, Account: selected.account, Destination: `${selected.host}:${selected.port}`, Database: selected.database, 'Source IP': selected.sourceIp, Device: device(selected.userAgent), Mode: selected.mode, Status: selected.status, Started: time(selected.startedAt), 'Last query': time(selected.lastActivityAt), Ended: time(selected.endedAt), Expires: time(selected.expiresAt), Queries: selected.queryCount, 'End reason': selected.endReason?.replaceAll('_', ' '), 'Session ID': selected.id }).map(([label, value]) => <div key={label}><dt className="text-slate-400">{label}</dt><dd className="mt-1 break-words text-slate-800">{value ?? '—'}</dd></div>)}</dl><p className="mt-4 text-[11px] text-slate-500">Remote sessions record gateway authorization, not a confirmed desktop connection. Source IP is the address observed by the API.</p></Modal>}
  </section>;
}
