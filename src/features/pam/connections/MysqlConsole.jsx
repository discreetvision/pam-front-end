import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Database, Globe, LoaderCircle, Play, Power, RotateCw, Terminal } from 'lucide-react';
import { useConsoleRetry } from './useConsoleRetry';
import { navigateBrowser } from '../useBrowserRoute';
import { Modal } from '../users/UserImportDialogs';
import { primary, secondary, Status } from '../users/UserUi';
import './connections.css';
export default function MysqlConsole({ accessToken, sessionId }) {
  const [data, setData] = useState(null), [sql, setSql] = useState('SELECT 1 AS connected;'), [result, setResult] = useState(null), [history, setHistory] = useState([]), [error, setError] = useState(''), [busy, setBusy] = useState(false), [closed, setClosed] = useState(false), [confirm, setConfirm] = useState(false), [mode, setMode] = useState('web'), [events, setEvents] = useState(null);
  const input = useRef(null), reconnecting = useRef(false);
  const { request, retrySeconds } = useConsoleRetry(accessToken);
  const api = (path = '', method, body) => request( '/mysql/sessions/'+sessionId+path, method, body);
  useEffect(() => { let active = true; setData(null); setClosed(false); setError(''); setResult(null); setHistory([]); setEvents(null); api().then(response => { if (active) { setData(response); setMode(response.session.mode); } }).catch(err => { if (active) { setError(err.message); setClosed(true); } }); return () => { active = false; }; }, [accessToken, sessionId]);
  useEffect(() => { if (!data || closed || busy || retrySeconds > 0) return; let active = true; const timer = setInterval(() => { api().catch(err => { if (active && [401, 403, 404, 409, 410].includes(err.status)) { setClosed(true); setError(err.message); } }); }, 15000); return () => { active = false; clearInterval(timer); }; }, [accessToken, sessionId, Boolean(data), closed, busy, retrySeconds > 0]);
  async function run(confirmed = false) {
    if (busy || closed || retrySeconds > 0 || !sql.trim()) return;
    if (!confirmed && (!/^\s*(SELECT|SHOW|DESCRIBE|DESC|EXPLAIN)\b/i.test(sql) || /\b(INTO\s+(OUTFILE|DUMPFILE)|FOR\s+UPDATE|GET_LOCK|RELEASE_LOCK)\b/i.test(sql))) { setConfirm(true); return; }
    const statement = sql; setBusy(true); setError(''); setConfirm(false);
    try {
      const response = await api('/query', 'POST', { sql: statement, confirmed }); setResult(response);
      setData(current => ({ ...current, session: { ...current.session, expiresAt: response.expiresAt } }));
      setHistory(current => [...current.slice(-19), { sql: statement, result: response }]);
      if (response.connectionClosed) setClosed(true); if (mode === 'terminal') setSql('');
    } catch (err) {
      if (err.status === 409 && !confirmed && /Confirm this command/.test(err.message)) { setConfirm(true); return; }
      setError(err.message); setHistory(current => [...current.slice(-19), { sql: statement, error: err.message }]);
      if (err.status !== 429) await api().catch(checkError => {
        if ([401, 403, 404, 409, 410].includes(checkError.status)) setClosed(true);
      });
    } finally { setBusy(false); input.current?.focus(); }
  }
  async function reconnect() {
    if (reconnecting.current || busy || retrySeconds > 0) return;
    reconnecting.current = true; setBusy(true); setError('');
    try {
      let accountId = data?.session.accountId;
      if (!accountId) accountId = (await request('/mysql/sessions')).sessions.find(session => session.id === sessionId)?.accountId;
      if (!accountId) throw new Error('Choose this account from Connections to reconnect.');
      try { await api('/end', 'POST', {}); } catch (err) { if (![404, 410].includes(err.status)) throw err; }
      setClosed(true);
      const opened = await request('/inventory/mysql/'+accountId+'/sessions', 'POST', { mode });
      navigateBrowser('/connections/mysql/'+opened.session.id);
    } catch (err) { setError(err.message); }
    finally { reconnecting.current = false; setBusy(false); }
  }
  async function disconnect() { setBusy(true); setError(''); try { await api('/end', 'POST', {}); setClosed(true); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  function table(response) { return response.columns?.length ? <div className="max-h-96 overflow-auto"><table className="w-full text-left font-mono text-xs"><thead className="sticky top-0 bg-slate-100 text-slate-600"><tr>{response.columns.map((name, index) => <th key={index} className="whitespace-nowrap px-3 py-2">{name}</th>)}</tr></thead><tbody>{response.rows.map((row, index) => <tr key={index} className="border-t border-slate-100">{row.map((cell, column) => <td key={column} className="max-w-sm break-words px-3 py-2 align-top">{cell === null ? <span className="italic opacity-50">NULL</span> : cell}</td>)}</tr>)}</tbody></table></div> : <p className="p-4 text-xs">Query OK · {response.affectedRows || 0} affected rows</p>; }
  return <section className="pam-users db-console db-console-mysql space-y-4">
    <header className="db-console-header flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="db-console-icon"><Database size={22}/></span><div><span className="db-console-provider">MySQL</span><h1 className="text-xl font-semibold text-slate-900">{data?.account.title || 'MySQL console'}</h1><p className="mt-1 text-xs text-slate-500">{data ? `${data.account.username}@${data.account.host}:${data.account.port}` : 'Opening session…'}</p></div></div><div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => navigateBrowser('/connections')}><ArrowLeft size={14}/> Connections</button><button className={secondary} disabled={!data || busy || closed || retrySeconds > 0} onClick={disconnect}><Power size={14}/> Disconnect</button><button className={secondary} disabled={busy || retrySeconds > 0} onClick={reconnect}><RotateCw size={14} className={reconnecting.current ? 'animate-spin' : ''}/>{reconnecting.current ? 'Reconnecting...' : retrySeconds > 0 ? `Retry in ${retrySeconds}s` : 'Reconnect'}</button></div></header>
    <div className="db-console-toolbar"><div className="flex gap-2"><button className={'db-console-tab '+(mode === 'web' ? 'is-active' : '')} aria-pressed={mode === 'web'} onClick={() => setMode('web')}><Globe size={14}/> Editor</button><button className={'db-console-tab '+(mode === 'terminal' ? 'is-active' : '')} aria-pressed={mode === 'terminal'} onClick={() => setMode('terminal')}><Terminal size={14}/> Terminal</button></div><div className="flex gap-3"><Status tone={closed ? 'neutral' : data ? 'green' : 'amber'}>{closed ? 'Disconnected' : data ? 'Connected' : 'Connecting'}</Status></div></div>
    {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {mode === 'terminal' && <div className="mysql-terminal"><div className="flex items-center gap-2 border-b border-white/10 pb-3 text-xs text-teal-200"><Terminal size={15}/> MySQL · Terminal</div>{!history.length && <p className="mt-4 text-xs text-slate-400">Enter SQL below.</p>}{history.map((item, index) => <div className="mt-4 text-xs" key={index}><pre className="whitespace-pre-wrap break-words text-teal-200">mysql&gt; {item.sql}</pre>{item.error ? <p className="mt-2 text-rose-300">{item.error}</p> : <div className="mt-2 overflow-hidden rounded-lg bg-white text-slate-700">{table(item.result)}<p className="border-t border-slate-100 p-2 text-[10px] text-slate-400">{item.result.rows.length} rows · {item.result.durationMs} ms{item.result.truncated ? ' · Output limit reached; connection closed' : ''}</p></div>}</div>)}</div>}
    <div className={'db-console-editor overflow-hidden rounded-xl border '+(mode === 'terminal' ? 'border-[#254e4c] bg-[#102f31]' : 'border-slate-200 bg-white')}><textarea ref={input} aria-label="SQL statement" value={sql} maxLength={16000} rows={mode === 'terminal' ? 3 : 7} disabled={!data || busy || closed} spellCheck={false} className={'w-full resize-y p-4 font-mono text-sm outline-none focus:ring-2 focus:ring-inset focus:ring-teal-600 '+(mode === 'terminal' ? 'bg-transparent text-teal-100 placeholder:text-slate-500' : 'bg-slate-50/50 text-slate-800')} placeholder={mode === 'terminal' ? 'mysql> SELECT ...;' : 'Enter SQL…'} onChange={event => setSql(event.target.value)} onKeyDown={event => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); run(); } }}/><div className="flex items-center justify-between border-t border-slate-200/20 p-3"><span className="text-[10px] text-slate-400">Ctrl+Enter · Saved password stays on the server</span><button className={primary} disabled={!data || busy || closed || retrySeconds > 0 || !sql.trim()} onClick={() => run()}>{busy ? <LoaderCircle size={14} className="animate-spin"/> : <Play size={14}/>} Run</button></div></div>
    {mode === 'web' && !result && <div className="db-console-empty"><Database size={22}/><span>Results appear here</span></div>}
    {mode === 'web' && result && <section className="db-console-results overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-100 p-3 text-xs"><strong>Query result</strong><span className="text-slate-400">{result.rows.length} rows · {result.durationMs} ms</span></div>{table(result)}{result.truncated && <p role="status" className="bg-amber-50 p-3 text-xs text-amber-800">Output limit reached. Results are truncated and the connection was closed. Reconnect and add a LIMIT clause.</p>}</section>}
    {retrySeconds > 0 && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">Retry in {retrySeconds}s. Reconnect becomes available when the limit resets.</p>}
    <button className={secondary} disabled={!data || busy || retrySeconds > 0} onClick={async () => { try { setEvents((await api('/events')).events); } catch (err) { setError(err.message); } }}>Session audit</button>
    {confirm && <Modal title="Execute this SQL command?" subtitle="Administrator action · No Lead approval required" onClose={() => setConfirm(false)} footer={<><button className={secondary} onClick={() => setConfirm(false)}>Cancel</button><button className={primary} onClick={() => run(true)}>Execute command</button></>}><p className="text-sm leading-6 text-slate-600">This statement may change database data or configuration. It runs with the saved MySQL account’s permissions.</p></Modal>}
    {events && <Modal title="Session audit" subtitle="Session events" onClose={() => setEvents(null)}><div className="space-y-3">{events.map(event => <div key={event.id} className="rounded-lg border border-slate-200 p-3 text-xs"><strong>{event.eventType.replace('user.mysql.', '')}</strong><p className="mt-1 text-slate-400">{new Date(event.occurredAt).toLocaleString()} · {event.ipAddress || 'Unknown IP'}</p>{event.metadata.operation && <p className="mt-1 text-slate-600">{event.metadata.operation} · {event.metadata.durationMs ?? '—'} ms · {event.metadata.returnedRows ?? '—'} rows</p>}</div>)}{!events.length && <p className="text-sm text-slate-400">No events yet</p>}</div></Modal>}
  </section>;
}
