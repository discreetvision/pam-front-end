import DashboardRows from '../../shared/ui/DashboardRows';
import { ArrowUpRight, Boxes, RefreshCw } from 'lucide-react';
import AccountCharts from './AccountCharts';
import { Status } from '../user-management/UserUi';
import '../user-management/users.css';

const categories = [['Database', 'Databases', '#155968'], ['Server', 'Servers', '#758fca'], ['API credential', 'API credentials', '#c5a15c'], ['Web account', 'Web accounts', '#71a69a'], ['Cloud application', 'Cloud applications', '#aa82bc']];
function group(rows, field) {
  const counts = new Map();
  rows.forEach(row => { const name = row[field] || 'Unknown'; counts.set(name, (counts.get(name) || 0) + 1); });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}
export default function AccountOverview({ rows, loading, error, onRefresh, onOpen, showRecent = true }) {
  const total = rows.length, counts = Object.fromEntries(categories.map(([key]) => [key, rows.filter(row => row.category === key).length]));
  const platforms = group(rows, 'platform'), top = platforms.slice(0, 4);
  if (platforms.length > 4) top.push(['Other', platforms.slice(4).reduce((sum, [, count]) => sum + count, 0)]);
  const recent = [...rows].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return <section className="pam-users account-overview mt-5 space-y-4" aria-label="Account overview">
    <div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><Boxes size={18} className="text-[#155968]"/> Account overview</h2><button aria-label="Refresh account overview" disabled={loading} onClick={onRefresh} className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={14} className={loading ? 'animate-spin' : ''}/></button></div>
    {error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{error} Counts may be incomplete.</p>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{[['All accounts', 'All accounts', '#155968'], ...categories].map(([key, label, color]) => <button key={key} onClick={() => onOpen(key)} className="rounded-xl border border-slate-200 bg-gradient-to-br from-white to-teal-50/40 p-4 text-left transition hover:border-[#155968] hover:shadow-sm focus-visible:outline-[#155968]"><span className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500">{label}<ArrowUpRight size={12}/></span><span className="mt-2 block text-2xl font-semibold tracking-tight" style={{ color }}>{loading && !total ? '—' : key === 'All accounts' ? total : counts[key]}</span></button>)}</div>
    <AccountCharts total={total} counts={counts} platforms={top} active={rows.filter(row => row.status === 'active').length} loading={loading}/>
    {showRecent && <section className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="flex items-center justify-between p-4"><h3 className="text-sm font-semibold text-slate-800">Recent accounts</h3><button className="text-xs font-semibold text-[#155968]" onClick={() => onOpen('All accounts')}>View accounts</button></div><DashboardRows rows={recent} label="Recent accounts">{pageRows=><div className="overflow-x-auto"><table className="w-full min-w-[550px] text-left text-xs"><thead><tr>{['Account', 'Category', 'Platform', 'Status'].map(label => <th key={label} className="px-4 py-2.5">{label}</th>)}</tr></thead><tbody>{pageRows.map(row => <tr key={row.id}><td className="px-4 py-3"><p className="font-semibold text-slate-800">{row.title}</p><p className="mt-1 text-[11px] text-slate-500">{row.user || '—'}</p></td><td className="px-4 py-3 text-slate-500">{row.category}</td><td className="px-4 py-3 capitalize text-slate-500">{row.platform || '—'}</td><td className="px-4 py-3"><Status tone={row.status === 'active' ? 'green' : 'amber'}>{row.status || 'Unknown'}</Status></td></tr>)}</tbody></table>{!total && <p className="p-6 text-center text-xs text-slate-400">{loading ? 'Loading accounts…' : 'No accounts yet'}</p>}</div>}</DashboardRows></section>}
  </section>;
}
