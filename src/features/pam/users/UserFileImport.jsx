import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, FileUp, History, LoaderCircle, RefreshCw } from 'lucide-react';
import { FieldGuide, ValidationResults, UploadError } from './UserImportDialogs';
import { userApi } from './userApi';
import UserImportPreview, { primary, secondary, Status } from './UserImportPreview';

const MAX_BYTES = 2 * 1024 * 1024;
function download({ content, filename }) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function UserFileImport({ accessToken, onUsersChanged }) {
  const [file, setFile] = useState(null), [preview, setPreview] = useState(null), [result, setResult] = useState(null);
  const [error, setError] = useState(''), [phase, setPhase] = useState(''), [history, setHistory] = useState([]), [historyError, setHistoryError] = useState(''), [revision, setRevision] = useState(0), [confirmation, setConfirmation] = useState(null);
  const [dialog, setDialog] = useState(null);
  const input = useRef(null);
  const busy = Boolean(phase);
  const api = (path, method, body) => userApi(accessToken, path, method, body);
  useEffect(() => {
    let active = true;
    api('/imports').then(data => { if (active) { setHistory(data.imports); setHistoryError(''); } }).catch(err => { if (active) setHistoryError(err.message); });
    return () => { active = false; };
  }, [accessToken, revision]);
  async function run(label, work) {
    setPhase(label); setError('');
    try { await work(); }
    catch (err) { setError(err); setDialog('error'); }
    finally { setPhase(''); setRevision(n => n + 1); }
  }
  function choose(next) {
    setPreview(null); setResult(null); setConfirmation(null); setError('');
    if (!next) { setFile(null); return; }
    const message = !/\.(csv|xlsx|json)$/i.test(next.name) ? 'Choose CSV, XLSX or JSON.' : next.size > MAX_BYTES ? 'File must be 2 MB or smaller.' : next.size === 0 ? 'The file is empty.' : '';
    setError(message); setDialog(message ? 'error' : 'guide'); setFile(message ? null : next);
  }
  function upload(event) {
    event.preventDefault(); if (!file || busy) return;
    run('Uploading and validating…', async () => {
      const body = new FormData(); body.append('file', file);
      const data = await api('/imports/preview', 'POST', body); setPreview(data.preview); setResult(null); setDialog('validation');
    });
  }
  async function commit() {
    const selection = confirmation; setConfirmation(null);
    await run('Importing selected users…', async () => {
      const data = await api(`/imports/${selection.batchId}/commit`, 'POST', { rowIds: selection.rowIds });
      setResult({ ...data.result, batchId: selection.batchId }); setPreview(null); setFile(null); if (input.current) input.current.value = '';
      // Import success remains visible even if refreshing the inventory fails.
      if (onUsersChanged) await onUsersChanged().catch(() => {});
    });
  }
  return <div className="space-y-4">
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 font-semibold text-slate-900"><FileUp size={18} className="text-[#155968]"/> Import users</h2><p className="mt-1 text-xs text-slate-500">CSV, XLSX or JSON · 1,000 rows · 2 MB</p></div><button className={secondary} disabled={busy} onClick={() => run('Preparing template…', async () => download(await api('/template')))}><Download size={14}/> Template</button></div>
      <form onSubmit={upload} className="mt-4 space-y-3">
        <label className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 p-6 text-center focus-within:border-[#155968]"><FileUp size={26} className="text-[#155968]"/><span className="text-sm font-semibold text-slate-700">{file?.name || 'Choose a user file'}</span><span className="text-[11px] text-slate-500">Required: username, personal_email, display_name</span><input ref={input} aria-label="User import file" type="file" disabled={busy} accept=".csv,.xlsx,.json" onChange={e => choose(e.target.files?.[0])} className="max-w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold file:text-[#155968]"/></label>
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-[11px] text-slate-500">No passwords. Imported users await activation.</p><button className={primary} disabled={busy || !file}>{busy ? <LoaderCircle size={14} className="animate-spin"/> : <CheckCircle2 size={14}/>} Validate & preview</button></div>
      </form>
      <button type="button" className="mt-4 inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-[#155968] hover:bg-teal-100" onClick={() => setDialog('guide')}>Required & optional columns <span aria-hidden="true">&#8599;</span></button>
    </section>
    {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error.message || error}<button type="button" className="ml-3 font-semibold underline" onClick={() => setDialog('error')}>View details</button></p>}
    {busy && <p role="status" className="flex items-center gap-2 text-xs text-[#155968]"><LoaderCircle size={15} className="animate-spin"/>{phase}</p>}
    {preview && <UserImportPreview key={preview.id} preview={preview} busy={busy} onValidation={() => setDialog('validation')} onImport={(batchId, rowIds) => setConfirmation({ batchId, rowIds })} onReport={() => run('Preparing report…', async () => download(await api(`/imports/${preview.id}/report`)))} onDismiss={() => run('Discarding preview…', async () => { await api(`/imports/${preview.id}`, 'DELETE'); setPreview(null); })}/>}
    {result && <section role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-emerald-900">{result.imported} users imported</h3><p className="mt-1 text-xs text-emerald-800">{result.duplicates} duplicates skipped · Set temporary passwords in All users.</p></div><button className={secondary} disabled={busy} onClick={() => run('Preparing report…', async () => download(await api(`/imports/${result.batchId}/report`)))}><Download size={14}/> Row report</button></div></section>}
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="flex items-center justify-between p-4"><h2 className="flex items-center gap-2 font-semibold text-slate-900"><History size={16}/> Import history</h2><button aria-label="Refresh import history" className={secondary} disabled={busy} onClick={() => setRevision(n => n + 1)}><RefreshCw size={14}/></button></div>{historyError && <p role="alert" className="px-4 pb-3 text-xs text-rose-700">{historyError}</p>}<div className="overflow-x-auto"><table className="w-full min-w-[550px] text-left text-xs"><thead><tr>{['Created', 'Status', 'Result', 'Actions'].map(label => <th className="px-4 py-3" key={label}>{label}</th>)}</tr></thead><tbody>{history.map(item => {
      const cancelled = item.result?.cancelled, expired = new Date(item.expiresAt) <= new Date(), completed = Boolean(item.consumedAt), pending = !completed && !expired && !cancelled;
      return <tr key={item.id}><td className="px-4 py-3 text-slate-600">{new Date(item.createdAt).toLocaleString()}</td><td className="px-4 py-3"><Status tone={completed ? 'green' : pending ? 'neutral' : 'amber'}>{cancelled ? 'Discarded' : completed ? 'Completed' : expired ? 'Expired' : 'Preview'}</Status></td><td className="px-4 py-3 text-slate-500">{completed ? `${item.result?.imported || 0} imported` : 'Not imported'}</td><td className="px-4 py-3"><div className="flex gap-2">{pending && <button className={secondary} disabled={busy} onClick={() => run('Opening preview…', async () => { setPreview((await api(`/imports/${item.id}`)).preview); setResult(null); })}>Review</button>}{(completed || pending) && <button className={secondary} disabled={busy} onClick={() => run('Preparing report…', async () => download(await api(`/imports/${item.id}/report`)))}>Report</button>}</div></td></tr>;
    })}</tbody></table>{!history.length && !historyError && <p className="p-6 text-center text-xs text-slate-400">No file imports yet</p>}</div></section>
    {dialog === 'guide' && <FieldGuide onClose={() => setDialog(null)}/>}
    {dialog === 'validation' && preview && <ValidationResults preview={preview} onClose={() => setDialog(null)}/>}
    {dialog === 'error' && error && <UploadError error={error} onClose={() => setDialog(null)} onGuide={() => setDialog('guide')}/>}
    {confirmation && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"><div role="dialog" aria-modal="true" aria-labelledby="confirm-user-import" className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"><h2 id="confirm-user-import" className="font-semibold">Import {confirmation.rowIds.length} users?</h2><p className="my-4 text-sm text-slate-500">Users will be created pending activation. Existing users are kept.</p><div className="flex justify-end gap-2"><button className={secondary} onClick={() => setConfirmation(null)}>Cancel</button><button className={primary} onClick={commit}>Import users</button></div></div></div>}
  </div>;
}
