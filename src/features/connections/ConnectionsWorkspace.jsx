import { useEffect, useState } from 'react';
import { Cable, Clock3, Monitor, Plus, RefreshCw, Terminal } from 'lucide-react';
import { navigateBrowser, useBrowserRoute } from '../../app/routing/useBrowserRoute';
import { Modal } from '../user-management/UserImportDialogs';
import { primary, secondary } from '../user-management/UserUi';
import { connectionApi } from './connectionApi';
import AccountConnectionInventory from './AccountConnectionInventory';
import AwsCloudWorkspace from './aws/AwsCloudWorkspace';
import './connections.css';
import ConnectionNavigation from './ConnectionNavigation';
import ConnectionRecordingDialog from '../sessions/ConnectionRecordingDialog';
import RecordingRetentionDialog from '../sessions/RecordingRetentionDialog';
import LiveSessionVideoDialog from '../sessions/LiveSessionVideoDialog';

import { SessionDetails, SessionsPanel } from './ConnectionPanels';
export default function ConnectionsWorkspace({ accessToken }) {
  const { connectionView: view, awsAccountId } = useBrowserRoute();
  const [sessions, setSessions] = useState([]);
  const [sessionGroups, setSessionGroups] = useState([]);
  const [revision, setRevision] = useState(0), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [modal, setModal] = useState(null);
  const [recording, setRecording] = useState(null);
  const [retentionOpen, setRetentionOpen] = useState(false);
  const api = (path = '', method, body) => connectionApi(accessToken, path, method, body);
  useEffect(() => {
    if (view !== 'sessions') return;
    let active = true; setLoading(true); setError('');
    api('/sessions/history').then(history => {
      if (active) { setSessions(history.sessions); setSessionGroups(history.groups); }
    }).catch(err => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, revision, view]);
  useEffect(() => { const timer = setInterval(() => { if (document.visibilityState === 'visible') setRevision(value => value + 1); }, 30000); return () => clearInterval(timer); }, []);
  async function act(work, message) { setBusy(true); setError(''); setNotice(''); try { await work(); setNotice(message || 'Changes saved.'); setModal(null); setRevision(value => value + 1); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  const [title, description, ViewIcon] = {
    connections: ['Make Connection', 'Choose a saved account to connect.', Cable],
    assets: ['All Asset', 'Browse saved assets.', Monitor],
    sessions: ['Sessions', 'Live connections and recording history.', Terminal],
  }[view] || ['All Asset', '', Monitor];

  return <div className={"connections-workspace pam-users connection-view-"+view}>
    {view !== 'aws' && <header className="connection-header">
      <div className="connection-heading">
        <span className="connection-heading-icon"><ViewIcon size={21} aria-hidden="true"/></span>
        <div><h1>{title}</h1><p>{description}</p></div>
      </div>
      <div className="connection-header-actions">
        <button className={secondary} disabled={(view === 'sessions' && loading) || busy} onClick={() => setRevision(value => value + 1)}><RefreshCw size={15}/> Refresh</button>
        {view === 'connections' && <button className={primary} onClick={() => navigateBrowser('/accounts/new')}><Plus size={15}/> Add account</button>}
      </div>
    </header>}
    {view === 'sessions' && <div className="mb-3">
      <button type="button" className={secondary} onClick={() => setRetentionOpen(true)}>
        <Clock3 size={15} aria-hidden="true"/> Recording retention
      </button>
    </div>}
    {view === 'sessions' && retentionOpen && <RecordingRetentionDialog token={accessToken}
      onClose={() => setRetentionOpen(false)} onSaved={days => {
        setRetentionOpen(false);
        setError('');
        setNotice('Recording retention set to ' + days + (days === 1 ? ' day.' : ' days.'));
      }}/>}
    <div className="connection-layout"><div className="connection-mobile-nav"><ConnectionNavigation onNavigate={() => { setError(''); setNotice(''); }}/></div>
    <main className="min-w-0 space-y-4">
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}{notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {view === 'aws' && <AwsCloudWorkspace key={awsAccountId || 'all'} token={accessToken} accountId={awsAccountId}
        onAssign={(profileId, brokerId) => navigateBrowser('/smart-groups/assignments/new?' + new URLSearchParams({ awsRole: profileId, broker: brokerId }))}/>}
      {view === 'connections' && <div className="connection-asset-sections">
        <section aria-labelledby="saved-connections-title">
          <div className="connection-asset-section-heading"><h2 id="saved-connections-title">Saved accounts</h2></div>
          <AccountConnectionInventory accessToken={accessToken} refreshKey={revision}/>
        </section>
      </div>}
      {view === 'assets' && <div className="connection-asset-sections">
        <section aria-labelledby="saved-resources-title">
          <div className="connection-asset-section-heading">
            <h2 id="saved-resources-title">Saved Resources</h2>
          </div>
          <AccountConnectionInventory accessToken={accessToken} refreshKey={revision} mode="assets"/>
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
    {modal?.type === 'end' && <Modal title="Revoke remote session?" onClose={() => { if (!busy) setModal(null); }} footer={<span className="text-[10px] text-slate-400">Administrator access · Changes are audited</span>}>
      {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <div>
        <p className="mb-4 text-sm leading-6 text-slate-600">End the selected session?</p>
        {modal.kind === 'pam_user' && <label className="mb-4 block text-sm">
          Termination reason
          <textarea className="auth-input mt-2" minLength={10} maxLength={500} value={modal.reason || ''}
            onChange={event => setModal({ ...modal, reason: event.target.value })} disabled={busy}/>
        </label>}
        <div className="flex justify-end gap-2"><button className={secondary} disabled={busy} onClick={() => setModal(null)}>Cancel</button>
          <button className={primary} disabled={busy || (modal.kind === 'pam_user' && (modal.reason || '').trim().length < 10)}
            onClick={() => act(() => {
              if (modal.kind === 'pam_user') return api(`/user-sessions/${modal.id}/end`, 'POST', { reason: modal.reason });
              const prefix = ['mysql', 'mongodb', 'sql'].includes(modal.kind) ? '/' + modal.kind : '';
              return api(prefix + `/sessions/${modal.id}/end`, 'POST', {});
            }, 'Session revoked.')}>Confirm termination</button>
        </div>
      </div>
    </Modal>}
  </div>;
}
