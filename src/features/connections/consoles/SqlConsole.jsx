import { useEffect, useState } from 'react';
import { Globe, Play, Terminal, Unplug } from 'lucide-react';
import AdminDatabaseHeader from './AdminDatabaseHeader';
import { Modal } from '../../user-management/UserImportDialogs';
import '../connections.css';
import { connectionApi } from '../connectionApi';
import { navigateBrowser } from '../../../app/routing/useBrowserRoute';
import { primary, secondary } from '../../user-management/UserUi';
import UserTerminal from '../../user/terminal/UserTerminal';
import SessionCountdown from '../../user/terminal/SessionCountdown';

const labels = { postgresql: 'PostgreSQL', oracle: 'Oracle', mssql: 'SQL Server' };

function QueryOutput({ result }) {
  return <div className="space-y-2">
    {result.columns.length > 0 && <div className="overflow-auto">
      <table className="w-full text-left text-sm">
        <thead><tr>{result.columns.map((name, index) => <th className="border-b px-3 py-2" key={index}>{name}</th>)}</tr></thead>
        <tbody>{result.rows.map((row, index) => <tr key={index}>{row.map((value, column) => <td className="border-b px-3 py-2" key={column}>{value == null ? 'NULL' : String(value)}</td>)}</tr>)}</tbody>
      </table>
    </div>}
    <p className={result.truncated ? "admin-db-alert text-xs" : "text-xs"}>{result.affectedRows == null ? result.rows.length + " rows returned" : result.affectedRows + " rows affected"} · {result.durationMs} ms{result.truncated ? ' · Results truncated' : ''}</p>
  </div>;
}

export default function SqlConsole({ accessToken, sessionId }) {
  const [session, setSession] = useState(null);
  const [command, setCommand] = useState('SELECT 1;');
  const [history, setHistory] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [closed, setClosed] = useState(false);
  const [mode, setMode] = useState('web');
  const [confirmation, setConfirmation] = useState('');
  const path = '/sql/sessions/' + sessionId;

  useEffect(() => {
    let live = true;
    connectionApi(accessToken, path).then(response => {
      if (live) {
        setSession(response.session);
        setMode(response.session.mode);
        if (response.session.provider === 'oracle') setCommand('SELECT 1 FROM DUAL;');
      }
    }).catch(cause => {
      if (live) setError(cause.message);
    });
    return () => { live = false; };
  }, [accessToken, path]);

  function requestRun(event) {
    event.preventDefault();
    if (session && !closed && !pending && command.trim()) setConfirmation(command);
  }

  async function run() {
    const sql = confirmation;
    setConfirmation('');
    setPending(true);
    setError('');
    setResult(null);
    try {
      const response = await connectionApi(accessToken, path + '/query', 'POST', { sql, confirmed: true });
      setSession(response.session);
      setResult(response);
      setHistory(entries => [...entries.slice(-19), { command: sql, result: response }]);
    } catch (cause) {
      if (cause.code === 'SCREEN_RECORDING_UNAVAILABLE' || [401, 403, 404, 410].includes(cause.status)) setClosed(true);
      setHistory(entries => [...entries.slice(-19), { command: sql, error: cause.message }]);
      setError(cause.message);
    } finally {
      setPending(false);
    }
  }

  async function disconnect() {
    setPending(true);
    setError('');
    try {
      await connectionApi(accessToken, path + '/end', 'POST', {});
      navigateBrowser('/connections');
    } catch (cause) {
      setError(cause.message);
    } finally {
      setPending(false);
    }
  }

  return <section className="pam-users db-console admin-db-console space-y-4">
    <AdminDatabaseHeader provider={labels[session?.provider] || 'SQL'}
      title={session?.assetName || 'SQL console'} endpoint={session?.database}
      state={closed || (!session && error) ? 'Disconnected' : session ? 'Connected' : 'Connecting'}>
      {session && !closed && <span className="text-xs font-semibold text-rose-700">Recording</span>}
      {session && !closed && <SessionCountdown deadline={session.expiresAt}/>}
      {session && <button type="button" className={secondary} disabled={pending || closed} onClick={disconnect}>
        <Unplug size={16}/> Disconnect
      </button>}
    </AdminDatabaseHeader>
    {error && <p role="alert" className="admin-db-alert text-sm">{error}</p>}
    {!session && !error && <p role="status">Loading SQL session…</p>}
    {session && <>
      <div className="db-console-toolbar">
        <div className="flex gap-2" role="group" aria-label="Console view">
          <button type="button" className={'db-console-tab ' + (mode === 'web' ? 'is-active' : '')} aria-pressed={mode === 'web'} onClick={() => setMode('web')}><Globe size={14}/> Editor</button>
          <button type="button" className={'db-console-tab ' + (mode === 'terminal' ? 'is-active' : '')} aria-pressed={mode === 'terminal'} onClick={() => setMode('terminal')}><Terminal size={14}/> Terminal</button>
        </div>
      </div>
      {mode === 'terminal' && <UserTerminal history={history} renderOutput={value => <QueryOutput result={value}/>}/>}
      <form className="admin-db-editor" onSubmit={requestRun}>
        <label className="sr-only" htmlFor="admin-sql-command">SQL command</label>
        <textarea id="admin-sql-command" aria-describedby="admin-sql-help" rows={mode === 'terminal' ? 3 : 7} maxLength={16000}
          value={command} onChange={event => setCommand(event.target.value)} disabled={pending || closed} spellCheck={false}
          onKeyDown={event => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') requestRun(event); }}
          className="user-terminal__input p-4 font-mono text-sm" placeholder="Enter SQL…"/>
        <div className="admin-db-editor-footer">
          <span className="text-xs" id="admin-sql-help">Ctrl+Enter to run{session.provider === 'oracle' ? ' · COMMIT saves changes' : ''}</span>
          <button className={primary} disabled={pending || closed || !command.trim()}><Play size={16}/> {pending ? 'Running…' : 'Run command'}</button>
        </div>
      </form>
      {mode === 'web' && (result
        ? <section className="admin-db-results overflow-hidden rounded-xl border p-3"><QueryOutput result={result}/></section>
        : <div className="db-console-empty"><span>Results appear here</span></div>)}
    </>}
    {confirmation && <Modal title="Run administrator SQL?" onClose={() => setConfirmation('')}
      footer={<><button className={secondary} onClick={() => setConfirmation('')}>Cancel</button><button className={primary} onClick={run}>Execute command</button></>}>
      <p className="admin-db-alert text-sm">SQL runs with the saved account’s permissions. Changes may be committed.</p>
      <pre className="admin-db-command-preview mt-3 max-h-52 overflow-auto whitespace-pre-wrap break-words rounded-lg p-3 text-xs">{confirmation}</pre>
    </Modal>}
  </section>;
}