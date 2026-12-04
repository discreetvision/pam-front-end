import { protocolLabel } from '../../../utils/protocolLabels';
import { sessionLocation } from "../../workspace/browserLocation";
import { useEffect, useState } from 'react';
import { Cable, Monitor, Plus, RefreshCw, ShieldCheck, Terminal } from 'lucide-react';
import { navigateBrowser, useBrowserRoute } from '../useBrowserRoute';
import { Modal } from '../users/UserImportDialogs';
import { Field, primary, secondary } from '../users/UserUi';
import { connectionApi } from './connectionApi';
import AssetForm from './AssetForm';
import VaultOnboardingForm, { VaultOnboardingStatus } from './VaultOnboardingForm';
import AccountConnectionInventory from './AccountConnectionInventory';
import AwsCloudWorkspace from '../AwsCloudWorkspace';
import './connections.css';
import ConnectionNavigation from './ConnectionNavigation';
import ConnectionRecordingDialog from './ConnectionRecordingDialog';
import LiveSessionVideoDialog from './LiveSessionVideoDialog';

import { AssetsPanel, GatewayAccounts, SessionDetails, SessionsPanel } from './ConnectionPanels';
export default function ConnectionsWorkspace({ accessToken }) {
  const { connectionView: view, awsAccountId } = useBrowserRoute();
  const [vaultOnboarding, setVaultOnboarding] = useState({ enabled: false, status: 'unconfigured' });
  const [data, setData] = useState({ assets: [], total: 0, counts: {} }), [catalog, setCatalog] = useState({ assets: [], accounts: [], users: [] }), [sessions, setSessions] = useState([]), [capability, setCapability] = useState(false);
  const [sessionGroups, setSessionGroups] = useState([]);
  const [query, setQuery] = useState(''), [search, setSearch] = useState(''), [protocol, setProtocol] = useState('All'), [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [modal, setModal] = useState(null);
  const [launchAccount, setLaunchAccount] = useState('');
  const [recording, setRecording] = useState(null);
  const api = (path = '', method, body) => connectionApi(accessToken, path, method, body);
  useEffect(() => {
    if (view === 'aws') return;
    let active = true; setLoading(true); setError('');
    const main = view === 'sessions' ? api('/sessions/history').then(history => {
      if (active) { setSessions(history.sessions); setSessionGroups(history.groups); }
    }) : Promise.all([api(`?${new URLSearchParams({ query: search, protocol, page: String(page) })}`), api('/catalog')]).then(([list, options]) => {
      if (active) { setData(list); setCatalog(options); }
    });
    main.catch(err => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); });
    api('/capabilities').then(capabilities => {
      if (!active) return;
      setCapability(capabilities.gatewayConfigured);
      setVaultOnboarding({ enabled: capabilities.vaultOnboarding, status: capabilities.vaultStatus || 'unconfigured' });
    }).catch(() => {
      if (!active) return;
      setCapability(false);
      setVaultOnboarding(previous => previous.status === 'unconfigured' ? previous : { ...previous, status: 'unavailable' });
    });
    return () => { active = false; };
  }, [accessToken, search, protocol, page, revision, view]);
  useEffect(() => { const timer = setInterval(() => { if (document.visibilityState === 'visible') setRevision(value => value + 1); }, 30000); return () => clearInterval(timer); }, []);
  async function act(work, message) { setBusy(true); setError(''); setNotice(''); try { await work(); setNotice(message || 'Changes saved.'); setModal(null); setRevision(value => value + 1); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  const subjectName = link => link.kind === 'user' ? catalog.users.find(user => user.id === link.subjectId)?.displayName || 'Unavailable user' : catalog.accounts.find(account => account.id === link.subjectId && account.type === link.accountType)?.title || 'Unavailable account';
  function openLaunch(asset) { setLaunchAccount(''); setModal({ type: 'launch', asset }); setError(''); }
  async function launch() {
    if (!launchAccount || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api(`/assets/${modal.asset.id}/launch`, 'POST', { assignmentId: launchAccount, ...await sessionLocation() });
      window.location.assign(result.launchUrl);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  function remove(kind, id, label) { setError(''); setModal({ type: 'delete', kind, id, label }); }
  const [title, description, ViewIcon] = {
    connections: ['Make Connection', 'Launch a session with a saved account.', Cable],
    assets: ['All Asset', 'Saved resources and managed destinations.', Monitor],
    sessions: ['Sessions', 'Live connections and recording history.', Terminal],
  }[view] || ['All Asset', '', Monitor];

  return <div className={"connections-workspace pam-users connection-view-"+view}>
    {view !== 'aws' && <header className="connection-header">
      <div className="connection-heading">
        <span className="connection-heading-icon"><ViewIcon size={21} aria-hidden="true"/></span>
        <div><h1>{title}</h1><p>{description}</p></div>
      </div>
      <div className="connection-header-actions">
        <button className={secondary} disabled={loading || busy} onClick={() => setRevision(value => value + 1)}><RefreshCw size={15}/> Refresh</button>
        {view === 'connections' && <button className={primary} onClick={() => navigateBrowser('/accounts/new')}><Plus size={15}/> Add account</button>}
        {view === 'assets' && <button className={primary} disabled={busy} onClick={() => { setError(''); setModal({ type: 'asset' }); }}><Plus size={15}/> Add asset</button>}
      </div>
    </header>}
    <div className="connection-layout"><div className="connection-mobile-nav"><ConnectionNavigation onNavigate={() => { setError(''); setNotice(''); }}/></div>
    <main className="min-w-0 space-y-4">
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}{notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {view === 'aws' && <AwsCloudWorkspace key={awsAccountId || 'all'} token={accessToken} accountId={awsAccountId}
        onAssign={(profileId, brokerId) => navigateBrowser('/smart-groups/assignments/new?' + new URLSearchParams({ awsRole: profileId, broker: brokerId }))}/>}
      {view === 'connections' && <AccountConnectionInventory accessToken={accessToken} refreshKey={revision}/>}
      {view === 'assets' && <div className="connection-asset-sections">
        <section aria-labelledby="saved-resources-title">
          <div className="connection-asset-section-heading">
            <h2 id="saved-resources-title">Saved Resources</h2>
          </div>
          <AccountConnectionInventory accessToken={accessToken} refreshKey={revision} mode="assets"/>
        </section>
        <section aria-labelledby="managed-destinations-title">
          <div className="connection-asset-section-heading">
            <h2 id="managed-destinations-title">Managed Destinations</h2>
          </div>
          {vaultOnboarding.enabled && vaultOnboarding.status !== 'unconfigured' && <VaultOnboardingStatus state={vaultOnboarding} busy={busy} onOpen={() => { setError(''); setModal({ type: 'vault-onboard' }); }}/>}
          <AssetsPanel data={data} loading={loading} busy={busy} protocol={protocol} setProtocol={setProtocol} query={query} setQuery={setQuery}
            onReset={() => { setSearch(''); setQuery(''); setProtocol('All'); setPage(1); }}
            onSearch={() => { setSearch(query); setPage(1); }} page={page} setPage={setPage}
            onEdit={asset => { setError(''); setModal({ type: 'asset', asset }); }}
            onRemove={asset => remove('assets', asset.id, asset.name)} onConnect={openLaunch}
            onGatewayAccounts={asset => { setError(''); setModal({ type: 'gateway-accounts', asset }); }}/>
        </section>
      </div>}
      {view === 'sessions' && <SessionsPanel sessions={sessions} groups={sessionGroups} loading={loading} busy={busy}
        onDetails={session => setModal({ type: 'session-details', session })} onRecording={async selected => {
          if (selected.action !== "watch-remote") return setRecording(selected);
          setError("");
          try { const { watchUrl } = await api("/sessions/" + selected.id + "/watch-remote", "POST", {}); window.location.assign(watchUrl); }
          catch (cause) { setError(cause.message); }
        }}/>}
    </main></div>
    {view === 'sessions' && recording && (recording.action === 'watch' ?
      <LiveSessionVideoDialog token={accessToken} session={recording} onClose={() => setRecording(null)}/> :
      <ConnectionRecordingDialog token={accessToken} recording={recording} onClose={() => setRecording(null)}/>)}
    {modal?.type === 'session-details' && <Modal title="Session details" subtitle={modal.session.accountTitle || modal.session.assetName}
      onClose={() => { if (!busy) setModal(null); }}>
      {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <SessionDetails session={modal.session} groups={sessionGroups} busy={busy}
        onEnd={session => setModal({ type: 'end', id: session.id, kind: session.kind === 'remote' ? undefined : session.kind })}/>
    </Modal>}
    {modal && modal.type !== 'session-details' && <Modal title={modal.type === 'vault-onboard' ? 'Onboard MySQL asset' : modal.type === 'gateway-accounts' ? 'Gateway accounts' : modal.type === 'asset' ? modal.asset ? 'Edit asset' : 'Add asset' : modal.type === 'launch' ? 'Start connection' : modal.type === 'end' ? 'Revoke remote session?' : 'Remove '+modal.label+'?'} onClose={() => { if (!busy) setModal(null); }} footer={<span className="text-[10px] text-slate-400">Administrator access · Changes are audited</span>}>
      {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {modal.type === 'vault-onboard' && <VaultOnboardingForm busy={busy} error={error} onCancel={() => setModal(null)} onSave={body => act(() => api('/onboard/mysql', 'POST', body), 'Credential vaulted. The destination is awaiting broker activation.')}/>}
      {modal.type === 'asset' && <AssetForm initial={modal.asset} busy={busy} onCancel={() => setModal(null)} onSave={(body, id) => act(() => api('/assets'+(id ? '/'+id : ''), id ? 'PUT' : 'POST', body), 'Asset saved.')}/>}
      {modal.type === 'gateway-accounts' && <GatewayAccounts asset={modal.asset} accounts={catalog.accounts} busy={busy} onLink={account => act(() => api('/assets/'+modal.asset.id+'/assignments', 'POST', { kind: 'account', accountType: account.type, subjectId: account.id }), 'Gateway account linked.')} onUnlink={link => remove('assignments', link.id, subjectName(link))}/>}
      {modal.type === 'launch' && <div className="space-y-4"><p className="text-sm text-slate-600">{modal.asset.name} · {protocolLabel(modal.asset.protocol)} · {modal.asset.host}:{modal.asset.port}</p>{['SSH', 'RDP'].includes(modal.asset.protocol) ? <>{!capability && <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Gateway configuration is required. Ask your operator to enable the gateway and approve this destination.</p>}<Field label="Assigned vault account"><select className="auth-input mt-2" value={launchAccount} onChange={e => setLaunchAccount(e.target.value)}><option value="">Select account</option>{modal.asset.assignments.filter(link => link.kind === 'account' && link.accountType === 'server').map(link => <option key={link.id} value={link.id}>{subjectName(link)}</option>)}</select></Field><p className="text-xs leading-5 text-slate-500">The recorded session opens in this tab. SSH requires a pinned host key; RDP verifies its certificate. Clipboard and file transfers are disabled. PAM records your location in session details if you share it.</p><button className={primary} disabled={busy || !launchAccount || !capability} onClick={launch}><ShieldCheck size={14}/> {busy ? "Starting recording…" : "Open secure session"}</button></> : <p className="rounded-lg bg-amber-50 p-4 text-sm leading-6 text-amber-800">Native SQL sessions need a database client or a managed web SQL endpoint. This SSH/RDP gateway does not execute SQL queries.</p>}</div>}
      {['delete', 'end'].includes(modal.type) && <div>
        <p className="mb-4 text-sm leading-6 text-slate-600">{modal.type === 'end' ? 'End the selected session?' : modal.kind === 'assets' ? 'Delete this managed destination and revoke its access for everyone? Saved accounts and session history are kept.' : 'Remove the selected record?'}</p>
        {modal.type === 'end' && modal.kind === 'pam_user' && <label className="mb-4 block text-sm">
          Termination reason
          <textarea className="auth-input mt-2" minLength={10} maxLength={500} value={modal.reason || ''}
            onChange={event => setModal({ ...modal, reason: event.target.value })} disabled={busy}/>
        </label>}
        <div className="flex justify-end gap-2"><button className={secondary} disabled={busy} onClick={() => setModal(null)}>Cancel</button>
          <button className={primary} disabled={busy || (modal.type === 'end' && modal.kind === 'pam_user' && (modal.reason || '').trim().length < 10)}
            onClick={() => act(() => {
              if (modal.type !== 'end') return api(`/${modal.kind}/${modal.id}`, 'DELETE');
              if (modal.kind === 'pam_user') return api(`/user-sessions/${modal.id}/end`, 'POST', { reason: modal.reason });
              const prefix = ['mysql', 'mongodb', 'sql'].includes(modal.kind) ? '/' + modal.kind : '';
              return api(prefix + `/sessions/${modal.id}/end`, 'POST', {});
            }, modal.type === 'end' ? 'Session revoked.' : 'Record removed.')}>{modal.type === 'end' ? 'Confirm termination' : modal.kind === 'assets' ? 'Delete asset' : 'Remove'}</button>
        </div>
      </div>}
    </Modal>}
  </div>;
}
