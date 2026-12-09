import { ChartCard, ChartEmpty, Columns, Gauge, Lollipops } from '../admin/DashboardCharts';
export default function AccountCharts({ total, counts, platforms, active, loading }) {
  const categories = [['Database', 'Database'], ['Server', 'Server'], ['API credential', 'API'], ['Web account', 'Web'], ['Cloud application', 'Cloud']];
  return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
    <ChartCard title="Account landscape" subtitle="Saved accounts by category">{!total ? <ChartEmpty loading={loading}/> : <Columns rows={categories.map(([key, label]) => ({ label, count: counts[key] || 0 }))}/>}</ChartCard>
    <ChartCard title="Platform mix" subtitle="Leading platforms in your inventory">{!total ? <ChartEmpty loading={loading}/> : <Lollipops rows={platforms.map(([label, count]) => ({ label, count }))}/>}</ChartCard>
    <ChartCard title="Account availability" subtitle="Active records / all saved accounts">{!total ? <ChartEmpty loading={loading}/> : <div className="pt-5"><Gauge value={active} total={total} label="Active accounts" color="#6787dc"/><div className="mt-4 flex justify-center gap-6 text-xs"><span className="text-slate-500"><strong className="mr-1 text-[#287f72]">{active}</strong>Active</span><span className="text-slate-500"><strong className="mr-1 text-amber-600">{total - active}</strong>Other statuses</span></div></div>}</ChartCard>
  </div>;
}
