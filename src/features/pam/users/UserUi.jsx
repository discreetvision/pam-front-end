export const secondary = 'users-button inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
export const primary = `${secondary} !border-[#155968] !bg-[#155968] !text-white hover:!bg-[#104957]`;
export function Field({ label, children, ...props }) {
  return <label className="block text-xs font-semibold text-slate-600">{label}{children || <input {...props} className="auth-input mt-2 text-sm"/>}</label>;
}
export function Status({ children, tone = 'neutral' }) {
  const colors = { neutral: 'bg-slate-100 text-slate-600', green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700', red: 'bg-rose-50 text-rose-700' };
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-medium ${colors[tone]}`}><span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-70"/>{children}</span>;
}
