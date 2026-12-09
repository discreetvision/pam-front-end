import { useEffect, useId, useState } from 'react';
import { Globe, Play, Plug, RefreshCw, Terminal, Unplug } from 'lucide-react';
import OperationProgress from '../../../shared/ui/OperationProgress';
import SessionCountdown from '../../user/terminal/SessionCountdown';
import RecordedDatabaseResult from '../../sessions/RecordedDatabaseResult';
import { Panel } from '../../../shared/ui/workspace/WorkspaceShell';
import { connectionLocation, sessionLocation } from '../../session-access/browserLocation';
import './lead-assets.css';

const defaultCommand = session => session?.provider === 'mongodb' ? '{"find":"collection","filter":{}}'
  : session?.provider === 'oracle' ? 'SELECT 1 FROM DUAL;' : session?.databaseName ? 'SELECT 1;' : 'SHOW DATABASES;';

export default function LeadAssetConsole({ resource, resourceName, mode, initialSession, api, onRefresh }) {
  const accounts = resource?.accounts || [];
  const ssh = resource?.asset.protocol === 'SSH';
  const accountPolicy = account => account && (resource?.accessPolicies
    ? resource.accessPolicies[account.platform.toLowerCase()] : resource?.accessPolicy);
  const [accountId, setAccountId] = useState(initialSession?.accountId ||
    accounts.find(account => ssh || (accountPolicy(account)?.enabled && accountPolicy(account)?.modes?.includes(mode)))?.id || '');
  const [session, setSession] = useState(initialSession);
  const [verifiedRecording, setVerifiedRecording] = useState(null);
  const [database, setDatabase] = useState(initialSession?.databaseName || '');
  const [reason, setReason] = useState('');
  const [discovery, setDiscovery] = useState(null);
  const [command, setCommand] = useState(defaultCommand(initialSession));
  const [result, setResult] = useState(null);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [attempted, setAttempted] = useState(false);
  const fieldErrorId = useId();

  const account = accounts.find(row => row.id === accountId);
  const policy = accountPolicy(account);
  const terminal = mode === 'terminal';
  const mysqlTerminal = terminal && account?.platform.toLowerCase() === 'mysql';
  const canConnect = ssh ? !!account && resource.smart?.eligible : !!policy?.enabled && policy.modes?.includes(mode);
  const needsDatabase = !ssh && !mysqlTerminal;
  const validReason = !resource?.smart?.reasonRequired || reason.trim().length >= 10;
  const options = (discovery?.databases ?? policy?.databases ?? []).filter(name => account?.platform.toLowerCase() !== 'oracle' || name === account.serviceName);
  const selectedDatabase = options.includes(database) ? database : '';
  const switching = session?.provider === 'mysql' && terminal;
  const databaseOptions = [...new Set([session?.databaseName, ...options].filter(Boolean))];
  const recordingActive = !!session && verifiedRecording === session.id;
  const blocked = !!progress || !!confirmation || (session && (!recordingActive || Date.parse(session.deadline) <= Date.now()));
  const body = { assignmentId: resource?.id, accountId, mode, reason };
  const accountError = !account ? 'Choose an account.' : !canConnect ? 'This account is unavailable for the selected connection mode.' : '';
  const reasonError = !validReason ? 'Enter a business reason of at least 10 characters.' : '';
  const databaseError = needsDatabase && !selectedDatabase ? 'Choose a database.' : '';

  async function act(label, work) {
    if (progress) return;
    setError('');
    setProgress(label);
    try { await work(); }
    catch (failure) { setError(failure.message); }
    finally { setProgress(''); }
  }

  const sessionId = session?.id;
  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    async function refreshRecording() {
      try {
        const status = await api('/sessions/' + sessionId + '/recording-status');
        if (active) setVerifiedRecording(status.recording === 'active' ? sessionId : null);
      } catch (cause) {
        if (!active) return;
        setVerifiedRecording(null);
        setError(cause.message);
        if ([401, 403, 404, 410, 503].includes(cause.status)) {
          setSession(null);
          setResult(null);
          setConfirmation('');
        }
      }
    }
    void refreshRecording();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshRecording();
    }, 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, [sessionId, api]);

  function showPage(page) {
    if (!sessionId || !recordingActive) return;
    return act('Opening result page', async () => {
      setResult(await api('/sessions/' + sessionId + '/query', 'POST', { page }));
    });
  }

  function start(event) {
    event.preventDefault();
    if (progress || session) return;
    setAttempted(true);
    const firstInvalid = accountError ? 'account' : reasonError ? 'reason' : databaseError ? 'database' : '';
    if (firstInvalid) {
      setError('');
      event.currentTarget.elements.namedItem(firstInvalid)?.focus();
      return;
    }
    setAttempted(false);
    return act('Opening secure connection', async () => {
      const location = await sessionLocation(resource);
      if (ssh) {
        const { launchUrl } = await api('/sessions/ssh', 'POST', { assignmentId: resource.id, accountId, reason, ...location });
        window.location.assign(launchUrl);
        return;
      }
      const { session: opened } = await api('/sessions', 'POST', { ...body, ...location, ...(selectedDatabase ? { database: selectedDatabase } : {}) });
      setSession(opened);
      setCommand(defaultCommand(opened));
      onRefresh();
    });
  }

  async function run(statement, confirmed = false) {
    if (!recordingActive || !statement.trim()) return;
    await act('Running command', async () => {
      setConfirmation('');
      try {
        const response = await api('/sessions/' + session.id + '/query', 'POST', { command: statement, confirmed });
        setResult(response);
        if (response.databaseName) setSession(current => ({ ...current, databaseName: response.databaseName }));
      } catch (failure) {
        if (failure.status === 409 && /Confirm this command/.test(failure.message)) {
          setConfirmation(statement);
          return;
        }
        if (failure.code === 'SCREEN_RECORDING_UNAVAILABLE' || [401, 403, 404, 410].includes(failure.status)) {
          setSession(null);
          setResult(null);
        }
        throw failure;
      } finally {
        onRefresh();
      }
    });
  }

  return <div className="lead-console-layout">
    <Panel title="Connection settings">
      {resource && <form className="rw-form" onSubmit={start} noValidate>
        <label>Account<select name="account" required aria-invalid={attempted && !!accountError}
          aria-describedby={attempted && accountError ? fieldErrorId + '-account' : undefined}
          disabled={!!progress || !!session} value={accountId} onChange={event => {
          setAccountId(event.target.value); setDatabase(''); setDiscovery(null);
        }}>
          <option value="">Choose an account</option>
          {accounts.map(row => <option key={row.id} value={row.id} disabled={!ssh && (!accountPolicy(row)?.enabled || !accountPolicy(row)?.modes?.includes(mode))}>{row.title} · {row.username}</option>)}
        </select>{attempted && accountError && <span id={fieldErrorId + '-account'} className="lead-connect-field-error" role="alert">{accountError}</span>}</label>
        {!session && resource.smart?.reasonRequired && <label>Business reason<textarea name="reason" required minLength={10} maxLength={1000} value={reason}
          aria-invalid={attempted && !!reasonError} aria-describedby={attempted && reasonError ? fieldErrorId + '-reason' : undefined}
          onChange={event => { setReason(event.target.value); setDiscovery(null); }}/>
          {attempted && reasonError && <span id={fieldErrorId + '-reason'} className="lead-connect-field-error" role="alert">{reasonError}</span>}</label>}
        {!session && <p className="text-xs text-slate-600">{resource.smart?.locationRequired ? "Connecting requires your current location." : "PAM records your location in session details if you share it."}</p>}
        {!ssh && <label>{switching ? 'Switch database' : 'Database'}<select name="database" required={!mysqlTerminal && !session}
          aria-invalid={attempted && !!databaseError} aria-describedby={attempted && databaseError ? fieldErrorId + '-database' : undefined}
          disabled={!!blocked || (!!session && !switching)} value={session?.databaseName ?? selectedDatabase} onChange={event => {
            if (switching && event.target.value) void run('USE ' + event.target.value);
            else setDatabase(event.target.value);
          }}>
          <option value="" disabled={!!session}>{mysqlTerminal ? 'No default database' : 'Choose a database'}</option>
          {databaseOptions.map(name => <option key={name}>{name}</option>)}
        </select>{attempted && databaseError && <span id={fieldErrorId + '-database'} className="lead-connect-field-error" role="alert">{databaseError}</span>}</label>}
        {!session && (account?.platform.toLowerCase() === 'mysql' || policy?.allDatabases) &&
          <button type="button" className="rw-action" disabled={!!progress || !canConnect || !validReason}
            onClick={() => act('Checking available databases', async () => {
              const found = await api('/databases', 'POST', { ...body, ...await connectionLocation(resource) });
              setDiscovery(found);
              if (!found.databases.includes(database)) setDatabase('');
            })}><RefreshCw size={14}/> Check available databases</button>}
        {discovery?.databases.length === 0 && <p>No databases were available for this account.</p>}
        {discovery?.truncated && <p>Only verified databases within the display limit are shown.</p>}
        {policy && <dl className="lead-console-policy">
          <div><dt>Session limit</dt><dd>{policy.sessionMinutes} min</dd></div>
          <div><dt>Idle timeout</dt><dd>{policy.idleMinutes} min</dd></div>
          <div><dt>Command limit</dt><dd>{policy.maxCommands} per session · {policy.maxDailyCommands} per day</dd></div>
          <div><dt>Permitted operations</dt><dd>{policy.allowedOperations?.join(', ')}</dd></div>
        </dl>}
        {!session && <button type="submit" className="rw-action rw-primary lead-connect-button" disabled={!!progress}>
          <Plug size={15} aria-hidden="true"/> Connect</button>}
      </form>}
      {!resource && <p className="rw-message">This asset is no longer in your available access paths.</p>}
    </Panel>
    <Panel title={resourceName} action={session && <div className="rw-inline">
      <SessionCountdown deadline={session.deadline}/>
      <button className="rw-action" disabled={!!progress} onClick={() => act('Disconnecting session', async () => {
        await api('/sessions/' + session.id + '/end', 'POST', {});
        setSession(null); setResult(null); setConfirmation(''); onRefresh();
      })}><Unplug size={15}/> Disconnect</button>
    </div>}>
      <div className="rw-form">
        <div className="rw-inline">{terminal || ssh ? <Terminal size={16}/> : <Globe size={16}/>} {ssh ? 'Recorded SSH terminal' : terminal ? 'Terminal' : 'Web editor'}
          {session && ' · ' + (session.databaseName || 'No database selected')}</div>
        {error && <p className="rw-message rw-error" role="alert">{error}</p>}
        {progress && <OperationProgress label={progress}/>}
        {session && resource ? <>
          {recordingActive
            ? <p className="lead-live-recording" role="status"><span aria-hidden="true"/>Live recording</p>
            : <p className="text-xs" role="status">Waiting for recording confirmation</p>}
          {['postgresql', 'oracle', 'mssql'].includes(session.provider) && <p>Use the operations allowed by your assignment. UPDATE and DELETE require a WHERE column = value condition.</p>}
          <textarea aria-label="Team Lead database command" rows={6} maxLength={16000} value={command} disabled={!!blocked}
            className={terminal ? 'user-terminal__input' : undefined} onChange={event => setCommand(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void run(command); }
            }}/>
          <button className="rw-action rw-primary" disabled={!!blocked || !command.trim()} onClick={() => run(command)}>
            <Play size={14}/> Run command</button>
          {result && <RecordedDatabaseResult result={result} busy={Boolean(blocked)} onPage={showPage} />}
          {confirmation && <div role="alertdialog" aria-label="Confirm database change" className="rw-stack">
            <p>This command changes data or structure. Execute it?</p>
            <div className="rw-inline">
              <button className="rw-action rw-primary" onClick={() => run(confirmation, true)}>Confirm execution</button>
              <button className="rw-action" onClick={() => setConfirmation('')}>Cancel</button>
            </div>
          </div>}
        </> : <p>{resource ? 'Connect to open your policy-enforced database session.' : 'Select an available assignment.'}</p>}
      </div>
    </Panel>
  </div>;
}
