import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, LoaderCircle, Play, Power } from 'lucide-react';
import AdminDatabaseHeader from './AdminDatabaseHeader';
import { connectionApi } from '../connectionApi';
import { primary, secondary } from '../../user-management/UserUi';
import '../connections.css';

export default function MongoConsole({ accessToken, sessionId }) {
  const [session, setSession] = useState(null);
  const [database, setDatabase] = useState('');
  const [command, setCommand] = useState('{"ping":1}');
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [recordingVerified, setRecordingVerified] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const endpoint = '/mongodb/sessions/' + sessionId;

  useEffect(() => {
    let active = true;
    setClosed(false);
    setSession(null);
    setRecordingVerified(false);
    setError('');
    setConfirmation(null);
    async function refresh() {
      try {
        const response = await connectionApi(accessToken, endpoint + '/display');
        if (!active) return;
        setSession(current => current ? { ...current, session: response.session } : response);
        setRecordingVerified(response.recording === 'active');
        setDatabase(current => current || response.account.database);
      } catch (cause) {
        if (!active) return;
        setRecordingVerified(false);
        setError(cause.message);
        if ([401, 403, 404, 409, 410, 503].includes(cause.status)) setClosed(true);
      }
    }
    void refresh();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 10000);
    return () => { active = false; clearInterval(timer); };
  }, [accessToken, endpoint]);

  async function interact(input) {
    if (busy || closed || !session) return;
    setBusy(true);
    setError('');
    setConfirmation(null);
    try {
      const result = await connectionApi(accessToken, endpoint + '/display', 'POST', input);
      setSession(current => ({ ...current, ...result }));
    } catch (cause) {
      if (cause.status === 409 && 'command' in input && !input.confirmed && /Confirm this command/.test(cause.message)) {
        setConfirmation(input);
      } else {
        setError(cause.message);
        if ([401, 403, 404, 410, 503].includes(cause.status)) setClosed(true);
      }
    } finally { setBusy(false); }
  }

  async function disconnect() {
    if (busy || closed) return;
    setBusy(true);
    setError('');
    try {
      await connectionApi(accessToken, endpoint + '/end', 'POST', {});
      setClosed(true);
    } catch (cause) {
      setError(cause.message);
      if ([401, 403, 404, 410, 503].includes(cause.status)) setClosed(true);
    } finally { setBusy(false); }
  }

  function submit(event) {
    event.preventDefault();
    if (command.trim().length >= 2 && database.trim()) void interact({ command, database: database.trim() });
  }

  return <section className="pam-users db-console admin-db-console space-y-4">
    <AdminDatabaseHeader provider="MongoDB" title={session?.account.title || 'MongoDB console'}
      state={closed ? 'Disconnected' : session ? 'Connected' : 'Connecting'}>
      {session && !closed && <span role="status" className="recording-indicator" data-live={recordingVerified}>
        <span aria-hidden="true" />
        {recordingVerified ? 'Live recording' : 'Checking recording'}
      </span>}
      <button type="button" className={secondary} disabled={!session || busy || closed} onClick={disconnect}>
        <Power size={15}/> Disconnect
      </button>
    </AdminDatabaseHeader>
    {error && <p role="alert" className="admin-db-alert text-sm">{error}</p>}
    {!session && !closed && !error && <p role="status" className="flex items-center gap-2 text-sm">
      <LoaderCircle size={16} className="animate-spin"/> Waiting for the recorded display
    </p>}
    {session && <div className="grid items-start gap-4 xl:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)]">
      <div className="grid gap-3">
        <form className="grid gap-3 rounded-xl border p-4" onSubmit={submit}>
          <h2 className="text-sm font-semibold">Command editor</h2>
          <label className="text-sm font-medium">Database<input required className="auth-input mt-1" value={database}
            maxLength={63} disabled={busy || closed} onChange={event => setDatabase(event.target.value)}/></label>
          <label className="text-sm font-medium">MongoDB command<textarea required className="auth-input mt-1 min-h-32 resize-y p-3 font-mono"
            value={command} minLength={2} maxLength={16000} disabled={busy || closed}
            onChange={event => setCommand(event.target.value)}/></label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} disabled={busy || closed} onClick={() => setCommand('show dbs;')}>Databases</button>
            <button type="button" className={secondary} disabled={busy || closed} onClick={() => setCommand('{"listCollections":1,"nameOnly":true}')}>Collections</button>
          </div>
          <button type="submit" className={primary} disabled={busy || closed}>
            {busy ? <LoaderCircle size={15} className="animate-spin"/> : <Play size={15}/>} Run command
          </button>
        </form>
        {confirmation && <div role="alert" className="space-y-2 rounded-xl border p-4">
          <p>This command may change MongoDB data or collections.</p>
          <div className="flex gap-2">
            <button type="button" className={primary} onClick={() => interact({ ...confirmation, confirmed: true })}>Confirm execution</button>
            <button type="button" className={secondary} onClick={() => setConfirmation(null)}>Cancel</button>
          </div>
        </div>}
      </div>
      <section className="min-w-0 overflow-hidden rounded-xl border" aria-label="MongoDB session display">
        <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Session display</h2>
          {closed && <span className="text-xs">Session ended</span>}
        </header>
        <img className="block aspect-video w-full object-contain" alt="Recorded MongoDB command and results" src={'data:image/jpeg;base64,' + session.image}/>
        {session.pages > 1 && <div className="flex items-center gap-2">
          <button type="button" className={secondary} disabled={busy || closed || session.page <= 1}
            onClick={() => interact({ page: session.page - 1 })}><ChevronLeft size={15}/> Previous</button>
          <span className="text-xs">Page {session.page} of {session.pages}</span>
          <button type="button" className={secondary} disabled={busy || closed || session.page >= session.pages}
            onClick={() => interact({ page: session.page + 1 })}>Next <ChevronRight size={15}/></button>
        </div>}
      </section>
    </div>}
  </section>;
}
