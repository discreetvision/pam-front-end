import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Users } from 'lucide-react';

import { primary, secondary } from './UserUi';
export { Field, primary, secondary, Status } from './UserUi';
import { RowIssues } from './UserImportDialogs';

export default function UserImportPreview({ compact = false, preview, busy, onImport, onDismiss, onReport, onValidation }) {
  const ready = preview.rows.filter(r => r.valid && !r.duplicate);
  const [selected, setSelected] = useState(() => preview.source === 'file' ? ready.map(row => row.id) : []), [page, setPage] = useState(1);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const fileImport = preview.source === 'file';
  const expired = now >= new Date(preview.expiresAt).getTime();
  const [issueRow, setIssueRow] = useState(null), [filter, setFilter] = useState('all');
  const pageSize = compact ? 10 : 25;
  const filteredRows = filter === 'ready' ? ready : filter === 'selected' ? ready.filter(row => selected.includes(row.id)) : filter === 'issues' ? preview.rows.filter(row => !row.valid || row.duplicate) : preview.rows;
  const visible = filteredRows.slice((page - 1) * pageSize, page * pageSize);
  const pages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  useEffect(() => { if (page > pages) setPage(pages); }, [pages, page]);
  return <section className="directory-preview mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5">
      <div><h3 className="flex items-center gap-2 font-semibold text-slate-900"><Users size={18}/> Review users before import</h3>{!compact && <p className="mt-2 text-xs text-slate-500">{ready.length} ready · {preview.rows.filter(r => r.duplicate).length} duplicates · {preview.rows.filter(r => !r.valid).length} with issues</p>}</div>
      <div className="flex flex-wrap gap-2">{onValidation && <button disabled={busy} onClick={onValidation} className={secondary}>Validation summary</button>}{onReport && <button disabled={busy} onClick={onReport} className={secondary}>Row report</button>}<button disabled={busy} onClick={onDismiss} className={secondary}>Discard preview</button></div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50/60 px-5 py-3">
      <label className="flex items-center gap-2 text-xs font-medium text-slate-600"><input type="checkbox" disabled={busy || expired || !ready.length} checked={ready.length > 0 && selected.length === ready.length} onChange={e => setSelected(e.target.checked ? ready.map(r => r.id) : [])}/> Select all ready users</label>
      <p className="text-xs text-slate-500">{selected.length} selected · Preview expires {new Date(preview.expiresAt).toLocaleTimeString()}</p>
      {fileImport && <button className={primary} disabled={busy || expired || !selected.length} onClick={() => onImport(preview.id, selected)}>Set temporary passwords</button>}
    </div>
    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3">{(compact ? ['all', 'ready', 'issues', 'selected'] : ['all', 'issues']).map(value => <button key={value} aria-pressed={filter === value} className={filter === value ? primary : secondary} onClick={() => { setFilter(value); setPage(1); }}>{compact ? ({all: 'All (' + preview.rows.length + ')', ready: 'Ready (' + ready.length + ')', issues: 'Issues (' + (preview.rows.length - ready.length) + ')', selected: 'Selected (' + selected.length + ')'})[value] : value === 'all' ? 'All rows' : 'Only issues'}</button>)}</div>
    {expired && <p role="alert" className="bg-amber-50 px-5 py-3 text-xs text-amber-800">{fileImport ? 'Preview expired. Upload the file again.' : 'Preview expired. Run the directory search again.'}</p>}
    <div className="overflow-x-auto"><table className="w-full min-w-[670px] text-left text-xs"><thead className="border-y border-slate-100 bg-slate-50 text-slate-500"><tr><th className="p-3">Row / select</th><th className="p-3">User</th><th className="p-3">Username / type</th><th className="p-3">Department / location</th><th className="p-3">Validation</th></tr></thead><tbody>{visible.map(row => <tr key={row.id} data-picked={selected.includes(row.id)} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
      <td className="p-3"><span className="mr-2 font-mono text-[10px] text-slate-400">{row.rowNumber}</span><input aria-label={`Select row ${row.rowNumber}`} type="checkbox" disabled={busy || expired || !row.valid || row.duplicate} checked={selected.includes(row.id)} onChange={e => setSelected(ids => e.target.checked ? [...ids, row.id] : ids.filter(id => id !== row.id))}/></td>
      <td className="p-3"><p className="font-semibold text-slate-800">{row.profile.displayName || 'Missing name'}</p><p className="mt-1 text-slate-500">{row.profile.email || 'Missing email'}</p></td>
      <td className="p-3 text-slate-600">{row.profile.username || '-'}<span className="mt-1 block text-[10px] text-slate-400">{row.profile.role || 'user'}</span></td><td className="p-3 text-slate-500">{row.profile.department || '—'}<span className="mt-1 block">{row.profile.location || '—'}</span></td>
      <td className="max-w-xs p-3">{row.valid && !row.duplicate ? <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 size={14}/> Ready</span> : <button type="button" aria-label={'View validation for row '+row.rowNumber} onClick={() => setIssueRow(row)} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-100 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"><AlertCircle size={14}/>{row.duplicate ? 'Duplicate' : (row.fieldErrors?.length || row.errors.length)+' field issues'}<span className="ml-1 underline underline-offset-2">View</span></button>}</td>
    </tr>)}</tbody></table>{!filteredRows.length && <p className="p-10 text-center text-sm text-slate-500">No rows match this filter.</p>}</div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4"><div className="flex items-center gap-2"><button disabled={page === 1} onClick={() => setPage(p => p - 1)} className={secondary}>Previous</button><span className="text-xs text-slate-500">{page} / {Math.max(1, Math.ceil(filteredRows.length / pageSize))}</span><button disabled={page * pageSize >= filteredRows.length} onClick={() => setPage(p => p + 1)} className={secondary}>Next</button></div>{!fileImport && <button className={primary} disabled={busy || expired || !selected.length} onClick={() => onImport(preview.id, selected)}>{busy ? 'Importing…' : `Import ${selected.length || ''} selected users`}</button>}</div>
    <p className="border-t border-slate-100 bg-slate-50 px-5 py-3 text-xs leading-5 text-slate-500">{preview.source === 'file' ? 'Set temporary passwords in the next step. MFA is required at sign-in.' : 'Imported users retain their directory source. Directory sign-in requires separate configuration.'}</p>
    {issueRow && <RowIssues row={issueRow} onClose={() => setIssueRow(null)}/>}
  </section>;
}
