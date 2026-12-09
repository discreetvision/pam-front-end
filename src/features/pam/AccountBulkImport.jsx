import { useCallback, useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, RefreshCw, Upload } from "lucide-react";
import { adminAuthApi } from "../auth/adminAuthApi";
import { accountImportColumns, getAccountImportColumns, makeAccountImportTemplate } from "./accountImportColumns.mjs";

const panel = "rounded-xl border border-slate-200 bg-white p-5";
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:border-[#155968] hover:text-[#155968] disabled:opacity-50";
const link = "text-sm font-semibold text-[#155968] underline underline-offset-2 disabled:opacity-50";

function ColumnList({ title, columns }) {
  return <div>
    <h4 className="mb-2 text-sm font-semibold text-slate-800">{title}</h4>
    <ul className="flex flex-wrap gap-1.5">
      {columns.map(column => <li key={column} className="rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">{column}</li>)}
    </ul>
  </div>;
}

function ColumnGuide() {
  const [type, setType] = useState("database");
  const [provider, setProvider] = useState("microsoft_entra");
  const providers = accountImportColumns[type].providers;
  const { required, conditional, optional, help } = getAccountImportColumns(type, provider);

  function downloadTemplate() {
    const blob = new Blob([makeAccountImportTemplate(type, provider)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const download = document.createElement("a");
    download.href = url;
    download.download = `pam-accounts-${providers ? provider : type}.csv`;
    download.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section className={panel} aria-labelledby="account-import-columns">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 id="account-import-columns" className="font-semibold text-slate-900">File columns</h3>
        <p className="mt-1 text-sm text-slate-600">Use one row per account. A file can include multiple account types.</p>
      </div>
      <button type="button" onClick={downloadTemplate} className={button}><Download size={16} /> Download CSV template</button>
    </div>
    <div className="my-4 grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium text-slate-800">Account type
        <select className="auth-input mt-1" value={type} onChange={event => setType(event.target.value)}>
          {Object.entries(accountImportColumns).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
        </select>
      </label>
      {providers && <label className="text-sm font-medium text-slate-800">Cloud provider
        <select className="auth-input mt-1" value={provider} onChange={event => setProvider(event.target.value)}>
          {Object.entries(providers).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
        </select>
      </label>}
    </div>
    <p className="mb-4 text-sm text-slate-600">
      Set <code>account_type</code> to <code className="font-semibold">{type}</code>.
      {providers && <> Set <code>provider</code> to <code className="font-semibold">{provider}</code>.</>}
    </p>
    <div className="grid gap-4 sm:grid-cols-2">
      <ColumnList title="Required columns" columns={required} />
      <ColumnList title="Optional columns" columns={optional} />
    </div>
    {Object.keys(conditional).length > 0 && <div className="mt-4">
      <h4 className="text-sm font-semibold text-slate-800">Required in some cases</h4>
      <dl className="mt-2 space-y-2 text-sm text-slate-600">
        {Object.entries(conditional).map(([column, detail]) => <div key={column} className="flex flex-wrap gap-x-2">
          <dt className="font-mono text-xs font-semibold leading-5 text-slate-800">{column}</dt><dd>{detail}</dd>
        </div>)}
      </dl>
    </div>}
    {help.length > 0 && <details className="mt-4 border-t border-slate-200 pt-3 text-sm text-slate-600">
      <summary className="cursor-pointer font-semibold text-[#155968]">Accepted values and defaults</summary>
      <ul className="mt-2 list-disc space-y-2 pl-5">{help.map(detail => <li key={detail}>{detail}</li>)}</ul>
    </details>}
  </section>;
}

function ImportHistory({ jobs, onRefresh, onReport, onRetry, busy }) {
  return <section className={panel} aria-labelledby="account-import-history">
    <div className="flex items-center justify-between gap-3">
      <h3 id="account-import-history" className="font-semibold text-slate-900">Import history</h3>
      <button type="button" onClick={onRefresh} className={button}><RefreshCw size={15} /> Refresh</button>
    </div>
    {jobs.length === 0 ? <p className="mt-3 text-sm text-slate-600">No imports started yet.</p> :
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600"><tr>
            <th scope="col" className="p-3">File</th><th scope="col" className="p-3">Status</th>
            <th scope="col" className="p-3">Results</th><th scope="col" className="p-3">Actions</th>
          </tr></thead>
          <tbody>{jobs.map(job => {
            const finished = ["completed", "failed"].includes(job.status);
            return <tr key={job.id} className="border-t border-slate-200 align-top">
              <td className="p-3"><span className="break-all font-medium text-slate-900">{job.originalFilename}</span>
                <span className="mt-1 block text-xs text-slate-600">{new Date(job.createdAt).toLocaleString()}</span></td>
              <td className="p-3 capitalize">{job.status}
                {!finished && <progress className="mt-1 block w-24 accent-[#155968]" value={job.progress} max="100" aria-label="Import progress" />}</td>
              <td className="p-3 text-slate-600">
                {job.successfulRecords} added, {job.failedRecords} failed, {job.skippedRecords} skipped
                {job.errorMessage && <p className="mt-1 text-xs text-rose-700">{job.errorMessage}</p>}
              </td>
              <td className="p-3"><div className="flex flex-wrap gap-2">
                {finished && <button type="button" className={link} onClick={() => onReport(job.id)}>Download row report</button>}
                {finished && (job.status === "failed" || job.failedRecords > 0) &&
                  <button type="button" className={link} disabled={busy} onClick={() => onRetry(job.id)}>Retry failed rows</button>}
              </div></td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
  </section>;
}

export default function AccountBulkImport({ accessToken, onImportComplete }) {
  const [draft, setDraft] = useState(null);
  const [validation, setValidation] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [busy, setBusy] = useState("");
  const [dragging, setDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const completedIds = useRef(null);
  const activeImport = jobs.some(job => ["queued", "running"].includes(job.status));

  const loadHistory = useCallback(async () => {
    try {
      const { jobs: history = [] } = await adminAuthApi.listAccountImports(accessToken);
      completedIds.current ??= new Set(history.filter(job => job.status === "completed").map(job => job.id));
      setJobs(history.filter(job => job.status !== "uploaded"));
    } catch (cause) {
      setError(cause.message || "Could not load import history.");
    }
  }, [accessToken]);

  useEffect(() => { loadHistory(); }, [loadHistory]);
  useEffect(() => {
    if (!activeImport) return;
    const timer = window.setInterval(loadHistory, 2500);
    return () => window.clearInterval(timer);
  }, [activeImport, loadHistory]);

  useEffect(() => {
    const seen = completedIds.current;
    const completed = jobs.filter(job => job.status === "completed" && !seen?.has(job.id));
    if (!completed.length || !seen) return;
    for (const job of completed) seen.add(job.id);
    onImportComplete?.();
  }, [jobs, onImportComplete]);

  async function validateDraft(upload) {
    setBusy("Checking rows…");
    const result = await adminAuthApi.validateAccountImport(accessToken, upload.id);
    setValidation(result.validation);
  }

  async function inspect(file) {
    if (!file || busy) return;
    setError("");
    setNotice("");
    if (!/\.(csv|xlsx|json)$/i.test(file.name)) {
      setError("Choose a CSV, XLSX, or JSON file.");
      return;
    }
    setDraft(null);
    setValidation(null);
    setConfirmed(false);
    setBusy("Uploading file…");
    try {
      const { upload } = await adminAuthApi.uploadAccountImport(accessToken, file);
      setDraft(upload);
      await validateDraft(upload);
    } catch (cause) {
      setError(cause.message || "Could not prepare this file.");
    } finally {
      setBusy("");
    }
  }

  async function retryValidation() {
    setError("");
    try { await validateDraft(draft); }
    catch (cause) { setError(cause.message || "Could not check this file."); }
    finally { setBusy(""); }
  }

  async function startImport() {
    if (!draft || !validation?.structurallyValid || !confirmed || busy) return;
    setBusy("Starting import…");
    setError("");
    setNotice("");
    try {
      const { job } = await adminAuthApi.startAccountImport(accessToken, draft.id);
      setJobs(current => [{
        ...job, originalFilename: draft.filename, createdAt: new Date().toISOString(),
        progress: 0, successfulRecords: 0, failedRecords: 0, skippedRecords: 0,
      }, ...current.filter(item => item.id !== job.id)]);
      setDraft(null);
      setValidation(null);
      setConfirmed(false);
      setNotice("Import queued. Track results in Import history.");
      await loadHistory();
    } catch (cause) {
      setError(cause.message || "Could not start the import.");
    } finally {
      setBusy("");
    }
  }

  async function retryImport(id) {
    if (busy) return;
    setBusy("Queuing retry…");
    setError("");
    setNotice("");
    try {
      await adminAuthApi.retryAccountImport(accessToken, id);
      completedIds.current?.delete(id);
      setJobs(current => current.map(job => job.id === id ? { ...job, status: "queued" } : job));
      setNotice("Retry queued for failed rows.");
      await loadHistory();
    } catch (cause) {
      setError(cause.message || "Could not retry this import.");
    } finally {
      setBusy("");
    }
  }

  function downloadReport(id) {
    setError("");
    adminAuthApi.downloadAccountImportErrors(accessToken, id).catch(cause => setError(cause.message));
  }

  return <div className="mt-6 space-y-4">
    <h2 className="text-xl font-semibold text-slate-900">Import accounts from a file</h2>
    <ColumnGuide />
    <section className={panel} aria-labelledby="account-import-upload">
      <h3 id="account-import-upload" className="font-semibold text-slate-900">Upload and review</h3>
      <div
        onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => { event.preventDefault(); setDragging(false); inspect(event.dataTransfer.files?.[0]); }}
        className={`mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-4 ${dragging ? "border-[#155968] bg-teal-50" : "border-slate-300 bg-slate-50"}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <FileSpreadsheet size={21} className="shrink-0 text-[#155968]" />
          <div className="min-w-0">
            <p className="break-all text-sm font-medium text-slate-900">{draft?.filename || "Drop a file here"}</p>
            <p className="text-xs text-slate-600">CSV, XLSX or JSON</p>
          </div>
        </div>
        <label className={`${button} focus-within:ring-2 focus-within:ring-[#155968] ${busy ? "opacity-50" : "cursor-pointer"}`}>
          <Upload size={16} /> {draft ? "Choose another file" : "Choose file"}
          <input type="file" accept=".csv,.xlsx,.json" disabled={Boolean(busy)} className="sr-only" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            inspect(file);
          }} />
        </label>
      </div>
      {busy && <p role="status" className="mt-3 text-sm text-slate-600">{busy}</p>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="mt-3 rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{notice}</p>}
      {draft && <div className="mt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-medium text-slate-900">{draft.totalRecords.toLocaleString()} rows</h4>
            <p className="text-xs text-slate-600">
              {validation ? "Up to 10 rows, with errors first. " : "Up to 10 rows. "}Credential values are hidden.
            </p>
          </div>
          {!validation && !busy && <button type="button" className={button} onClick={retryValidation}>Check all rows</button>}
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr><th scope="col" className="p-2">Row</th><th scope="col" className="p-2">Account type</th><th scope="col" className="p-2">File check</th></tr></thead>
            <tbody>{(validation?.preview || draft.preview).map(row => <tr key={row.rowNumber} className="border-t border-slate-200">
              <td className="p-2 tabular-nums">{row.rowNumber}</td>
              <td className="p-2">{accountImportColumns[row.accountType]?.label || "Unknown"}</td>
              <td className={`p-2 ${row.ready ? "text-slate-600" : "text-rose-700"}`}>{row.ready ? "Ready for import" : row.message}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {validation && <p role="status" className={`rounded-lg p-3 text-sm ${validation.needsAttention ? "bg-amber-50 text-amber-900" : "bg-teal-50 text-teal-900"}`}>
          <strong>{validation.structurallyValid} ready</strong>, {validation.needsAttention} need changes. Connection and login checks run during import where supported.
          {validation.needsAttention > 0 && (validation.structurallyValid > 0
            ? " Fix the file and upload it again, or import now and see failed rows in the report."
            : " Fix the file and upload it again.")}
        </p>}
        {validation?.structurallyValid > 0 && <label className="flex items-center gap-2 text-sm text-slate-800">
          <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={Boolean(busy)} />
          I’ve reviewed this file and confirm these accounts belong to my organization.
        </label>}
        <button type="button" disabled={!validation?.structurallyValid || !confirmed || Boolean(busy)} onClick={startImport}
          className="min-h-10 rounded-lg bg-[#155968] px-4 text-sm font-semibold text-white hover:bg-[#124b59] disabled:opacity-50">Start import</button>
      </div>}
    </section>
    <ImportHistory jobs={jobs} onRefresh={loadHistory} onReport={downloadReport} onRetry={retryImport} busy={Boolean(busy)} />
  </div>;
}
