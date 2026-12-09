import {getCurrentLocation} from '../../session-access/browserLocation';
import {RequestLocationNotice} from '../../session-access/RequestLocation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Globe, Terminal, X } from 'lucide-react';
import { Panel } from '../../../shared/ui/workspace/WorkspaceShell';
import { workspaceApi } from '../../../shared/api/workspaceApi';
import useModalFocus from '../../../shared/hooks/useModalFocus';
import LeadAssetConsole from './LeadAssetConsole';
import LeadAssetInventory from './LeadAssetInventory';
import LeadAssetDetails from './LeadAssetDetails';
import '../../user/user-workspace.css';

const smart = '/api/v1/admin/smart-groups';
const runtime = smart + '/runtime';
const assets = '/api/v1/team-lead/assets';
const requestPath = '/api/v1/team-lead/dashboard/requests';
const modes = [['terminal', 'Terminal', Terminal], ['web', 'Web editor', Globe]];
const allowed = (resource, mode) => resource.accounts.some(account => {
  const policy = resource.accessPolicies ? resource.accessPolicies[account.platform.toLowerCase()] : resource.accessPolicy;
  return policy?.enabled && policy.modes?.includes(mode);
});
const canConnect = resource => resource.supported && resource.accounts.length > 0 &&
  (resource.asset.protocol === 'SSH' ? resource.smart?.eligible : modes.some(([mode]) => allowed(resource, mode)));

