export default function RecordedDatabaseResult({ result, busy, onPage }) {
  return <section className="overflow-hidden rounded-lg border" aria-label="Recorded database results">
    <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words p-3 text-xs">{result.outputText}</pre>
    {result.durationMs != null && <p className="border-t px-3 py-2 text-xs text-slate-600">
      {result.durationMs} ms · {result.commandsRemaining} commands remaining
    </p>}
    {result.pages > 1 && <div className="flex flex-wrap items-center gap-2 border-t p-2 text-xs">
      <button type="button" className="rw-action" disabled={busy || result.page <= 1} onClick={() => onPage(result.page - 1)}>Previous</button>
      <span>Page {result.page} of {result.pages}</span>
      <button type="button" className="rw-action" disabled={busy || result.page >= result.pages} onClick={() => onPage(result.page + 1)}>Next</button>
    </div>}
  </section>;
}
