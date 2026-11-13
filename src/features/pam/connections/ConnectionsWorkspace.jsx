import { useEffect, useState } from 'react';
import { Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import { connectionPaths } from '../routes.mjs';
import { navigateBrowser, useBrowserRoute } from '../useBrowserRoute';
import { Modal } from '../users/UserImportDialogs';
import { Field, primary, secondary } from '../users/UserUi';
import { connectionApi } from './connectionApi';
import AssetForm from './AssetForm';
import AccountConnectionInventory from './AccountConnectionInventory';
import './connections.css';
import ConnectionNavigation from './ConnectionNavigation';
import { AssetsPanel, AssignmentsPanel, SessionsPanel } from './ConnectionPanels';
export default function ConnectionsWorkspace({ accessToken }) {
  const view = useBrowserRoute().connectionView;
  const [data, setData] = useState({ assets: [], total: 0, counts: {} }), [catalog, setCatalog] = useState({ assets: [], accounts: [], users: [] }), [sessions, setSessions] = useState([]), [capability, setCapability] = useState(false);
  const [query, setQuery] = useState(''), [search, setSearch] = useState(''), [protocol, setProtocol] = useState('All'), [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [modal, setModal] = useState(null);
  const [assignmentAsset, setAssignmentAsset] = useState(null);
  const [assetId, setAssetId] = useState(''), [subject, setSubject] = useState(''), [launchAccount, setLaunchAccount] = useState('');
  const api = (path = '', method, body) => connectionApi(accessToken, path, method, body);
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    Promise.all([api(`?${new URLSearchParams({ query: search, protocol, page: String(page) })}`), api('/catalog'), api('/sessions'), api('/capabilities'), api('/mysql/sessions'), api('/mongodb/sessions')]).then(([list, options, remote, capabilities, mysql, mongo]) => { if (active) { setData(list); setCatalog(options); setSessions([...remote.sessions, ...mysql.sessions.map(session => ({ ...session, kind: 'mysql' })), ...mongo.sessions.map(session => ({ ...session, kind: 'mongodb' }))].sort((a,b) => new Date(b.createdAt)-new Date(a.createdAt))); setCapability(capabilities.gatewayConfigured); } }).catch(err => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, search, protocol, page, revision]);
  useEffect(() => { const timer = setInterval(() => { if (document.visibilityState === 'visible') setRevision(value => value + 1); }, 30000); return () => clearInterval(timer); }, []);
  useEffect(() => { setSubject(''); }, [view]);
  async function act(work, message) { setBusy(true); setError(''); setNotice(''); try { await work(); setNotice(message || 'Changes saved.'); setModal(null); setRevision(value => value + 1); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  const selectedAsset = catalog.assets.find(asset => asset.id === assetId);
  const currentAsset = assignmentAsset?.id === assetId ? assignmentAsset : data.assets.find(asset => asset.id === assetId);
  useEffect(() => { let active = true; setAssignmentAsset(null); if (assetId) api('/assets/'+assetId).then(result => { if (active) setAssignmentAsset(result.asset); }).catch(err => { if (active) setError(err.message); }); return () => { active = false; }; }, [assetId, accessToken, revision]);
  const selectedAccounts = currentAsset?.assignments.filter(link => link.kind === 'account') || [];
  const selectedUsers = currentAsset?.assignments.filter(link => link.kind === 'user') || [];
  const subjectName = link => link.kind === 'user' ? catalog.users.find(user => user.id === link.subjectId)?.displayName || 'Unavailable user' : catalog.accounts.find(account => account.id === link.subjectId && account.type === link.accountType)?.title || 'Unavailable account';
  function pickAsset(id) { setAssetId(id); setSubject(''); const item = catalog.assets.find(asset => asset.id === id); setSearch(item?.host || ''); setQuery(item?.host || ''); setProtocol('All'); setPage(1); }
  function openLaunch(asset) { setLaunchAccount(''); setModal({ type: 'launch', asset }); setError(''); }
  async function launch() {
    if (!launchAccount || busy) return;
    const popup = window.open('about:blank', '_blank');
    if (!popup) { setError('Allow popups for this site to open the remote session.'); return; }
    popup.opener = null; popup.document.title = 'Opening secure session'; popup.document.body.textContent = 'Authorizing remote session…';
    await act(async () => { try { const result = await api(`/assets/${modal.asset.id}/launch`, 'POST', { assignmentId: launchAccount }); popup.location.replace(result.launchUrl); } catch (err) { popup.close(); throw err; } }, 'Gateway access authorized. The gateway window will show the actual connection result.');
  }
  async function viewAudit(id, kind) { setBusy(true); setError(''); try { const result = await api('/'+kind+'/sessions/'+id+'/events'); setModal({ type: 'audit', events: result.events }); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  function remove(kind, id, label) { setError(''); setModal({ type: 'delete', kind, id, label }); }
  return <div className={"connections-workspace pam-users connection-view-"+view}>
    <header className="connection-header"><div><span className="connection-kicker">ACCESS WORKSPACE</span><h1>{{ connections: 'Connections', assets: 'Assets', accounts: 'Account assignments', users: 'User assignments', sessions: 'Sessions' }[view]}</h1><p>{{ connections: 'Your vault. One secure connection away.', assets: 'Manage destinations and their access.', accounts: 'Link vault accounts to the right destinations.', users: 'Control who is assigned to each asset.', sessions: 'Monitor access and manage live sessions.' }[view]}</p></div><div className="flex flex-wrap gap-2"><button className={secondary} disabled={loading || busy} onClick={() => setRevision(value => value + 1)}><RefreshCw size={15}/> Refresh</button>{['connections', 'assets'].includes(view) && <button className={primary} disabled={busy} onClick={() => { if (view === 'connections') { navigateBrowser('/accounts/new'); return; } setError(''); setModal({ type: 'asset' }); }}><Plus size={15}/>{view === 'connections' ? 'Add account' : 'Add asset'}</button>}</div></header>
    <div className="connection-layout"><div className="connection-mobile-nav"><ConnectionNavigation onNavigate={() => { setError(''); setNotice(''); }}/></div>
    <main className="min-w-0 space-y-4">
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}{notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {view === 'connections' && <AccountConnectionInventory accessToken={accessToken} refreshKey={revision}/>}
      {view === 'assets' && <AssetsPanel data={data} loading={loading} busy={busy} protocol={protocol} setProtocol={setProtocol} query={query} setQuery={setQuery} onReset={() => { setSearch(''); setQuery(''); setProtocol('All'); setPage(1); }} onSearch={() => { setSearch(query); setPage(1); }} page={page} setPage={setPage} onEdit={asset => { setError(''); setModal({ type: 'asset', asset }); }} onRemove={asset => remove('assets', asset.id, asset.name)} onConnect={openLaunch} onAssign={asset => { pickAsset(asset.id); navigateBrowser(connectionPaths.accounts); }}/>}
      {['accounts', 'users'].includes(view) && <AssignmentsPanel view={view} catalog={catalog} assetId={assetId} pickAsset={pickAsset} currentAsset={currentAsset} subject={subject} setSubject={setSubject} busy={busy} selectedAsset={selectedAsset} links={view === 'accounts' ? selectedAccounts : selectedUsers} subjectName={subjectName} onRemove={link => remove('assignments', link.id, subjectName(link))} onSubmit={() => { const [accountType, id] = subject.split(':'); act(() => api('/assets/'+assetId+'/assignments', 'POST', view === 'users' ? { kind: 'user', subjectId: subject } : { kind: 'account', accountType, subjectId: id }), 'Assignment saved.'); }}/>}
      {view === 'sessions' && <SessionsPanel sessions={sessions} catalog={catalog} busy={busy} onAudit={viewAudit} onEnd={session => setModal({ type: 'end', id: session.id, kind: session.kind })}/>}
    </main></div>
    {modal && <Modal title={modal.type === 'asset' ? modal.asset ? 'Edit asset' : 'Add asset' : modal.type === 'launch' ? 'Start connection' : modal.type === 'audit' ? 'Database session audit' : modal.type === 'end' ? 'Revoke remote session?' : 'Remove '+modal.label+'?'} onClose={() => { if (!busy) setModal(null); }} footer={<span className="text-[10px] text-slate-400">Administrator access · Changes are audited</span>}>
      {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {modal.type === 'asset' && <AssetForm initial={modal.asset} busy={busy} onCancel={() => setModal(null)} onSave={(body, id) => act(() => api('/assets'+(id ? '/'+id : ''), id ? 'PUT' : 'POST', body), 'Asset saved.')}/>}
      {modal.type === 'launch' && <div className="space-y-4"><p className="text-sm text-slate-600">{modal.asset.name} · {modal.asset.protocol} · {modal.asset.host}:{modal.asset.port}</p>{['SSH', 'RDP'].includes(modal.asset.protocol) ? <>{!capability && <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Gateway configuration is required. Ask your operator to enable the gateway and approve this destination.</p>}<Field label="Assigned vault account"><select className="auth-input mt-2" value={launchAccount} onChange={e => setLaunchAccount(e.target.value)}><option value="">Select account</option>{modal.asset.assignments.filter(link => link.kind === 'account' && link.accountType === 'server').map(link => <option key={link.id} value={link.id}>{subjectName(link)}</option>)}</select></Field><p className="text-xs leading-5 text-slate-500">A secure gateway window opens. SSH requires a pinned host key; RDP verifies its certificate. Clipboard and file transfers are disabled.</p><button className={primary} disabled={busy || !launchAccount || !capability} onClick={launch}><ShieldCheck size={14}/> Open secure session</button></> : <p className="rounded-lg bg-amber-50 p-4 text-sm leading-6 text-amber-800">Native SQL sessions need a database client or a managed web SQL endpoint. This SSH/RDP gateway does not execute SQL queries.</p>}</div>}
      {modal.type === 'audit' && <div className="space-y-3"><p className="text-xs text-slate-500">Command text and literals are not stored. Operations, timing, outcomes and connection IP are audited.</p>{modal.events.map(event => <div key={event.id} className="rounded-lg border border-slate-200 p-3 text-xs"><strong>{event.eventType.replace(/^user\.(mysql|mongo)\./, '')}</strong><p className="mt-1 text-slate-400">{new Date(event.occurredAt).toLocaleString()} &middot; {event.ipAddress || 'Unknown IP'}</p><p className="mt-1 text-slate-600">{event.metadata.operation || 'Session event'} &middot; {event.metadata.durationMs ?? '-'} ms &middot; {event.metadata.returnedRows ?? '-'} rows</p></div>)}</div>}
      {['delete', 'end'].includes(modal.type) && <div><p className="mb-4 text-sm leading-6 text-slate-600">{modal.type === 'end' ? 'The selected connection will be terminated. Gateway sessions are confirmed ended after revocation succeeds.' : 'Linked records must be removed first. Assets with session history must be disabled instead of deleted.'}</p><div className="flex justify-end gap-2"><button className={secondary} disabled={busy} onClick={() => setModal(null)}>Cancel</button><button className={primary} disabled={busy} onClick={() => act(() => modal.type === 'end' ? api((['mysql', 'mongodb'].includes(modal.kind) ? '/'+modal.kind : '')+`/sessions/${modal.id}/end`, 'POST', {}) : api(`/${modal.kind}/${modal.id}`, 'DELETE'), modal.type === 'end' ? 'Session revoked.' : 'Record removed.')}>{modal.type === 'end' ? 'Revoke session' : 'Remove'}</button></div></div>}
    </Modal>}
  </div>;
}
