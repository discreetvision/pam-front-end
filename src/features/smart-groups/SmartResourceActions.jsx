import {getCurrentLocation} from '../session-access/browserLocation';
import {RequestLocationNotice} from '../session-access/RequestLocation';
import { useState } from 'react';
import { ClipboardCheck, Pencil } from 'lucide-react';
import ApprovalDuration from './ApprovalDuration';
import AwsRoleConnect from './AwsRoleConnect';
import { workspaceApi } from '../../shared/api/workspaceApi';
import useModalFocus from '../../shared/hooks/useModalFocus';
import './smart-groups.css';

export default function SmartResourceActions({ resource, token, onRefresh, lead = false }) {
  const [mode, setMode] = useState('');
  const [reason, setReason] = useState('');
  const [name, setName] = useState('');
  const [minutes, setMinutes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const smart = resource.smart;
  function close() { setMode(''); setReason(''); setError(''); }
  useModalFocus(!!mode, close, busy);
  if (!smart) return null;

  const approval = (lead || resource.awsRole) && smart.approval !== 'none' && !['approved', 'not_required'].includes(smart.approvalState);
  const requesting = mode === 'request';
  const maxMinutes = smart.approvalMinutes ?? 60;
  function open(value) {
    setMode(value);
    setReason('');
    setError('');
    setName(resource.asset.name);
    setMinutes('');
  }

  const root = lead ? '/api/v1/admin/smart-groups/runtime' : '/api/v1/user/smart-groups';
  async function submit(event) {
    event.preventDefault();
    const ticket = String(new FormData(event.currentTarget).get('ticket') || '').trim();
    setBusy(true);
    setError('');
    try {
      if (requesting) {
        await workspaceApi(root + '/requests', token, 'POST', {grantId: resource.id, reason, durationMinutes: Number(minutes), location: await getCurrentLocation(), ...(ticket ? {ticket} : {})});
      } else {
        await workspaceApi(root + '/manage/' + resource.id, token, 'PATCH', {name, reason});
      }
      close();
      onRefresh?.();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  }

  return <>
    <div className="sg-resource-actions">
      {resource.awsRole && <AwsRoleConnect {...{resource,token,root}}/>}
      {approval && <button className="rw-action" disabled={smart.approvalState === 'pending'} onClick={() => open('request')}><ClipboardCheck size={13}/>{smart.approvalState === 'pending' ? 'Approval pending' : 'Request approval'}</button>}
      {!lead && smart.canManage && <button className="rw-action" onClick={() => open('manage')}><Pencil size={13}/>Rename</button>}
    </div>
    {mode && <div className="rw-modal-backdrop">
      <section className="rw-modal" role="dialog" aria-modal="true" aria-labelledby="resource-action-title">
        <div className="rw-panel-head">
          <h2 id="resource-action-title">{requesting ? 'Request access approval' : 'Rename resource'}</h2>
          <button className="rw-action" disabled={busy} onClick={close}>Close</button>
        </div>
        <form className="rw-form" onSubmit={submit}>
          <strong>{resource.asset.name}</strong>
          {requesting ? <>
            <p>{smart.approval === 'both' ? 'Team Lead and Admin' : smart.approval === 'lead' ? 'Team Lead' : 'Admin'} review. Access starts after final approval.</p>
            <ApprovalDuration {...{maxMinutes,minutes,setMinutes,busy}}/>
            <label>Ticket ID (optional)<input name="ticket" maxLength={100} disabled={busy}/></label>
          </> : <label>Display name<input required minLength={2} maxLength={120} value={name} onChange={event => setName(event.target.value)}/></label>}
          <label>Business reason<textarea autoFocus required minLength={10} maxLength={1000} value={reason} onChange={event => setReason(event.target.value)}/></label>
          {requesting && <RequestLocationNotice/>}
          {error && <p className="rw-message rw-error" role="alert">{error}</p>}
          <button className="rw-action rw-primary" disabled={busy}>{busy ? 'Working…' : requesting ? 'Submit request' : 'Save name'}</button>
        </form>
      </section>
    </div>}
  </>;
}
