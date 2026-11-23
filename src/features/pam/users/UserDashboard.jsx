import DashboardRows from '../../../components/DashboardRows';
import { useEffect, useState } from 'react';
import { ArrowUpRight, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { userApi } from './userApi';
import UserOverviewCharts from './UserOverviewCharts';
import { Status } from './UserImportPreview';
import './users.css';

import { roleLabels as roles } from '../../../config/roles';
const time = value => new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
function device(agent = '') {
  return /Windows/i.test(agent) ? 'Windows' : /Android/i.test(agent) ? 'Android' : /iPhone|iPad/i.test(agent) ? 'iOS' : /Macintosh/i.test(agent) ? 'macOS' : /Linux/i.test(agent) ? 'Linux' : 'Unknown';
}
export default function UserDashboard({ accessToken, onOpenUsers, onOpenLogins }) {
  const [data, setData] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(true), [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [users, logins, pamLogins, overview] = await Promise.all([
          userApi(accessToken, '?pageSize=50'),
          userApi(accessToken, '/logins?status=active'),
          userApi(accessToken, '/logins?status=active&kind=pam'),
          userApi(accessToken, '/overview'),
        ]);
        if (!cancelled) { setData({ users, logins, pamLogins, overview }); setError(''); }
      } catch (err) { if (!cancelled) setError(err.message); }
      finally { if (!cancelled) setLoading(false); }
    }
    load();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [accessToken, refresh]);
  const counts = data?.overview.counts;
  // Recheck expiry locally between refreshes; session counts are a server snapshot.
  const sessions = [...(data?.logins.sessions || []), ...(data?.pamLogins.sessions || [])]
    .filter(row => new Date(row.expiresAt) > new Date())
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const metrics = [
    ['Total users', counts ? Object.values(counts).reduce((sum, count) => sum + count, 0) : null, 'text-slate-900'],
    ['Active users', counts ? counts.active || 0 : null, 'text-emerald-700'],
    ['Pending', counts ? counts.pending_activation || 0 : null, 'text-amber-700'],
    ['Suspended', counts ? counts.suspended || 0 : null, 'text-rose-700'],
    ['Active logins', data ? data.logins.total + data.pamLogins.total : null, 'text-[#155968]'],
  ];
  return <section className="pam-users people-overview mt-5 space-y-4" aria-label="User overview">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><Users size={18} className="text-[#155968]"/> People overview</h2><div className="flex items-center gap-3"><button aria-label="Refresh user overview" disabled={loading} onClick={() => setRefresh(n => n + 1)} className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={14} className={loading ? 'animate-spin' : ''}/></button></div></div>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}{data ? ' Displaying previous data.' : ''}</p>}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{metrics.map(([label, value, color], index) => <button key={label} onClick={index === 4 ? onOpenLogins : onOpenUsers} className="rounded-xl border border-slate-200 bg-gradient-to-br from-white to-teal-50/40 px-4 py-4 text-left transition hover:border-[#155968] hover:shadow-sm focus-visible:outline-[#155968]"><span className="flex items-center justify-between text-[11px] font-medium text-slate-500">{label}<ArrowUpRight size={12}/></span><span className={'mt-1 block text-2xl font-semibold tracking-tight ' + color}>{value ?? '—'}</span></button>)}</div>
    <UserOverviewCharts data={data?.overview} onOpenUsers={onOpenUsers} loading={loading}/>
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="flex items-center justify-between px-4 py-3"><h3 className="text-sm font-semibold text-slate-800">Recent users</h3><button onClick={onOpenUsers} className="text-xs font-semibold text-[#155968]">View users</button></div><DashboardRows rows={data?.users.users||[]} label="Recent users">{pageRows=><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{['User', 'Type', 'Status'].map(label => <th className="px-4 py-2.5" key={label}>{label}</th>)}</tr></thead><tbody>{pageRows.map(user => <tr key={user.id}><td className="px-4 py-3"><p className="font-semibold text-slate-800">{user.displayName}</p><p className="mt-1 text-[11px] text-slate-500">{user.companyEmail || user.email}</p></td><td className="px-4 py-3 text-slate-600">{roles[user.role] || user.role}</td><td className="px-4 py-3"><Status tone={user.status === 'active' ? 'green' : user.status === 'suspended' ? 'red' : 'amber'}>{user.status === 'pending_activation' ? 'Pending' : user.status}</Status></td></tr>)}</tbody></table></div>}</DashboardRows>{!data ? <p className="p-6 text-center text-xs text-slate-400">{loading ? 'Loading users…' : 'Users unavailable'}</p> : !data.users.users.length && <p className="p-6 text-center text-xs text-slate-400">No users yet</p>}</section>
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="flex items-center justify-between px-4 py-3"><h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800"><ShieldCheck size={15} className="text-emerald-600"/> Current logins</h3><button onClick={onOpenLogins} className="text-xs font-semibold text-[#155968]">View logins</button></div><DashboardRows rows={sessions} label="Current logins">{pageRows=><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{['User', 'Connected from', 'Started'].map(label => <th className="px-4 py-2.5" key={label}>{label}</th>)}</tr></thead><tbody>{pageRows.map(row => <tr key={row.id}><td className="px-4 py-3"><p className="font-semibold text-slate-800">{(row.user || row.admin).displayName}{row.current && <span className="ml-2 rounded bg-teal-50 px-1.5 py-0.5 text-[9px] font-medium text-teal-700">You</span>}</p><p className="mt-1 text-[11px] text-slate-500">{roles[(row.user || row.admin).role] || (row.user || row.admin).role}</p></td><td className="px-4 py-3"><p className="font-mono text-[11px] text-slate-600">{row.ipAddress || 'Unknown'}</p><p className="mt-1 text-[10px] text-slate-400">{device(row.userAgent)}</p></td><td className="whitespace-nowrap px-4 py-3 text-[11px] text-slate-500"><time dateTime={row.createdAt}>{time(row.createdAt)}</time></td></tr>)}</tbody></table></div>}</DashboardRows>{!data ? <p className="p-6 text-center text-xs text-slate-400">{loading ? 'Loading logins…' : 'Logins unavailable'}</p> : !sessions.length && <p className="p-6 text-center text-xs text-slate-400">No active logins</p>}</section>
    </div>
  </section>;
}