export default function LeadAssets({ token, revision, onOpenRequests }) {
  const [data, setData] = useState(null);
  const [assetKey, setAssetKey] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState('');
  const [runtimeError, setRuntimeError] = useState('');
  const [chooser, setChooser] = useState(null);
  const [connection, setConnection] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [reason, setReason] = useState('');
  const [member, setMember] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const reload = () => setRefresh(value => value + 1);
  const api = useCallback((path, method, body) => workspaceApi(runtime + path, token, method, body), [token]);
  useModalFocus(!!chooser || !!dialog, () => { setChooser(null); setDialog(null); }, busy);

  useEffect(() => {
    let live = true;
    Promise.allSettled([assets, runtime + '/resources', runtime + '/sessions', runtime + '/requests'].map(path => workspaceApi(path, token)))
      .then(([inventory, resources, sessions, requests]) => {
        if (!live) return;
        if (inventory.status === 'rejected') {
          setData(null);
          setError(inventory.reason.message);
          return;
        }
        setData({
          inventory: inventory.value,
          resources: resources.value?.resources || [],
          sessions: sessions.value?.sessions || [],
          requests: requests.value?.requests || [],
        });
        const failed = [resources, sessions, requests].find(result => result.status === 'rejected');
        setRuntimeError(failed ? 'Personal connections or request history could not load. ' + failed.reason.message : '');
        setError('');
      })
      .catch(cause => {
        if (live) { setData(null); setError(cause.message); }
      });
    return () => { live = false; };
  }, [token, revision, refresh]);

  useEffect(() => {
    if (!assetKey) return;
    let live = true;
    workspaceApi(assets + '/' + encodeURIComponent(assetKey), token).then(value => {
      if (live) { setDetail(value); setDetailError(''); }
    }).catch(cause => {
      if (live) { setDetail(null); setDetailError(cause.message); }
    });
    return () => { live = false; };
  }, [assetKey, token, revision, refresh]);

  function openAsset(asset) {
    setNotice('');
    setDetailError('');
    setDetail(null);
    setAssetKey(asset.key);
  }

  function openDialog(value) {
    setReason('');
    setMember('');
    setNotice('');
    setError('');
    setDialog(value);
  }

  function openConnection(resource, mode, session) {
    setConnection({ resourceId: resource.id, resourceName: resource.asset.name, mode, session });
    setChooser(null);
  }

  function startConnection(resource) {
    if (!canConnect(resource)) return;
    if (resource.asset.protocol === 'SSH') {
      openConnection(resource, 'terminal');
      return;
    }
    const availableModes = modes.filter(([mode]) => allowed(resource, mode));
    if (availableModes.length === 1) openConnection(resource, availableModes[0][0]);
    else setChooser(resource);
  }

  function connectFromCard(asset, resource) {
    openAsset(asset);
    startConnection(resource);
  }

  async function submit(event) {
    event.preventDefault();
    if (!dialog || busy) return;
    setBusy(true);
    setError('');
    const post = (path, body = {}) => workspaceApi(path, token, 'POST', body);
    try {
      let response;
      if (dialog.kind) {
        if (dialog.intent === 'keep' && dialog.group?.canReview) {
          response = await post(smart + '/groups/' + dialog.group.id + '/review', { version: dialog.group.version, note: reason });
        } else {
          response = await post(requestPath, {
            kind: dialog.kind, reason, location: await getCurrentLocation(), ...(member ? { userId: member } : {}),
            ...(dialog.asset ? { assetKey: dialog.asset.key } : {}),
            ...(dialog.group ? { groupId: dialog.group.id } : {}),
            ...(dialog.intent ? { intent: dialog.intent } : {}),
          });
        }
      } else if (dialog.path) {
        response = await post(assets + '/' + encodeURIComponent(assetKey) + '/member-access', {
          assignmentId: dialog.path.id, userId: dialog.member.id, version: dialog.path.version, action: dialog.action,
        });
      } else if (dialog.action === 'disconnect' || dialog.action === 'cancel') {
        response = await post(runtime + (dialog.action === 'disconnect' ? '/sessions/' + dialog.id + '/end' : '/requests/' + dialog.id + '/cancel'));
      }
      setNotice(response.message || 'Change saved.');
      setDialog(null);
      reload();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  const selected = data?.resources.find(resource => resource.id === connection?.resourceId);
  const selectedAsset = data?.inventory.assets.find(asset => asset.key === assetKey);
  const adminRequest = dialog?.kind && !(dialog.intent === 'keep' && dialog.group?.canReview);
  const needsReason = !!dialog?.kind;

  if (!data) return error ? <Panel title="My Assets">
    <p className="rw-message rw-error" role="alert">{error}</p>
    <button className="rw-action" onClick={() => { setError(''); reload(); }}>Retry</button>
  </Panel> : <p className="rw-loading" role="status">Loading assigned assets…</p>;

  return <div className="rw-stack lead-assets">
    {error && !dialog && <p className="rw-message rw-error" role="alert">{error}</p>}
    {runtimeError && <div className="rw-message rw-error" role="alert">{runtimeError} <button className="rw-action" onClick={reload}>Retry</button></div>}
    {notice && <p className="rw-message" role="status">{notice}</p>}
    <div hidden={!!assetKey || !!connection}>
      <LeadAssetInventory data={data.inventory} resources={data.resources} canConnect={canConnect}
        onDetails={openAsset} onConnect={connectFromCard}/>
    </div>
    {connection ? <>
      <button className="rw-action" onClick={() => setConnection(null)}><ArrowLeft size={15}/> Back to asset details</button>
      <LeadAssetConsole key={connection.resourceId + ':' + connection.mode + ':' + (connection.session?.id || '')}
        resource={selected} resourceName={connection.resourceName} mode={connection.mode}
        initialSession={connection.session} api={api} onRefresh={reload}/>
    </> : assetKey && <>
      <button className="rw-action" onClick={() => { setAssetKey(''); setDetail(null); }}><ArrowLeft size={15}/> Back to My Assets</button>
      {detailError ? <Panel title="Asset details" action={<button className="rw-action" onClick={reload}>Retry</button>}><p className="rw-message rw-error" role="alert">{detailError}</p></Panel>
        : selectedAsset ? <LeadAssetDetails key={assetKey} asset={selectedAsset} {...{ detail, token, busy, onOpenRequests }}
          inventory={data.inventory} personal={data} canConnect={canConnect} onConnect={startConnection} onResume={(resource, session) => openConnection(resource, session.mode, session)}
          onRefresh={reload} onRequest={openDialog} onAction={openDialog}/>
          : <Panel title="Asset details"><p className="rw-message">This asset is no longer in your inventory.</p></Panel>}
    </>}

    {chooser && <div className="rw-modal-backdrop"><section className="rw-modal" role="dialog" aria-modal="true" aria-labelledby="lead-connection-choice">
      <div className="rw-panel-head"><h2 id="lead-connection-choice">Connect to {chooser.asset.name}</h2>
        <button className="rw-action" aria-label="Close connection chooser" onClick={() => setChooser(null)}><X size={16}/></button></div>
      <div className="up-connect-choices">{modes.map(([mode, label, Icon]) =>
        <button key={mode} disabled={!allowed(chooser, mode)} onClick={() => openConnection(chooser, mode)}>
          <Icon size={23} aria-hidden="true"/><strong>{label}</strong>
          <span>{allowed(chooser, mode) ? (mode === 'terminal' ? 'Command history and results' : 'Run commands in the browser') : 'Unavailable under this assignment'}</span>
        </button>)}</div>
    </section></div>}

    {dialog && <div className="rw-modal-backdrop"><section className="rw-modal" role="dialog" aria-modal="true" aria-labelledby="lead-asset-action">
      <div className="rw-panel-head"><h2 id="lead-asset-action">{dialog.title}</h2>
        <button className="rw-action" disabled={busy} onClick={() => setDialog(null)}>Close</button></div>
      <form className="rw-form" onSubmit={submit}>
        {(dialog.asset || dialog.group || dialog.member) && <strong>{dialog.asset?.name || dialog.group?.name || dialog.member?.name}</strong>}
        {dialog.reason && <p>{dialog.reason}</p>}
        {dialog.kind === 'access_help' && <label>Member<select required value={member} onChange={event => setMember(event.target.value)}>
          <option value="">Choose a member</option>{data.inventory.people.filter(person => person.active).map(person =>
            <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>}
        {needsReason && <label>Business reason<textarea required minLength={10}
          maxLength={1000} rows={4} value={reason} onChange={event => setReason(event.target.value)}/></label>}
        {dialog.path && <p>This affects the selected assignment for {dialog.member.name}. Active sessions on that assignment will end.</p>}
        {adminRequest && <RequestLocationNotice/>}
        {error && <p className="rw-message rw-error" role="alert">{error}</p>}
        <button className="rw-action rw-primary" disabled={busy}>{busy ? 'Saving…' : adminRequest ? 'Send to administrator' : 'Confirm'}</button>
      </form>
    </section></div>}
  </div>;
}
