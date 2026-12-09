import {getCurrentLocation} from '../session-access/browserLocation';
import RequestLocation, {RequestLocationNotice} from '../session-access/RequestLocation';
﻿import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, ChevronRight, ClipboardCheck, Clock3, Download, Monitor, Users } from 'lucide-react';
import DashboardRows from '../../shared/ui/DashboardRows';
import { ChartCard, Lollipops } from '../admin/DashboardCharts';
import { Panel, Table } from '../../shared/ui/workspace/WorkspaceShell';
import { date, downloadReport, workspaceApi } from '../../shared/api/workspaceApi';
import useModalFocus from '../../shared/hooks/useModalFocus';
import './team-lead-dashboard.css';

const endpoint = '/api/v1/team-lead/dashboard';
const decisions = { approve: 'Approve', reject: 'Reject', info: 'Ask for more info' };
const requests = { access_help: 'Request access for a member', asset_help: 'Request more assets' };
const reminderLabels = { reviews: 'Reviews', expiring: 'Expiring access', joiners: 'New joiners' };

export default function TeamLeadDashboard({ token, revision, onGroups }) {
  const [data, setData] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [reason, setReason] = useState('');
  const [userId, setUserId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [reminder, setReminder] = useState('expiring');
  useModalFocus(!!dialog, () => setDialog(null), busy);

  useEffect(() => {
    let live = true;
    workspaceApi(endpoint, token).then(value => {
      if (live) { setData(value); setError(''); }
    }).catch(cause => { if (live) setError(cause.message); });
    return () => { live = false; };
  }, [token, revision, refresh]);

  function open(value) {
    setReason('');
    setError('');
    setNotice('');
    setUserId('');
    setDialog(value);
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = dialog.request
        ? await workspaceApi('/api/v1/admin/smart-groups/requests/' + dialog.request.id + '/decision', token, 'POST', { decision: dialog.action, note: reason.trim() })
        : await workspaceApi(endpoint + '/requests', token, 'POST', { kind: dialog.action, reason, location: await getCurrentLocation(), ...(userId ? { userId } : {}) });
      setNotice(result.message);
      setDialog(null);
      setRefresh(n => n + 1);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  if (!data) return error
    ? <Panel title="Group overview"><p className="rw-message rw-error" role="alert">{error}</p><button className="rw-action" onClick={() => setRefresh(n => n + 1)}>Retry</button></Panel>
    : <p className="rw-loading" role="status">Loading group overview…</p>;

  const metrics = [
    ['Pending approvals', data.approvals.length, ClipboardCheck, 'lead-approvals'],
    ['Active sessions now', data.liveCount, Monitor, 'lead-live'],
    ['Team members', data.memberCount, Users, 'lead-access', data.activeToday + ' signed in today (UTC)'],
    ['Access expiring soon', data.expiring.length, Clock3, 'lead-reminders', 'Next 7 days'],
    ['Alerts', data.alerts.length, AlertTriangle, 'lead-alerts'],
  ];
  const report = () => downloadReport('group-activity.csv', ['Time', 'Event', 'Member', 'Asset'],
    data.timeline.map(row => [row.at, row.title, row.member, row.asset]));
  const reminderTable = {
    reviews: { columns: ['Group', 'Due date'], row: item => [item.name, date(item.dueAt)], empty: 'No group reviews due soon' },
    expiring: { columns: ['Assignment', 'Members', 'Expires'], row: item => [item.name, item.members.join(', ') || '—', date(item.expiry)], empty: 'No access expiring in the next 7 days' },
    joiners: { columns: ['New joiner without an active assignment'], row: item => [item.name], empty: 'No new joiners without access' },
  }[reminder];

  return <div className="lead-dashboard">
    {error && !dialog && <p className="rw-message rw-error" role="alert">{error}</p>}
    {notice && <p className="rw-message" role="status">{notice}</p>}
    <div className="lead-dashboard-metrics">
      {metrics.map(([label, value, Icon, id, detail]) => <a className="lead-metric" href={'#' + id} key={id}>
        <span className="lead-metric-icon"><Icon size={18} aria-hidden="true"/></span>
        <span className="lead-metric-body"><span>{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</span>
        <ArrowDownRight className="lead-metric-arrow" size={15} aria-hidden="true"/>
      </a>)}
    </div>

    <div id="lead-approvals"><Panel title="Pending approvals" action={<span className="lead-panel-count">{data.approvals.length}</span>}>
      <DashboardRows rows={data.approvals} label="Pending approvals" fixedPageSize={5} hideSinglePage>{rows =>
        <Table columns={['Member / asset', 'Reason', 'Requested window', 'Actions']} rows={rows.map(row => [
          <div className="lead-request-label"><strong>{row.member}</strong><span>{row.asset} · {row.level}</span>
            {row.urgent && <span className="lead-urgent">Urgent</span>}{row.waiting && <span className="lead-waiting">Waiting 4+ hours</span>}</div>,
          <div className="lead-request-label"><span>{row.reason}</span>{row.ticket && <small>Ticket {row.ticket}</small>}{row.informationRequested && <small>More information requested</small>}</div>,
          <div className="lead-request-label"><strong>{row.durationMinutes ? row.durationMinutes + ' min' : '—'}</strong><small>{date(row.createdAt)}</small></div>,
          <div className="rw-inline">{Object.entries(decisions).map(([action, label]) =>
            <button key={action} className={'rw-action' + (action === 'approve' ? ' rw-primary' : '')}
              disabled={busy || (action === 'info' && row.informationRequested)} onClick={() => open({ action, request: row })}>{label}</button>)}</div>,
        ])} empty="No requests need your approval"/>}
      </DashboardRows>
    </Panel></div>

    <div className="lead-dashboard-columns">
      <ChartCard title="Group activity snapshot" subtitle="Current sessions and work needing attention">
        <Lollipops rows={metrics.filter(([, , , id]) => id !== 'lead-access').map(([label, count]) => ({ label, count }))} />
      </ChartCard>
      <div id="lead-live"><Panel title="Live activity" action={<span className="lead-panel-count">{data.liveCount}</span>}>
        <DashboardRows rows={data.live} label="Live sessions" hideSinglePage>{rows =>
          <Table columns={['Member', 'Asset', 'Connected since']} rows={rows.map(row => [row.member, row.asset, date(row.startedAt)])}
            empty="No active sessions"/>}
        </DashboardRows>
      </Panel></div>
    </div>
    <div id="lead-alerts"><Panel title="Alerts" description="Recent policy, connection and access signals">
        <DashboardRows rows={data.alerts} label="Alerts" hideSinglePage>{rows =>
          <Table columns={['Signal', 'Member', 'Asset', 'Time']} rows={rows.map(row => [row.title, row.member, row.asset, row.at ? date(row.at) : '—'])}
            empty="No alerts in scope"/>}
        </DashboardRows>
    </Panel></div>

    <div id="lead-access"><Panel title="Access by asset group"
      action={<button className="rw-action" onClick={onGroups}>Open Smart Groups<ArrowUpRight size={14} aria-hidden="true"/></button>}>
      {data.inventory.length ? <DashboardRows rows={data.inventory} label="Asset groups" hideSinglePage>{groups =>
        <div className="lead-inventory-groups">{groups.map(group => <details key={group.id}>
        <summary><ChevronRight size={15} aria-hidden="true"/><span>{group.name}</span><small>{group.assets.length} assets</small></summary>
        <DashboardRows rows={group.assets} label={group.name + ' assets'} hideSinglePage>{assets =>
        <Table columns={['Asset', 'Assigned members', 'Connected in the last 30 days']} rows={assets.map(asset => [
          asset.name, asset.assignedTo.join(', ') || '—', asset.usedBy.join(', ') || <span className="lead-waiting">Unused access</span>,
        ])}/>}
        </DashboardRows>
      </details>)}</div>}
      </DashboardRows> : <p className="lead-dashboard-empty">No assigned asset groups in scope.</p>}
    </Panel></div>

    <div className="lead-dashboard-columns">
      <Panel title="Recent activity">
        {data.timeline.length ? <DashboardRows rows={data.timeline} label="Recent activity" hideSinglePage>{rows =>
          <ol className="lead-timeline">{rows.map(row => <li key={row.id}>
          <strong>{row.title}</strong><span>{[row.member, row.asset].filter(Boolean).join(' · ')}</span><time dateTime={row.at}>{date(row.at)}</time>
        </li>)}</ol>}
        </DashboardRows> : <p className="lead-dashboard-empty">No recent activity.</p>}
      </Panel>
      <div id="lead-reminders" className="rw-stack">
        <Panel title="Reminders">
          <div className="lead-reminder-filters" role="group" aria-label="Reminder type">
            {Object.entries(reminderLabels).map(([key, label]) => <button key={key} type="button" className="rw-action"
              aria-pressed={key === reminder} onClick={() => setReminder(key)}>{label}<span>{data[key].length}</span></button>)}
          </div>
          <DashboardRows key={reminder} rows={data[reminder]} label={reminderLabels[reminder]} hideSinglePage>{rows =>
            <Table columns={reminderTable.columns} rows={rows.map(reminderTable.row)} empty={reminderTable.empty}/>}
          </DashboardRows>
        </Panel>
        <Panel title="Quick actions">
          <div className="lead-quick-actions">
            <button className="rw-action" disabled={!data.members.length} onClick={() => open({ action: 'access_help' })}>{requests.access_help}</button>
            <button className="rw-action" onClick={() => open({ action: 'asset_help' })}>{requests.asset_help}</button>
            <button className="rw-action" disabled={!data.timeline.length} onClick={report}><Download size={15}/> Download activity report</button>
          </div>
        </Panel>
      </div>
    </div>

    {dialog && <div className="rw-modal-backdrop"><section className={dialog.request&&dialog.action!=='info'?'rw-modal rw-review-modal':'rw-modal'} role="dialog" aria-modal="true" aria-labelledby="lead-action-title">
      <div className="rw-panel-head"><h2 id="lead-action-title">{decisions[dialog.action] || requests[dialog.action]}</h2>
        <button className="rw-action" disabled={busy} onClick={() => setDialog(null)}>Close</button></div>
      <form className="rw-form" onSubmit={submit}>
        {dialog.request && <p>{dialog.request.member} · {dialog.request.asset}</p>}
        {dialog.request && <RequestLocation location={dialog.request.browserLocation}/>}
        {!dialog.request && <RequestLocationNotice/>}
        {dialog.action === 'access_help' && <label>Member<select required value={userId} onChange={event => setUserId(event.target.value)}>
          <option value="">Choose a member</option>{data.members.map(member => <option value={member.id} key={member.id}>{member.name}</option>)}
        </select></label>}
        <label>{dialog.action === 'info' ? 'Question' : dialog.request ? 'Reason' : 'Assets and business reason'}
          <textarea autoFocus rows={dialog.request&&dialog.action!=='info'?5:4} maxLength={1000} minLength={!dialog.request || dialog.action === 'info' ? 10 : 3}
            required value={reason} onChange={event => setReason(event.target.value)}/></label>
        {error && <p className="rw-message rw-error" role="alert">{error}</p>}
        <button className="rw-action rw-primary" disabled={busy}>{busy ? 'Saving…' : dialog.request ? 'Confirm' : 'Send to administrator'}</button>
      </form>
    </section></div>}
  </div>;
}
