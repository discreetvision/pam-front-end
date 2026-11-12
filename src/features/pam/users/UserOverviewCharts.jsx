import { ChartCard, ChartEmpty, Gauge, Lollipops, Mosaic } from '../DashboardCharts';
const types = [['user', 'User'], ['auditor', 'Auditor'], ['account_manager', 'Account Manager'], ['admin', 'Administrator'], ['super_admin', 'Super Administrator']];
const sources = [['local', 'Local'], ['active_directory', 'Active Directory'], ['entra_id', 'Entra ID'], ['google_workspace', 'Google']];
export default function UserOverviewCharts({ data, loading }) {
  const total = data ? Object.values(data.counts).reduce((sum, count) => sum + count, 0) : 0;
  return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
    <ChartCard title="User readiness" subtitle="Active records / all user records">{!total ? <ChartEmpty loading={!data && loading}/> : <div className="pt-5"><Gauge value={data.counts.active || 0} total={total} label="Active users"/><div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 text-center">{[['Active', data.counts.active || 0], ['Pending', data.counts.pending_activation || 0], ['Suspended', data.counts.suspended || 0]].map(([label, value]) => <div key={label}><strong className="text-lg font-semibold text-slate-700">{value}</strong><p className="mt-1 text-[10px] text-slate-400">{label}</p></div>)}</div></div>}</ChartCard>
    <ChartCard title="User types" subtitle="Distribution across five PAM user types">{!total ? <ChartEmpty loading={!data && loading}/> : <Lollipops rows={types.map(([key, label]) => ({ label, count: data.roles[key] || 0 }))}/>}</ChartCard>
    <ChartCard title="Identity sources" subtitle="Where your user records originate">{!total ? <ChartEmpty loading={!data && loading}/> : <Mosaic total={total} rows={sources.map(([key, label]) => ({ label, count: data.sources[key] || 0 }))}/>}</ChartCard>
  </div>;
}
