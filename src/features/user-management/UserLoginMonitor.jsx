import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { userApi } from './userApi';
import { secondary, Status } from './UserImportPreview';

const date = value => value ? new Date(value).toLocaleString() : '—';
import { roleLabels as roles } from '../../shared/config/roles';
function device(agent = '') {
  const os = /Windows/i.test(agent) ? 'Windows' : /Android/i.test(agent) ? 'Android' : /iPhone|iPad/i.test(agent) ? 'iOS' : /Macintosh/i.test(agent) ? 'macOS' : /Linux/i.test(agent) ? 'Linux' : 'Unknown';
  const browser = /Edg\//.test(agent) ? 'Edge' : /Chrome\//.test(agent) ? 'Chrome' : /Firefox\//.test(agent) ? 'Firefox' : /Safari\//.test(agent) ? 'Safari' : 'Unknown';
  return `${os} · ${browser}`;
}
export default function UserLoginMonitor({ accessToken }) {
  const [kind, setKind] = useState('pam');
  const [data, setData] = useState({ sessions: [], total: 0 });
  const [page, setPage] = useState(1), [status, setStatus] = useState('all'), [query, setQuery] = useState(''), [search, setSearch] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [refresh, setRefresh] = useState(0), [confirm, setConfirm] = useState(null);
  const generation = useRef(0);
  useEffect(() => {
    const id = ++generation.current; setBusy(true); setError('');
    userApi(accessToken, `/logins?${new URLSearchParams({ page: String(page), status, query: search, kind })}`)
      .then(result => { if (id === generation.current) setData(result); })
      .catch(err => { if (id === generation.current) setError(err.message); })
      .finally(() => { if (id === generation.current) setBusy(false); });
    return () => { generation.current++; };
  }, [accessToken, page, status, search, refresh, kind]);
  async function revoke() {
    setBusy(true); setError('');
    try { await userApi(accessToken, `/logins/${confirm.id}/revoke`, 'POST', {}); setConfirm(null); setRefresh(n => n + 1); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  const pageSize = data.pageSize || 10;
  return <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5"><div><h2 className="font-semibold text-slate-900">Login activity</h2><p className="mt-1 text-xs text-slate-500">{data.total} sessions &middot; Local time</p></div><button className={secondary} disabled={busy} onClick={() => setRefresh(n => n + 1)}><RefreshCw size={14}/> Refresh</button></div>
    <details className="mx-5 mt-3 text-[11px] text-slate-500"><summary className="w-fit cursor-pointer hover:text-slate-800">About this activity</summary><p className="mt-2 max-w-xl leading-5">Authenticated sessions only. PAM user sign-ins appear after MFA verification. Devices are browser-reported; expired records may be cleared.</p></details>
    <div role="group" aria-label="Login account type" className="mx-5 mt-4 flex flex-wrap gap-2">
      {Object.entries({ pam: 'PAM users', admin: 'Administrators' }).map(([value, label]) => (
        <button key={value} type="button" aria-pressed={kind === value}
          className={secondary + (kind === value ? ' !border-[#155968] !bg-[#155968] !text-white' : '')}
          onClick={() => { if (kind !== value) { setKind(value); setPage(1); setData({ sessions: [], total: 0 }); } }}>
          {label}
        </button>
      ))}
    </div>
    <form onSubmit={e => { e.preventDefault(); setPage(1); setSearch(query); }} className="flex flex-wrap gap-3 p-5"><input aria-label="Search logins" className="auth-input min-w-48 flex-1" value={query} maxLength={120} onChange={e => setQuery(e.target.value)} placeholder="Search name or email"/><select aria-label="Login status" className="auth-input !w-auto" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>{['all', 'active', 'expired', 'revoked'].map(value => <option key={value} value={value}>{value === 'all' ? 'All statuses' : value}</option>)}</select><button className={secondary} disabled={busy}><Search size={14}/> Search</button></form>
    {error && <p role="alert" className="mx-5 mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    <div className="overflow-x-auto"><table className="w-full min-w-[1080px] text-left text-xs"><thead className="bg-slate-50 text-slate-500"><tr>{['User', 'Connected from', 'Device', 'Started', 'Expires', 'Ended', 'MFA', 'Status', 'Action'].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody>{data.sessions.map(row => <tr key={row.id} className="border-t border-slate-100"><td className="px-4 py-3"><strong className="font-semibold text-slate-800">{(row.user || row.admin).displayName}</strong><p className="mt-1 text-slate-500">{row.user?.companyEmail || (row.user || row.admin).email}</p><p className="mt-1">{roles[(row.user || row.admin).role] || (row.user || row.admin).role}{row.self ? ' (You)' : ''}</p></td><td className="px-4 py-3 font-mono text-[11px] text-slate-500">{row.ipAddress || 'Unknown'}</td><td className="max-w-56 p-4" title={row.userAgent || ''}>{device(row.userAgent || '')}</td><td className="px-4 py-3">{date(row.createdAt)}</td><td className="px-4 py-3">{date(row.expiresAt)}</td><td className="px-4 py-3">{date(row.revokedAt || (row.status === 'expired' ? row.expiresAt : null))}</td><td className="px-4 py-3">{row.mfaMethod?.replaceAll('_', ' ') || 'Verified'}</td><td className="px-4 py-3"><Status tone={row.status === 'active' ? 'green' : row.status === 'revoked' ? 'red' : 'amber'}>{row.status}</Status></td><td className="px-4 py-3">{row.admin && row.status === 'active' && !row.self && !row.current ? <button className={secondary} disabled={busy} onClick={() => setConfirm(row)}>Revoke</button> : '—'}</td></tr>)}</tbody></table>{busy && <p role="status" className="p-6 text-center text-sm text-slate-500">Loading…</p>}{!busy && !error && !data.sessions.length && <p className="p-8 text-center text-sm text-slate-500">No matching sessions.</p>}</div>
    <div className="flex items-center justify-between border-t border-slate-100 p-4"><span className="text-xs text-slate-500">Page {page} of {Math.max(1, Math.ceil(data.total / pageSize))}</span><div className="flex gap-2"><button className={secondary} disabled={busy || page === 1} onClick={() => setPage(n => n - 1)}>Previous</button><button className={secondary} disabled={busy || page * pageSize >= data.total} onClick={() => setPage(n => n + 1)}>Next</button></div></div>
    {confirm && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"><div role="dialog" aria-modal="true" aria-labelledby="revoke-title" className="max-w-md rounded-xl bg-white p-6 shadow-xl"><h3 id="revoke-title" className="font-semibold">Revoke this login?</h3><p className="my-4 text-sm text-slate-600">{confirm.admin.email} will need to sign in again.</p><div className="flex justify-end gap-3"><button className={secondary} disabled={busy} onClick={() => setConfirm(null)}>Cancel</button><button className={secondary} disabled={busy} onClick={revoke}>Revoke login</button></div></div></div>}
  </section>;
}
