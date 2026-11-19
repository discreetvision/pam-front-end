import './dashboard-charts.css';

const palette = ['#287f72', '#6787dc', '#bc83bd', '#e4ae57', '#63b6c3'];
const statusColors = ['#007b70', '#4869af', '#ab671b', '#855487', '#626b7b'];

export function Distribution({ rows, variant = 'ring', totalLabel }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  let start = 0;
  const slices = rows.map((row, index) => {
    const width = total ? row.count / total * 100 : 0;
    const color = row.color || statusColors[index % statusColors.length];
    const slice = { ...row, width, color, start };
    start += width;
    return slice;
  });
  const gradient = slices.filter(slice => slice.width).map(slice =>
    `${slice.color} ${slice.start}% ${slice.start + slice.width}%`,
  ).join(', ');
  return (
    <figure className={'pam-distribution pam-distribution-' + variant}>
      {variant === 'ring' ? (
        <div style={total ? { backgroundImage: `conic-gradient(${gradient})` } : undefined}>
          <div><strong>{total}</strong><span>{totalLabel}</span></div>
        </div>
      ) : (
        <div className="pam-distribution-track" aria-hidden="true">
          {slices.filter(slice => slice.width).map(slice => <span key={slice.label} style={{width: slice.width + '%', backgroundColor: slice.color}}/>)}
        </div>
      )}
      <ul className="pam-distribution-legend" aria-label={totalLabel}>
        {slices.map(slice => <li key={slice.label}><i aria-hidden="true" style={{backgroundColor: slice.color}}/><span>{slice.label}</span><strong>{slice.count}</strong></li>)}
      </ul>
    </figure>
  );
}
export function Gauge({ value, total, label, color = '#287f72' }) {
  const percent = total ? Math.round(value / total * 100) : 0;
  return <div className="mx-auto w-56 max-w-full"><svg viewBox="0 0 200 125" role="img" aria-label={`${label}: ${value} of ${total}`}><path d="M25 100 A75 75 0 0 1 175 100" fill="none" stroke="#edf1f5" strokeWidth="16" strokeLinecap="round"/><path d="M25 100 A75 75 0 0 1 175 100" fill="none" stroke={color} strokeWidth="16" strokeLinecap={value ? 'round' : 'butt'} pathLength="100" strokeDasharray={`${percent} 100`}/><text x="100" y="88" textAnchor="middle" fill="#173b3a" fontSize="32" fontWeight="600">{percent}%</text><text x="100" y="109" textAnchor="middle" fill="#85909f" fontSize="10">{label}</text></svg></div>;
}
export function Lollipops({ rows }) {
  const max = Math.max(1, ...rows.map(row => row.count));
  return <div className="space-y-4 pt-5">{rows.map((row, index) => <div key={row.label}><div className="mb-2 flex justify-between gap-2 text-[11px]"><span className="capitalize text-slate-500">{row.label}</span><strong className="font-semibold text-slate-800">{row.count}</strong></div><div className="h-1 rounded-full bg-slate-100"><div className="relative h-full rounded-full" style={{ width: `${row.count / max * 100}%`, background: palette[index % 5] }}>{row.count > 0 && <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-white shadow-sm" style={{ background: palette[index % 5] }}/>}</div></div></div>)}</div>;
}
export function Columns({ rows }) {
  const max = Math.max(1, ...rows.map(row => row.count));
  return <div className="mt-5 flex h-44 items-end gap-3 border-b border-slate-100 px-2 pb-5" role="img" aria-label={rows.map(row => `${row.label}: ${row.count}`).join(', ')}>{rows.map((row, index) => <div key={row.label} className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"><span className="text-xs font-semibold text-slate-700">{row.count}</span><div className="w-full max-w-12 rounded-t-lg" style={{ height: `${row.count / max * 75}%`, background: `linear-gradient(180deg, ${palette[index % 5]}, ${palette[index % 5]}88)` }}/><span className="absolute -bottom-5 w-full truncate text-center text-[9px] text-slate-500">{row.label}</span></div>)}</div>;
}
export function Mosaic({ rows, total }) {
  return <div className="mt-5 grid grid-cols-2 gap-2">{rows.map((row, index) => <div key={row.label} className="rounded-xl border p-3" style={{ borderColor: palette[index % 5] + '35', background: palette[index % 5] + '0c' }}><span className="text-[10px] text-slate-500">{row.label}</span><span className="mt-1 block text-2xl font-semibold tracking-tight" style={{ color: palette[index % 5] }}>{row.count}</span><div className="mt-2 flex items-center gap-2"><span className="h-1 flex-1 overflow-hidden rounded-full bg-white"><span className="block h-full rounded-full" style={{ width: `${total ? row.count / total * 100 : 0}%`, background: palette[index % 5] }}/></span><span className="text-[9px] text-slate-400">{total ? Math.round(row.count / total * 100) : 0}%</span></div></div>)}</div>;
}
export function ChartCard({ title, subtitle, children }) {
  return <section className="dashboard-chart rounded-2xl border border-slate-200/80 bg-white p-5"><h3 className="text-sm font-semibold text-slate-800">{title}</h3><p className="mt-1 text-[10px] text-slate-400">{subtitle}</p>{children}</section>;
}
export function ChartEmpty({ loading }) { return <p className="grid min-h-44 place-items-center text-xs text-slate-400">{loading ? 'Loading chart…' : 'No records yet'}</p>; }
