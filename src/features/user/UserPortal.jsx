import { apiBaseUrl } from '../../shared/config/environment';
import { protocolLabel } from '../../shared/lib/protocolLabels';
import { connectionLocation, sessionLocation } from "../session-access/browserLocation";
import SessionCountdown from './terminal/SessionCountdown';
import RecordedDatabaseResult from '../sessions/RecordedDatabaseResult';
import OperationProgress from '../../shared/ui/OperationProgress';
import {useEffect,useState} from 'react';
import UserSignIn from './UserSignIn';
import UserWorkspace from './UserWorkspace';
import useUserRoute, { navigateUser } from './routing/useUserRoute';
import { connectionPath } from './routing/userRoutes.mjs';
import { active } from '../../shared/api/workspaceApi';
import { requestJson } from '../../shared/api/requestJson.mjs';
import {Database,Play,Terminal,Globe,RefreshCw,Unplug} from 'lucide-react';
import '../connections/connections.css';
const base = `${apiBaseUrl}/api/v1/user`;
const storage='pam.user.token';
const read=()=>{try{return sessionStorage.getItem(storage)||'';}catch{return '';}};
function api(path, token, method = 'GET', body, signal) {
  return requestJson(base + path, {
    method, cache: 'no-store', signal,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }, { details: true });
}
export default function UserPortal({ pending, onVerificationEnd, renderSignIn }){
  const [signedOutMessage, setSignedOutMessage] = useState('');
  const route=useUserRoute({canonicalize:false,updateTitle:false});
  const [token,setToken]=useState(read),[enrollment,setEnrollment]=useState(null),[data,setData]=useState(null),[sessions,setSessions]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
  const [newPassword,setNewPassword]=useState(''),[code,setCode]=useState('');
  const [accessReason,setAccessReason]=useState('');
  const [discovery,setDiscovery]=useState(null),[progress,setProgress]=useState('');
  const [verifiedRecording, setVerifiedRecording] = useState(null);
  const [assignment,setAssignment]=useState(''),[account,setAccount]=useState(''),[database,setDatabase]=useState(''),[mode,setMode]=useState('web'),[current,setCurrent]=useState(null),[command,setCommand]=useState('SELECT 1 AS connected;'),[result,setResult]=useState(null),[confirm,setConfirm]=useState(false);
  function saveToken(value){setToken(value);try{if(value)sessionStorage.setItem(storage,value);else sessionStorage.removeItem(storage);}catch{}}
  useEffect(() => {
    if (!token) return;
    const request = new AbortController();
    let timer;
    async function load() {
      let next = 60000;
      try {
        if (document.visibilityState === 'visible') {
          const [resources, activeSessions] = await Promise.all([
            api('/resources', token, 'GET', undefined, request.signal),
            api('/sessions', token, 'GET', undefined, request.signal),
          ]);
          if (!request.signal.aborted) { setData(resources); setSessions(activeSessions.sessions); }
        }
      } catch (cause) {
        if (request.signal.aborted) return;
        if (cause.status === 429) next = Math.max(next, (cause.retryAfterSeconds || 60) * 1000);
        else setError(cause.message);
        if (cause.status === 401) saveToken('');
      } finally {
        if (!request.signal.aborted) timer = setTimeout(load, next);
      }
    }
    void load();
    return () => { request.abort(); clearTimeout(timer); };
  }, [token, revision]);
  async function act(work,label=''){if(busy)return;setBusy(true);setProgress(label);setError('');try{await work();}catch(e){setError(e.message);}finally{setBusy(false);setProgress('');}}
  const resource=data?.resources.find(r=>r.id===assignment);
  const ssh = resource?.asset.protocol === "SSH";
  const selectedAccount = resource?.accounts.find(row=>row.id===account);
  const provider = selectedAccount?.platform?.toLowerCase();
  const accessPolicy = resource?.accessPolicies ? resource.accessPolicies[provider] : resource?.accessPolicy;
  const mysql = provider==='mysql';
  const discoveryKey = JSON.stringify([assignment, account, mode, accessReason.trim()]);
  const discovered = discovery?.key===discoveryKey ? discovery : null;
  const assignedNames = accessPolicy?.databases||[];
  const options = (discovered ? discovered.databases : assignedNames).filter(name => provider !== 'oracle' || name === selectedAccount.serviceName);
  const modeAllowed = !!accessPolicy?.modes?.includes(mode);
  const switching = current?.provider==='mysql'&&current.mode==='terminal';
  const selectedDatabase = options.includes(database) ? database : '';
  const optionalDatabase = mysql && mode==='terminal';
  async function loadDatabases() {
    await act(async()=>{
      const found=await api('/sessions/databases',token,'POST',{assignmentId:assignment,accountId:account,mode,reason:accessReason,...await connectionLocation(resource)});
      setDiscovery({key:discoveryKey,...found});
      setDatabase(previous=>found.databases.includes(previous)?previous:'');
    },'Checking available databases');
  }
  useEffect(() => {
    if (!pending?.setupToken) return;
    let live = true;
    setBusy(true);
    setError('');
    api('/auth/enrollment', pending.setupToken)
      .then(value => { if (live) setEnrollment(value); })
      .catch(error => { if (live) setError(error.message); })
      .finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [pending?.setupToken]);
  async function finish(event) {
    event.preventDefault();
    await act(async () => {
      const payload = { code, ...(pending.requiresPasswordChange ? { newPassword } : {}) };
      const result = await api('/auth/complete', pending.setupToken, 'POST', payload);
      setSignedOutMessage('');
      saveToken(result.token);
      navigateUser('/user/dashboard', { replace: true });
      onVerificationEnd();
      setEnrollment(null);
      setNewPassword('');
      setCode('');
    });
  }
  function logout() {
    return act(async () => {
      try {
        await api('/auth/logout', token, 'POST', {}, AbortSignal.timeout(10000));
        setSignedOutMessage('You signed out successfully.');
      } catch (error) {
        if (error.status === 401) setSignedOutMessage('Your session has ended.');
        else setError('You signed out on this device. PAM could not confirm that the server session closed.');
      }
      saveToken('');
      setData(null);
      setCurrent(null);
      setResult(null);

      navigateUser('/user/login', { replace: true });
    });
  }
  async function start(e){e.preventDefault();await act(async()=>{if (ssh) { const { launchUrl } = await api('/sessions/ssh', token, 'POST', { assignmentId: assignment, accountId: account, reason: accessReason, ...await sessionLocation(resource) }); window.location.assign(launchUrl); return; } const r=await api('/sessions',token,'POST',{assignmentId:assignment,accountId:account,...(selectedDatabase?{database:selectedDatabase}:{}),mode,reason:accessReason,...await sessionLocation(resource)});setCurrent(r.session);setCommand(r.session.provider==='oracle'?'SELECT 1 FROM DUAL;':r.session.provider!=='mongodb'?(r.session.databaseName?'SELECT 1;':'SHOW DATABASES;'):'{"find":"collection","filter":{}}');setResult(null);setRevision(n=>n+1);navigateUser(connectionPath(assignment,r.session.id,mode),{replace:true});},'Opening secure connection');}
  async function run(confirmed=false,statement=command){if(!current||busy)return;await act(async()=>{setConfirm(false);try{const r=await api('/sessions/'+current.id+'/query',token,'POST',{command:statement,confirmed});setResult(r);if(r.databaseName){setCurrent(session=>({...session,databaseName:r.databaseName}));setDatabase(r.databaseName);}}catch(e){if(e.status===409&&/Confirm this command/.test(e.message)){setConfirm(true);return;}if(e.code==='SCREEN_RECORDING_UNAVAILABLE'){setCurrent(null);setResult(null);setRevision(n=>n+1);}throw e;}},'Running command');}
  useEffect(()=>{
    if(!route.sessionId)setMode(route.mode);
    if(!data||!route.assetId)return;
    const found=data.resources.find(row=>row.id===route.assetId);
    if(!found)return;
    if(assignment!==found.id){
      setAssignment(found.id);setAccount(found.accounts[0]?.id||'');setDatabase('');setCurrent(null);setResult(null);
    }
    if(route.sessionId){
      const saved=sessions.find(row=>row.id===route.sessionId&&row.assignmentId===found.id&&row.resumable&&active(row));
      if(saved&&current?.id!==saved.id){setCurrent(saved);setMode(saved.mode);setDatabase(saved.databaseName);setAccount(saved.accountId);setCommand(saved.provider==='oracle'?'SELECT 1 FROM DUAL;':saved.provider!=='mongodb'?(saved.databaseName?'SELECT 1;':'SHOW DATABASES;'):'{"find":"collection","filter":{}}');setResult(null);}
    }else if(current){setCurrent(null);setResult(null);}
  },[route.assetId,route.sessionId,route.mode,data,sessions,assignment,current?.id]);
  useEffect(() => {
    if (!current?.id) return;
    let live = true;
    const id = current.id;
    const refresh = async () => {
      try {
        const status = await api('/sessions/' + id + '/recording-status', token);
        if (live) setVerifiedRecording(status.recording === 'active' ? id : null);
      } catch (cause) {
        if (!live) return;
        setVerifiedRecording(null);
        setError(cause.message);
        if ([401, 403, 404, 410, 503].includes(cause.status)) {
          setCurrent(null);
          setRevision(value => value + 1);
        }
      }
    };
    void refresh();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 10000);
    return () => { live = false; clearInterval(timer); };
  }, [current?.id, current?.provider, token]);

  async function showRecordedPage(page) {
    if (!current || busy) return;
    await act(async () => {
      const resultPage = await api('/sessions/' + current.id + '/query', token, 'POST', { page });
      setResult(resultPage);
    }, 'Opening result page');
  }

  async function disconnect(session) {
    await act(async()=>{
      await api('/sessions/'+session.id+'/end',token,'POST',{});
      setSessions(rows=>rows.map(row=>row.id===session.id?{...row,status:'ended',resumable:false}:row));
      if(current?.id===session.id||route.sessionId===session.id){
        setCurrent(null);
        setResult(null);

        setConfirm(false);
        navigateUser(connectionPath(session.assignmentId,null,session.mode),{replace:true});
      }
      setRevision(n=>n+1);
    },'Disconnecting session');
  }
  const button='inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--app-canvas)] px-4 py-2 text-xs font-semibold text-[var(--app-ink)] disabled:opacity-40';
  if (pending) return <UserSignIn {...{newPassword,setNewPassword,code,setCode,pending,enrollment,error,busy,finish}} onReset={() => {setEnrollment(null);setCode('');setNewPassword('');setError('');onVerificationEnd();}} onRetryEnrollment={() => act(async () => setEnrollment(await api('/auth/enrollment',pending.setupToken)))}/>;
  if (!token) return renderSignIn(error, signedOutMessage);
  return <UserWorkspace token={token} data={data} sessions={sessions} busy={busy} error={error} revision={revision} onRefresh={()=>setRevision(n=>n+1)} onPasswordChanged={()=>{saveToken('');setData(null);setCurrent(null);setError('Password changed. Sign in with your new password.');navigateUser('/user/login',{replace:true});}} onLogout={logout}><div className="grid gap-5 lg:grid-cols-[320px_1fr]"><aside className="space-y-4"><section className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="flex items-center gap-2 text-sm font-semibold"><Database size={16}/> Assigned assets</h2><form className="mt-4 space-y-3" onSubmit={start}><label className="block text-xs">Asset<select className="auth-input mt-2" required value={assignment} onChange={e=>{setAssignment(e.target.value);setAccount('');setAccessReason('');const r=data.resources.find(r=>r.id===e.target.value);setDatabase('');if(r)navigateUser(connectionPath(r.id));}}><option value="">Choose an assigned asset</option>{data?.resources.map(r=><option key={r.id} value={r.id}>{r.asset.name} · {protocolLabel(r.asset.protocol)}</option>)}</select></label>{resource&&!resource.supported&&<p className="rounded bg-amber-50 p-3 text-xs text-amber-900">This protocol is blocked until policy-enforced user access is supported.</p>}<label className="block text-xs">Account<select className="auth-input mt-2" required value={account} disabled={busy||!!current} onChange={e=>{setAccount(e.target.value);setDatabase('');setDiscovery(null);}}><option value="">Choose account</option>{resource?.accounts.map(a=><option key={a.id} value={a.id}>{a.title} · {a.username}</option>)}</select></label>{resource&&<p className="text-xs text-slate-600">{resource.smart?.locationRequired ? "Connecting requires your current location." : "PAM records your location in session details if you share it."}</p>}{!ssh&&<label className="block text-xs">Interface<select className="auth-input mt-2" disabled={busy||!!current} value={mode} onChange={e=>{setMode(e.target.value);navigateUser(connectionPath(assignment,null,e.target.value),{replace:true});}}><option value="web" disabled={!!accessPolicy&&!accessPolicy.modes?.includes("web")}>Web editor</option><option value="terminal" disabled={!!accessPolicy&&!accessPolicy.modes?.includes("terminal")}>Terminal</option></select></label>}{resource?.smart?.reasonRequired&&<label className="block text-xs">Business reason<textarea className="auth-input mt-2" required minLength={10} maxLength={1000} value={accessReason} onChange={e=>setAccessReason(e.target.value)}/></label>}{!ssh&&<><div className="up-database-picker">
  <label className="block text-xs">{switching?'Switch database':'Database'}
    <select className="auth-input mt-2" required={!optionalDatabase&&!current} disabled={busy||!!current&&!switching}
      value={current?.databaseName??selectedDatabase} onChange={event=>{
        const name=event.target.value;
        if(switching&&name){void run(false,'USE '+name);return;}
        setDatabase(name);
      }}>
      <option value="" disabled={!!current}>{current?'No database selected':optionalDatabase?'All assigned (no default database)':'Choose a database'}</option>
      {current?.databaseName&&!options.includes(current.databaseName)&&<option>{current.databaseName}</option>}
      {options.map(name=><option key={name}>{name}</option>)}
    </select>
  </label>
  {(mysql||accessPolicy?.allDatabases)&&!current&&<button type="button" className={button} disabled={busy||!accessPolicy?.enabled||!modeAllowed||!!resource.smart?.reasonRequired&&accessReason.trim().length<10} onClick={loadDatabases}><RefreshCw size={14}/>Check available databases</button>}
  <p className="text-xs text-slate-600">
    {resource?.smart?.approvalState==='pending'?'Your access request is waiting for approval.':
      resource?.smart?.approvalState==='required'?'Request approval in My Requests before connecting.':
      accessPolicy&&!modeAllowed?'This interface is disabled by your assignment. Choose a permitted interface.':
      discovered&&(!options.length||discovered.truncated)?(!options.length?'The saved account could not open any databases in your assignment.':'Only verified results within the display limit are shown.'):
      switching?'Choose an assigned database here or run USE in Terminal.':
      optionalDatabase&&!selectedDatabase?'Open Terminal without a default database, then choose an assigned database here or run USE.':
      accessPolicy?.allDatabases&&!discovered?'Check available databases to list databases this MongoDB account can access.':
      !current&&!selectedDatabase?'Choose a database before connecting.':
      resource?.smart?.approvalState==='approved'?'Access approved. Connect to the selected database.':'Only databases allowed by this assignment are shown.'}
  </p>
</div>
{progress&&<OperationProgress label={progress}/>}
{accessPolicy&&<div className="rounded bg-slate-50 p-3 text-[11px] leading-5 text-slate-600">{accessPolicy.maxCommands} commands / session · {accessPolicy.maxDailyCommands} / day<br/>{accessPolicy.sessionMinutes} minute sessions · {accessPolicy.idleMinutes} minute idle timeout<br/>{accessPolicy.allowedOperations.join(', ')}</div>}</>}{ssh&&<p className="text-xs text-slate-600">SSH sessions are recorded.</p>}<button className={button+' w-full'} disabled={busy||!resource?.supported||!!current||!account||(ssh ? !resource.smart?.eligible : !accessPolicy?.enabled||!modeAllowed||(!optionalDatabase&&!selectedDatabase))}><Play size={13}/> Connect</button></form>{data&&!data.resources.length&&<p className="mt-4 text-xs text-slate-500">No assets assigned. Contact your administrator.</p>}</section><section className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="text-sm font-semibold">My sessions</h2>{sessions.filter(s=>s.resumable&&active(s)).map(s=><div key={s.id} className="mt-3 flex gap-2 text-xs"><button className="flex-1 truncate text-left text-[var(--app-ink)]" onClick={()=>{navigateUser(connectionPath(s.assignmentId,s.id));}}>{s.provider} · {s.databaseName||'No database selected'} · {s.commandCount} commands</button><button disabled={busy} onClick={()=>disconnect(s)}>Close</button></div>)}</section></aside><section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5"><header className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold"><span className="flex items-center gap-2">{mode==='terminal'?<Terminal size={17}/>:<Globe size={17}/>}{current?`${current.provider} · ${current.databaseName||'No database selected'}`:'Choose an asset to connect'}</span>{current&&<div className="flex flex-wrap items-center gap-2"><SessionCountdown key={current.id} deadline={current.deadline}/><button type="button" className={button} disabled={busy} onClick={()=>disconnect(current)}><Unplug size={15}/> Disconnect</button></div>}</header>{current?<>{verifiedRecording === current.id && <p role="status" className="recording-indicator mb-3 inline-flex items-center gap-2 rounded-full border px-2 py-1 text-xs font-semibold" data-live="true"><span aria-hidden="true" className="size-2 rounded-full bg-current"/>Live recording</p>}<p className="mb-3 text-[11px] text-slate-500">Only permitted commands can run. {current.provider==='mysql'&&current.mode==='terminal'&&!current.databaseName&&'Use SHOW DATABASES to list permitted databases or USE database_name to select one. '}Each command runs independently; transactions and temporary-table workflows are not supported. Command values are excluded from administrator audits.</p>{["postgresql","oracle","mssql"].includes(current.provider)&&<p className="mb-3 text-xs">Use the operations allowed by your assignment. UPDATE and DELETE require a WHERE column = value condition.</p>}<textarea className={"w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs"+(mode==='terminal'?' user-terminal__input':'')} rows={6} aria-label="User database command" value={command} maxLength={16000} disabled={busy} onChange={e=>setCommand(e.target.value)} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run();}}}/><div className="my-3 flex justify-end"><button className={button} disabled={busy||!command.trim()} onClick={()=>run()}><Play size={13}/>{busy?'Running…':'Run command'}</button></div>{result && <RecordedDatabaseResult result={result} busy={busy} onPage={showRecordedPage}/>} {confirm&&<div role="alertdialog" aria-label="Confirm database change" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950"><p>This command changes data or structure. Execute it?</p><div className="mt-3 flex gap-3"><button className={button} disabled={busy} onClick={()=>run(true)}>Confirm execution</button><button disabled={busy} onClick={()=>setConfirm(false)}>Cancel</button></div></div>}</>:<div className="grid min-h-72 place-items-center text-xs text-slate-400">Your policy-enforced database session appears here.</div>}</section></div></UserWorkspace>;
}
