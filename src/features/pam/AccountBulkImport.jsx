import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Check, CheckCircle2, CircleHelp, Cloud, Database, Download, FileSpreadsheet, KeyRound, LoaderCircle, LockKeyhole, RefreshCw, Server, ShieldCheck, Upload, Globe } from "lucide-react";
import { adminAuthApi } from "../auth/adminAuthApi";

const ACCEPTED = ".csv,.xlsx,.json";
const TYPES = [
  ["database", "Database", "MySQL, MongoDB, PostgreSQL, SQL Server, Oracle", "platform · host · username · password", Database],
  ["server", "Server", "Linux, macOS or Windows · SSH / WinRM HTTPS", "os_type · host · auth_type · raw_secret", Server],
  ["api_credential", "API credential", "OAuth client, API key or service account", "credential_type · client_id · secret", KeyRound],
  ["web_account", "Website login", "Website URL, username and password", "website_url · username · password", Globe],
  ["cloud_application", "Cloud application", "Entra ID, AWS, Google Workspace, Key Vault", "provider · provider-specific credential fields", Cloud],
];

function StatusPill({ status }) {
  const style = status === "completed" ? "bg-emerald-50 text-emerald-700" : status === "failed" ? "bg-rose-50 text-rose-700" : status === "uploaded" ? "bg-slate-100 text-slate-600" : "bg-sky-50 text-sky-700";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${style}`}>{status}</span>;
}

export default function AccountBulkImport({ accessToken, onImportComplete }) {
  const [file, setFile] = useState(null);
  const [draft, setDraft] = useState(null);
  const [validation, setValidation] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const completedIds = useRef(new Set());
  const historyLoaded = useRef(false);

  const loadHistory = useCallback(async () => {
    try {
      const result = await adminAuthApi.listAccountImports(accessToken);
      const history = result.jobs || [];
      if (!historyLoaded.current) {
        for (const job of history) if (job.status === "completed") completedIds.current.add(job.id);
        historyLoaded.current = true;
      }
      setJobs(history);
      return history;
    } catch (cause) { setError(cause.message || "Could not load import history."); return []; }
  }, [accessToken]);

  useEffect(() => { loadHistory(); }, [loadHistory]);
  useEffect(() => {
    if (!jobs.some((job) => ["queued", "running"].includes(job.status))) return undefined;
    const timer = window.setInterval(loadHistory, 2500);
    return () => window.clearInterval(timer);
  }, [jobs, loadHistory]);

  useEffect(() => {
    for (const job of jobs) {
      if (job.status === "completed" && !completedIds.current.has(job.id)) {
        completedIds.current.add(job.id);
        onImportComplete?.();
      }
    }
  }, [jobs, onImportComplete]);

  async function inspect(selectedFile) {
    if (!selectedFile) return;
    setFile(selectedFile); setDraft(null); setValidation(null); setConfirmed(false); setError(""); setNotice(""); setBusy(true);
    try {
      const result = await adminAuthApi.uploadAccountImport(accessToken, selectedFile);
      setDraft(result.upload);
      setNotice("File uploaded securely. Secret values stay hidden in this preview.");
    } catch (cause) { setError(cause.message || "Could not read this file."); }
    finally { setBusy(false); }
  }

  async function validateAll() {
    if (!draft) return;
    setBusy(true); setError(""); setValidation(null); setConfirmed(false);
    try {
      const result = await adminAuthApi.validateAccountImport(accessToken, draft.id);
      setValidation(result.validation);
    } catch (cause) { setError(cause.message || "Could not validate the file."); }
    finally { setBusy(false); }
  }

  async function startImport() {
    if (!draft || !validation || !confirmed) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await adminAuthApi.startAccountImport(accessToken, draft.id);
      setDraft(null); setFile(null); setValidation(null); setConfirmed(false);
      setNotice("Import queued. Connection checks and secure storage are running in the background.");
      await loadHistory();
    } catch (cause) { setError(cause.message || "Could not start the import."); }
    finally { setBusy(false); }
  }

  return <div className="mt-6 space-y-5">
    <section className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-[#103d49] via-[#145766] to-[#1d7080] p-6 text-white shadow-lg shadow-[#123e49]/15 sm:p-7">
      <div className="pointer-events-none absolute -right-16 -top-28 -z-10 size-80 rounded-full border-[36px] border-white/[0.06]"/>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div><div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.16em] text-cyan-100"><ShieldCheck size={14}/> Secure bulk onboarding</div><h2 className="mt-3 text-2xl font-semibold tracking-tight">Import accounts from a file</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-cyan-50/80">Bring databases, servers, API keys, website logins and cloud credentials into your organization. Every supported connection is checked before it is saved.</p></div><button onClick={() => adminAuthApi.downloadAccountImportTemplate(accessToken).catch((cause) => setError(cause.message))} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#124b59] shadow-sm transition hover:bg-cyan-50"><Download size={16}/> Get CSV template</button></div>
      <div className="mt-5 flex flex-wrap gap-2">{["CSV", "Excel XLSX", "JSON"].map((format) => <span key={format} className="rounded-md border border-white/15 bg-white/[.08] px-2.5 py-1 text-xs font-medium text-cyan-50">{format}</span>)}<span className="rounded-md border border-white/15 bg-white/[.08] px-2.5 py-1 text-xs font-medium text-cyan-50">Up to 5 MiB</span></div>
    </section>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{TYPES.map(([id, title, detail, fields, Icon]) => <div key={id} className="rounded-xl border border-slate-200 bg-white p-4"><span className="grid size-9 place-items-center rounded-lg bg-[#e7f3f5] text-[#155968]"><Icon size={18}/></span><p className="mt-3 text-sm font-semibold text-slate-800">{title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p><p className="mt-2 border-t border-slate-100 pt-2 font-mono text-[10px] leading-4 text-slate-400">{fields}</p></div>)}</div>

    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(360px,.95fr)]">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e7f3f5] text-[#155968]"><FileSpreadsheet size={19}/></span><div><h3 className="font-semibold text-slate-900">Prepare your import</h3><p className="mt-1 text-sm leading-5 text-slate-500">Use one row per account and the <code className="rounded bg-slate-100 px-1">account_type</code> column to choose its type.</p></div></div>
        <div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); inspect(event.dataTransfer.files?.[0]); }} className={`mt-5 rounded-2xl border-2 border-dashed p-6 text-center transition sm:p-8 ${dragging ? "border-[#287987] bg-[#f0f9fa]" : "border-slate-300 bg-slate-50 hover:border-[#83b8c0]"}`}>
          <span className="mx-auto grid size-12 place-items-center rounded-xl bg-white text-[#155968] shadow-sm"><Upload size={21}/></span><p className="mt-3 text-sm font-semibold text-slate-800">{file?.name || "Drop your account file here"}</p><p className="mt-1 text-xs text-slate-500">Choose a file from your computer · CSV, XLSX or JSON</p><label className="mt-4 inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-[#287987] hover:text-[#155968]">Browse files<input type="file" accept={ACCEPTED} className="sr-only" onChange={(event) => inspect(event.target.files?.[0])}/></label>
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-600"><LockKeyhole size={15} className="mt-0.5 shrink-0 text-[#287987]"/><p>The uploaded file is encrypted in temporary private storage. Passwords, keys and secrets are never shown in previews or stored in import history. The source is removed after processing.</p></div>
        {draft && <div className="mt-5 border-t border-slate-100 pt-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h4 className="font-semibold text-slate-900">Review rows</h4><p className="mt-1 text-xs text-slate-500">{draft.totalRecords.toLocaleString()} accounts · showing up to 10 rows · credential values hidden</p></div><button disabled={busy} onClick={validateAll} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#b9dce1] px-3 text-sm font-semibold text-[#155968] hover:bg-[#f2fafb] disabled:opacity-50">{busy ? <LoaderCircle size={15} className="animate-spin"/> : <Check size={15}/>}Validate all rows</button></div>
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200"><table className="min-w-full text-left text-xs"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Row</th><th className="p-3">Account type</th><th className="p-3">Review</th></tr></thead><tbody>{(validation?.preview || draft.preview).map((row) => <tr key={row.rowNumber} className="border-t border-slate-100"><td className="p-3 tabular-nums text-slate-500">{row.rowNumber}</td><td className="p-3 capitalize">{(row.accountType || "Unknown").replaceAll("_", " ")}</td><td className={`p-3 ${row.ready === false ? "text-rose-700" : "text-emerald-700"}`}>{row.message}</td></tr>)}</tbody></table></div>
          {validation && <div className={`mt-3 flex items-start gap-2 rounded-xl border p-3 text-sm ${validation.needsAttention ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{validation.needsAttention ? <AlertCircle size={17} className="mt-0.5 shrink-0"/> : <CheckCircle2 size={17} className="mt-0.5 shrink-0"/>}<p><strong>{validation.structurallyValid} ready</strong> · {validation.needsAttention} need attention · {validation.total} total. Credential connections are checked while the job runs.</p></div>}
          <label className="mt-4 flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1"/><span>I reviewed this file and confirm it contains account credentials for my organization.</span></label>
          <button disabled={!validation || !confirmed || busy} onClick={startImport} className="mt-4 min-h-11 rounded-lg bg-[#155968] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#124b59] disabled:cursor-not-allowed disabled:opacity-45">{busy ? "Starting import…" : `Import ${draft.totalRecords.toLocaleString()} accounts`}</button>
        </div>}
        {notice && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}{error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between gap-3"><div><h3 className="font-semibold text-slate-900">Import activity</h3><p className="mt-1 text-sm text-slate-500">Track validation and account creation.</p></div><button onClick={loadHistory} aria-label="Refresh imports" className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"><RefreshCw size={16}/></button></div>
        <div className="mt-4 space-y-3">{jobs.map((job) => <article key={job.id} className="rounded-xl border border-slate-200 p-4"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500"><FileSpreadsheet size={17}/></span><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{job.originalFilename}</p><p className="mt-1 text-xs text-slate-500">{new Date(job.createdAt).toLocaleString()} · {job.totalRecords} rows</p></div></div><StatusPill status={job.status}/></div>
          {job.status !== "uploaded" && <><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#287987] transition-all" style={{ width: `${job.progress}%` }}/></div><p className="mt-2 text-xs text-slate-600">{job.progress}% · {job.successfulRecords} added · {job.failedRecords} failed · {job.skippedRecords} skipped</p>{job.errorMessage && <p className="mt-2 text-xs text-amber-800">{job.errorMessage}</p>}</>}
          <div className="mt-3 flex flex-wrap gap-4">{["completed", "failed"].includes(job.status) && <button onClick={() => adminAuthApi.downloadAccountImportErrors(accessToken, job.id).catch((cause) => setError(cause.message))} className="text-xs font-semibold text-[#155968] underline underline-offset-2">Download row report</button>}{(job.status === "failed" || (job.status === "completed" && job.failedRecords > 0)) && <button onClick={async () => { try { await adminAuthApi.retryAccountImport(accessToken, job.id); setNotice("Retry queued for the rows that need attention."); await loadHistory(); } catch (cause) { setError(cause.message); } }} className="text-xs font-semibold text-[#155968] underline underline-offset-2">Retry failed rows</button>}</div>
        </article>)}{!jobs.length && <div className="rounded-xl border border-dashed border-slate-200 px-4 py-9 text-center"><CircleHelp className="mx-auto text-slate-300" size={24}/><p className="mt-3 text-sm font-medium text-slate-700">No account imports yet</p><p className="mt-1 text-xs text-slate-500">Choose a file to begin a secure bulk import.</p></div>}</div>
      </section>
    </div>
  </div>;
}
