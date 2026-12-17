import { useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, CircleHelp, LoaderCircle, Network, Pencil, Plus, RefreshCw, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { directoryApi } from '../identity-providers/directoryApi';
import { userApi } from './userApi';
import { primary, secondary, Status } from './UserUi';
import { Modal } from './UserImportDialogs';
import DirectoryConnectionForm from './DirectoryConnectionForm';
const titles = { ad: 'Active Directory', entra: 'Microsoft Entra ID', google_workspace: 'Google Workspace' };
const messages = {
  DIRECTORY_TARGET_NOT_ALLOWED: 'The directory hostname and port need to be added to the operator allowlist.',
  DIRECTORY_ADDRESS_NOT_ALLOWED: 'The directory IP is blocked or is not in the operator allowlist.',
  DIRECTORY_CONNECTION_OR_SEARCH_FAILED: 'Unable to authenticate or read users. Check the directory URL, certificate, credentials and read permissions.',
  DIRECTORY_PROVIDER_FAILED: 'The directory provider could not complete the request. Check connectivity, credentials and read permissions.',
  DIRECTORY_TIMEOUT: 'The directory timed out. Check connectivity and retry with a narrower search.',
  DIRECTORY_RESULT_LIMIT: 'Too many directory results. Narrow the search by name or email.',
  DIRECTORY_KEY_NOT_CONFIGURED: 'The server directory-encryption key is not configured. Contact your operator.',
  DIRECTORY_SECRET_REQUIRED: 'Enter credentials for the new connection.',
  DIRECTORY_CONNECTION_IN_USE: 'This connection has imported users, history or pending jobs and cannot be deleted.',
  DIRECTORY_SOURCE_IN_USE: 'This directory source already has imported users. Create another connection to change the source.',
  ENTRA_PERMISSION_OR_CONNECTION_FAILED: 'Check the Entra tenant, application credentials, read permissions and administrator consent.',
  ENTRA_THROTTLED: 'Microsoft is limiting requests. Wait briefly, then retry.',
  GOOGLE_DIRECTORY_AUTH_OR_PERMISSION_FAILED: 'Check Workspace delegated access, directory read permissions and the service account key.',
};
export default function DirectoryUserOnboarding({ accessToken, provider, busy: parentBusy, compact = false, onPreview }) {
  const [connections, setConnections] = useState([]), [selected, setSelected] = useState(''), [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true), [phase, setPhase] = useState(''), [error, setError] = useState(null), [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(false), [editingConnection, setEditingConnection] = useState(null), [testStates, setTestStates] = useState({}), [help, setHelp] = useState(false), [remove, setRemove] = useState(false);
  const generation = useRef(0), mounted = useRef(true);
  const busy = parentBusy || loading || Boolean(phase);
  const connection = connections.find(item => item.id === selected);
  const testStatus = connection ? testStates[selected] === 'failed' ? 'failed' : (connection.lastTestAt ? 'passed' : 'untested') : 'untested';
  async function load(preferred) {
    const version = ++generation.current; setLoading(true);
    try {
      const data = await userApi(accessToken, `/directories?provider=${provider}`);
      if (mounted.current && version === generation.current) { setConnections(data.connections); setSelected(current => data.connections.some(item => item.id === (preferred || current)) ? preferred || current : data.connections[0]?.id || ''); }
    } finally { if (mounted.current && version === generation.current) setLoading(false); }
  }
  useEffect(() => {
    mounted.current = true; setConnections([]); setSelected(''); setEditing(false); setError(null); setNotice(''); onPreview(null);
    load().catch(err => { if (mounted.current) setError(err); });
    return () => { mounted.current = false; generation.current++; };
  }, [accessToken, provider]);
  async function act(label, work) {
    if (busy) return;
    setPhase(label); setError(null); setNotice('');
    try { await work(); } catch (err) { if (mounted.current) setError(err); }
    finally { if (mounted.current) setPhase(''); }
  }
  async function save(body, id) {
    await act('Verifying credentials and saving…', async () => {
      const result = await userApi(accessToken, id ? `/directories/${id}` : '/directories', id ? 'PUT' : 'POST', body);
      if (!mounted.current) return;
      setEditing(false); setEditingConnection(null); setTestStates(current => ({ ...current, [result.connection.id]: undefined })); onPreview(null);
      await load(result.connection.id); setNotice('Connection verified and saved. Search for users below.');
    });
  }
  async function test() {
    onPreview(null);
    await act('Testing connection…', async () => {
      try { await directoryApi(accessToken, `/${selected}/test`, 'POST', {}); if (!mounted.current) return; setTestStates(current => ({ ...current, [selected]: undefined })); await load(selected); setNotice('Authentication and directory search succeeded.'); }
      catch (err) { if (mounted.current) setTestStates(current => ({ ...current, [selected]: 'failed' })); throw err; }
    });
  }
  return <section className="directory-connect overflow-hidden rounded-xl border border-slate-200 bg-white">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5"><div className="flex items-center gap-3"><span className="rounded-xl bg-teal-50 p-2.5 text-[#155968]"><Network size={20}/></span><div><h2 className="font-semibold text-slate-900">{compact ? 'Directory connection' : titles[provider]}</h2>{!compact && <p className="mt-1 text-xs text-slate-500">Connect, verify and select users</p>}</div></div><div className="flex flex-wrap gap-2"><button aria-label="Directory setup guide" className={secondary} onClick={() => setHelp(true)}><CircleHelp size={15}/> Setup guide</button><button className={primary} disabled={busy} onClick={() => { setEditingConnection(null); setEditing(true); setError(null); onPreview(null); }}><Plus size={15}/> New connection</button></div></div>
    <div className="space-y-4 p-5">
      {!compact && <div className="grid grid-cols-3 gap-2">{[['Connect', Boolean(connection)], ['Verify', testStatus === 'passed'], ['Preview & import', false]].map(([label, complete], index) => <div key={label} className={'flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-medium '+(complete ? 'bg-teal-50 text-[#155968]' : 'bg-slate-50 text-slate-400')}><span className="grid size-5 shrink-0 place-items-center rounded-full border border-current text-[10px]">{complete ? <Check size={12}/> : index + 1}</span>{label}</div>)}</div>}
      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><p>{messages[error.message] || error.message}</p>{error.requestId && <p className="mt-1 font-mono text-[10px] text-rose-500">Reference: {error.requestId}</p>}</div>}
      {notice && <p role="status" className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800"><CheckCircle2 size={15}/>{notice}</p>}
      {phase && <p role="status" className="flex items-center gap-2 text-xs text-[#155968]"><LoaderCircle size={14} className="animate-spin"/>{phase}</p>}
      {editing && <DirectoryConnectionForm key={editingConnection?.id || 'new'} provider={provider} connection={editingConnection} busy={busy} onSave={save} fieldErrors={error?.errors || []} onCancel={() => { setEditing(false); setEditingConnection(null); setError(null); }}/>}
      {(!compact || (!editing && connections.length > 0)) && <div className="flex flex-wrap items-end gap-2"><label className="min-w-48 flex-1 text-xs font-semibold text-slate-600">Saved connection<select className="auth-input mt-2" value={selected} disabled={busy || loading} onChange={e => { setSelected(e.target.value); setQuery(''); setError(null); setNotice(''); setEditing(false); onPreview(null); }}><option value="">{loading ? 'Loading…' : 'Select a connection'}</option>{connections.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><button className={secondary} aria-label="Refresh connections" disabled={busy || loading} onClick={() => act('Refreshing connections…', () => load())}><RefreshCw size={15}/></button><button className={secondary} disabled={busy || !connection} onClick={test}><ShieldCheck size={15}/> Test</button>{connection && <><button className={secondary} aria-label="Edit selected connection" disabled={busy} onClick={() => { setEditingConnection(connection); setEditing(true); setError(null); onPreview(null); }}><Pencil size={15}/></button><button className={secondary} aria-label="Delete selected connection" disabled={busy} onClick={() => setRemove(true)}><Trash2 size={15}/></button></>}</div>}
      {connection && (!compact || !editing) && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"><span className="max-w-full truncate text-[11px] text-slate-500">{connection.configuration.serverUrl || connection.configuration.delegatedAdmin || connection.configuration.tenantId}</span><Status tone={testStatus === 'passed' ? 'green' : testStatus === 'failed' ? 'red' : 'amber'}>{testStatus === 'passed' ? 'Verified' : testStatus === 'failed' ? 'Test failed' : 'Test required'}</Status></div>}
      {!loading && !connections.length && !editing && <button className="w-full rounded-xl border border-dashed border-teal-200 bg-teal-50/30 py-8 text-center text-sm font-medium text-[#155968]" onClick={() => setEditing(true)}>Add your first directory connection</button>}
      {(!compact || (connection && !editing)) && <><form onSubmit={event => { event.preventDefault(); if (!selected || testStatus !== 'passed') return; act('Searching and validating directory users…', async () => { onPreview(null); const data = await userApi(accessToken, `/directories/${selected}/preview`, 'POST', { query: query.trim() }); if (mounted.current) { onPreview(data.preview); setNotice(compact ? '' : `${data.preview.rows.length} users found. ${data.preview.ready} ready to import.`); } }); }} className="flex flex-wrap gap-3 border-t border-slate-100 pt-4"><input aria-label="Search directory users" className="auth-input min-w-48 flex-1" disabled={busy || editing || !connection || testStatus !== 'passed'} value={query} maxLength={120} onChange={e => { setQuery(e.target.value); onPreview(null); }} placeholder="Search name or email"/><button className={primary} disabled={busy || editing || !selected || testStatus !== 'passed'}><Search size={15}/> Preview users</button></form>
      <p className="text-[11px] text-slate-400">Up to 1,000 users per preview. Disabled and duplicate users are excluded.</p></>}
    </div>
    {help && <Modal title={`${titles[provider]} setup`} subtitle="Use a dedicated directory reader" onClose={() => setHelp(false)}><ol className="list-decimal space-y-3 pl-5 text-sm leading-6 text-slate-600">{(provider === 'ad' ? ['Use LDAPS (636) or LDAP with mandatory STARTTLS (389). Trust the directory CA; certificate verification stays enabled.', 'Enter the directory URL, Base DN and a read-only bind account. Your operator must allow the hostname, port and resolved IP.', 'Verify and save, then search for users. Review mapped fields and select the users to import.'] : provider === 'entra' ? ['Register an Entra application and provide its tenant ID, client ID and client secret.', 'Grant the Microsoft Graph User.Read.All application permission and administrator consent.', 'Verify and save, then preview and select users.'] : ['Create a Google service account with Admin SDK Directory API access.', 'Authorize https://www.googleapis.com/auth/admin.directory.user.readonly through domain-wide delegation and use a delegated administrator who can read users.', 'Paste the JSON key, verify and save, then preview users.']).map(step => <li key={step}>{step}</li>)}</ol><p className="mt-4 rounded-lg bg-teal-50 p-3 text-xs leading-5 text-[#155968]">Directory passwords are never copied. Imported users keep directory provenance and the User type. User sign-in remains outside this provisioning workflow.</p></Modal>}
    {remove && <Modal title="Delete this connection?" subtitle={connection?.title} onClose={() => setRemove(false)} footer={<><button className={secondary} disabled={busy} onClick={() => setRemove(false)}>Cancel</button><button className={primary} disabled={busy} onClick={() => act('Deleting connection…', async () => { await directoryApi(accessToken, `/${selected}`, 'DELETE'); if (!mounted.current) return; setRemove(false); onPreview(null); await load(); setNotice('Connection deleted.'); })}>Delete connection</button></>}><p className="text-sm text-slate-600">Connections linked to imported users, history or pending jobs cannot be deleted. Existing user records are preserved.</p>{error && <p role="alert" className="mt-3 text-sm text-rose-700">{messages[error.message] || error.message}</p>}</Modal>}
  </section>;
}
