import { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Columns3, ShieldCheck, X } from 'lucide-react';
import { primary, secondary, Status } from './UserUi';

const fields = [
  ['username', true, '2–120 characters. Starts with a letter or number; letters, numbers, . _ @ - allowed.'],
  ['personal_email', true, 'Valid personal email, up to 254 characters. Legacy email column is accepted.'],
  ['display_name', true, 'Full name, 1–120 characters.'],
  ['first_name', false, 'Up to 80 characters.'], ['last_name', false, 'Up to 80 characters.'],
  ['company_email', false, 'Valid company email, up to 254 characters.'],
  ['phone', false, '7–40 characters: digits, spaces, +, parentheses, dots or hyphens.'],
  ['department', false, 'Up to 120 characters.'], ['location', false, 'Up to 180 characters.'],
  ['job_title', false, 'Up to 120 characters.'], ['employee_id', false, 'Up to 80 characters. Use text cells to keep leading zeros.'],
  ['time_zone', false, 'Valid time zone, e.g. Asia/Kolkata. Defaults to UTC.'],
  ['role', false, 'user, auditor, account_manager, admin or super_admin. Defaults to user. Display labels are also accepted.'],
  ['notes', false, 'Up to 2,000 characters.'],
];
const columnNames = { email: 'personal_email', displayName: 'display_name', firstName: 'first_name', lastName: 'last_name', companyEmail: 'company_email', jobTitle: 'job_title', employeeId: 'employee_id', timeZone: 'time_zone' };
export function Modal({ title, subtitle, children, onClose, footer }) {
  const ref = useRef(null), id = useId();
  useEffect(() => {
    const dialog = ref.current; const previousOverflow = document.body.style.overflow;
    dialog.showModal(); document.body.style.overflow = 'hidden';
    return () => { dialog.close(); document.body.style.overflow = previousOverflow; };
  }, []);
  return <dialog ref={ref} aria-labelledby={id} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }} className="users-import-dialog rounded-2xl border border-slate-200 bg-white p-0 text-slate-800 shadow-2xl"><div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5"><div><h2 id={id} className="text-lg font-semibold tracking-tight">{title}</h2>{subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}</div><button type="button" autoFocus aria-label="Close dialog" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-[#155968]" onClick={onClose}><X size={18}/></button></div><div className="users-import-dialog-body p-6">{children}</div><div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-4">{footer || <button className={primary} onClick={onClose}>Done</button>}</div></dialog>;
}
export function FieldGuide({ onClose }) {
  return <Modal title="File column guide" subtitle="3 required columns · 11 optional columns" onClose={onClose}>
    <div className="mb-4 flex flex-wrap gap-2"><Status tone="green">CSV / XLSX / JSON</Status><Status>1,000 rows max</Status><Status>2 MB max</Status></div>
    <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[480px] text-left text-xs"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Column</th><th className="p-3">Requirement</th><th className="p-3">Validation</th></tr></thead><tbody>{fields.map(([name, required, rule]) => <tr key={name} className="border-t border-slate-100"><td className="p-3 font-mono text-[11px] font-medium text-[#155968]">{name}</td><td className="p-3"><Status tone={required ? 'green' : 'neutral'}>{required ? 'Required' : 'Optional'}</Status></td><td className="p-3 leading-5 text-slate-600">{rule}</td></tr>)}</tbody></table></div>
    <p className="mt-4 flex items-start gap-2 rounded-lg bg-teal-50 p-3 text-xs leading-5 text-[#155968]"><ShieldCheck size={16} className="mt-0.5 shrink-0"/>Passwords, organization IDs, creator IDs and MFA fields are not accepted. Blank optional cells use defaults. Legacy domain columns remain supported.</p>
  </Modal>;
}
function issues(row) {
  if (row.duplicate) return [{ field: 'Identity', message: 'Username, personal email or company email is repeated in the file or already exists. This row will be skipped.' }];
  if (row.fieldErrors?.length) return row.fieldErrors.map(issue => ({ field: columnNames[issue.field] || issue.field, message: issue.field === 'role' ? 'Choose User, Auditor, Account Manager, Administrator or Super Administrator. Use account_manager for Account Manager; manager is not accepted.' : issue.message }));
  return row.errors.map(message => ({ field: 'Row', message }));
}
export function RowIssues({ row, onClose }) {
  return <Modal title={`Row ${row.rowNumber} · Validation details`} subtitle={row.profile.username || 'Unnamed user'} onClose={onClose}>
    <div className="space-y-3">{issues(row).map((issue, index) => <div key={index} className="rounded-xl border border-rose-100 bg-rose-50/60 p-4"><p className="flex items-center gap-2 text-xs font-semibold text-rose-800"><AlertCircle size={15}/>{issue.field}</p><p className="mt-2 text-sm leading-6 text-slate-700">{issue.message}</p></div>)}</div><p className="mt-4 text-xs text-slate-500">Correct the source file and upload it again. Existing users are never overwritten.</p>
  </Modal>;
}
export function ValidationResults({ preview, onClose }) {
  const invalid = preview.rows.filter(row => !row.valid), duplicates = preview.rows.filter(row => row.duplicate), ready = preview.rows.filter(row => row.valid && !row.duplicate);
  const problems = preview.rows.filter(row => !row.valid || row.duplicate);
  const [page, setPage] = useState(1);
  return <Modal title={problems.length ? 'Validation needs review' : 'File validated'} subtitle="No users have been created yet." onClose={onClose} footer={<button className={primary} onClick={onClose}>{ready.length ? 'Review & select users' : 'Back to upload'}</button>}>
    <div className="grid grid-cols-3 gap-3">{[[ready.length, 'Ready', 'bg-emerald-50 text-emerald-800'], [invalid.length, 'Invalid', 'bg-rose-50 text-rose-800'], [duplicates.length, 'Duplicates', 'bg-amber-50 text-amber-800']].map(([count, label, color]) => <div key={label} className={'rounded-xl p-4 ' + color}><p className="text-2xl font-semibold">{count}</p><p className="mt-1 text-xs font-medium">{label}</p></div>)}</div>
    {problems.length ? <><p className="my-4 text-xs leading-5 text-slate-500">Import ready rows, or correct the listed columns and upload again. Invalid and duplicate rows cannot be selected.</p><div className="max-h-72 space-y-2 overflow-y-auto">{problems.slice((page - 1) * 20, page * 20).map(row => <div key={row.id} className="rounded-lg border border-slate-200 p-3"><p className="text-xs font-semibold text-slate-800">Row {row.rowNumber}<span className="ml-2 font-normal text-slate-400">{row.profile.username || 'Missing username'}</span></p>{issues(row).map((issue, index) => <p key={index} className="mt-1.5 text-xs leading-5 text-slate-600"><span className="font-mono text-[11px] text-rose-700">{issue.field}</span> — {issue.message}</p>)}</div>)}</div>{problems.length > 20 && <div className="mt-3 flex items-center justify-between"><button className={secondary} disabled={page === 1} onClick={() => setPage(n => n - 1)}>Previous</button><span className="text-xs text-slate-500">{page} / {Math.ceil(problems.length / 20)}</span><button className={secondary} disabled={page * 20 >= problems.length} onClick={() => setPage(n => n + 1)}>Next</button></div>}</> : <p className="mt-5 flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 size={18}/> All rows passed validation. Select users to import.</p>}
  </Modal>;
}
export function UploadError({ error, onClose, onGuide }) {
  const details = error.details;
  const fileError = typeof error === 'string' || [400, 413, 415].includes(error.status);
  return <Modal title={fileError ? 'Upload needs attention' : 'Action could not be completed'} subtitle="Review the message below before retrying." onClose={onClose} footer={<>{fileError && <button className={secondary} onClick={onGuide}><Columns3 size={14}/> Column guide</button>}<button className={primary} onClick={onClose}>Back to upload</button></>}>
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4"><AlertCircle size={20} className="shrink-0 text-rose-600"/><p className="text-sm leading-6 text-rose-800">{error.message || String(error)}</p></div>
    {details && <div className="mt-4 space-y-3">{[['missing', 'Missing required columns'], ['unsupported', 'Unsupported columns'], ['repeated', 'Repeated columns']].map(([key, label]) => details[key]?.length ? <div key={key}><p className="text-xs font-semibold text-slate-600">{label}</p><div className="mt-2 flex flex-wrap gap-2">{details[key].map((field, index) => <code key={index} className="rounded-md bg-slate-100 px-2 py-1 text-xs text-rose-700">{field}</code>)}</div></div> : null)}</div>}
    <p className="mt-4 text-xs text-slate-500">{fileError ? 'Use the template headers exactly. Correct the file, then validate again.' : 'Check your connection, access and import history before retrying.'}</p>{error.requestId && <p className="mt-3 break-all font-mono text-[10px] text-slate-400">Reference: {error.requestId}</p>}
  </Modal>;
}
