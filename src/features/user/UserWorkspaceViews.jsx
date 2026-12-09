import RequestLocation, { RequestLocationNotice } from '../session-access/RequestLocation';
import { protocolLabel } from '../../shared/lib/protocolLabels';
import { formatSessionLocation } from "../session-access/browserLocation";
import ApprovalDuration from '../smart-groups/ApprovalDuration';
import OperationProgress from '../../shared/ui/OperationProgress';
import DashboardRows from '../../shared/ui/DashboardRows';
import { Distribution } from '../admin/DashboardCharts';
import SmartResourceActions from '../smart-groups/SmartResourceActions';
import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Database, Download, FileClock, FolderLock, LayoutGrid, List, LockKeyhole, Monitor, Search, ShieldCheck, Terminal, X } from 'lucide-react';
import { Panel, Stats, Empty, Table, Badge } from '../../shared/ui/workspace/WorkspaceShell';
import RecordingDownloadAction from '../sessions/RecordingDownloadAction';
import { active, date, downloadReport } from '../../shared/api/workspaceApi';
import { UserLink, LoadingCards } from './UserWorkspaceUi';
import { connectionPath, userPaths } from './routing/userRoutes.mjs';

const requestDuration = request => request.durationMinutes == null ? request.durationHours + ' hours' : request.durationMinutes + ' minutes';
const requestLabels = { pending: 'Team review', lead_approved: 'Admin review', fulfilled: 'Access granted', rejected: 'Declined', cancelled: 'Cancelled', expired: 'Expired' };
const shortDate = value => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'No expiry';
const expired = resource => resource.accessPolicy?.expiresAt && new Date(resource.accessPolicy.expiresAt) <= new Date();
const available = resource => resource.asset.status === 'enabled' && resource.supported && (resource.asset.protocol === "SSH" ? resource.smart?.eligible : resource.accessPolicy?.enabled) && !expired(resource) && resource.accounts.length > 0;
const sessionStatus = session => active(session) ? 'active' : session.status === 'active' ? 'expired' : session.status;
const statusLabel = resource => resource.smart?.level==='view'?'View only':resource.smart?.approvalState==='pending'?'Approval pending':resource.smart?.approvalState==='required'?'Approval required':resource.awsRole ? (resource.smart.eligible ? 'Assigned' : 'Access unavailable') : expired(resource) ? 'Access expired' : !resource.supported ? 'Not supported' : resource.asset.status !== 'enabled' ? 'Disabled' : !(resource.asset.protocol === 'SSH' ? resource.smart?.eligible : resource.accessPolicy?.enabled) || !resource.accounts.length ? 'Access unavailable' : 'Assigned';

function RequestStatus({ value, request }) {
  return <span className={'up-request-status up-status-' + value}><span/>{value==='pending'&&request?.smart?(request.approvalMode==='admin'?'Admin review':request.approvalMode==='both'?'Lead + admin review':'Team review'):requestLabels[value] || value.replaceAll('_', ' ')}</span>;
}
function SearchField({ value, onChange, label, placeholder }) {
  return <label className="up-search"><Search size={15}/><input aria-label={label} placeholder={placeholder} value={value} maxLength={120} onChange={event => onChange(event.target.value)}/>{value && <button aria-label="Clear search" onClick={() => onChange('')}><X size={13}/></button>}</label>;
}
function Pager({ count, page, size = 10, onChange }) {
  const pages = Math.max(1, Math.ceil(count / size));
  return <div className="up-pagination"><span>{count ? (page - 1) * size + 1 : 0}-{Math.min(page * size, count)} of {count}</span><div><button className="rw-action" aria-label="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft size={14}/></button><span>Page {page} of {pages}</span><button className="rw-action" aria-label="Next page" disabled={page >= pages} onClick={() => onChange(page + 1)}><ChevronRight size={14}/></button></div></div>;
}
function slicePage(rows, route, size = 10) {
  const page = Math.min(route.page, Math.max(1, Math.ceil(rows.length / size)));
  return { page, rows: rows.slice((page - 1) * size, page * size) };
}
function AssetIcon({ protocol }) {
  const Icon = protocol === 'SSH' ? Terminal : Database;
  return <span className="up-resource-icon"><Icon size={21} strokeWidth={1.6}/></span>;
}

export function UserDashboard({ data, workspace, resources, requests, sessions, pending, liveSessions, openConnection, assetName }) {
  const expiring = resources.filter(resource => !expired(resource) && resource.accessPolicy?.expiresAt && new Date(resource.accessPolicy.expiresAt) < new Date(Date.now() + 7 * 86400000));
  const availableAssets = resources.filter(available).length;
  const assetMix = [
    { label: 'Available', count: availableAssets, color: '#007b70' },
    { label: 'Unavailable', count: resources.length - availableAssets, color: '#626b7b' },
  ];
  const granted = requests.filter(request => request.status === 'fulfilled').length;
  const declined = requests.filter(request => request.status === 'rejected').length;
  const requestMix = [
    { label: 'In review', count: pending.length, color: '#4869af' },
    { label: 'Granted', count: granted, color: '#007b70' },
    { label: 'Declined', count: declined, color: '#a85550' },
    { label: 'Other outcomes', count: requests.length - pending.length - granted - declined, color: '#626b7b' },
  ];
  const recentAssets = [...resources].sort((a, b) => {
    const last = id => Math.max(0, ...sessions.filter(session => session.assetId === id).map(session => new Date(session.createdAt).getTime()));
    return last(b.assetId) - last(a.assetId) || a.asset.name.localeCompare(b.asset.name);
  });
  return <div className="rw-stack">
    <section className="up-welcome">
      <div><h2>Good to see you{data?.user.displayName ? ', ' + data.user.displayName.split(' ')[0] : ''}.</h2><UserLink to={userPaths['My Assets']} className="rw-action rw-primary">My assets<ArrowRight size={15}/></UserLink></div>
      <div className="up-welcome-mark" aria-hidden="true"><div/><div/><div/><ShieldCheck size={65} strokeWidth={1}/></div>
    </section>
    <Stats items={[
      { label: 'Assigned assets', value: data ? resources.length : null, detail: availableAssets + ' with an enabled connection policy', icon: FolderLock },
      { label: 'Open requests', value: workspace ? pending.length : null, detail: 'In team or administrator review', icon: FileClock },
      { label: 'Active sessions', value: data ? liveSessions.length : null, detail: 'Your current connections', icon: Monitor },
      { label: 'Expiring soon', value: data ? expiring.length : null, detail: 'Access ending within 7 days', icon: Clock3 },
    ]}/>
    <div className="up-dashboard-grid"><div className="rw-stack">
      <Panel title="Continue your work" description="Recently used and assigned resources" action={<UserLink to={userPaths['My Assets']} className="up-text-link">All assets<ArrowUpRight size={13}/></UserLink>}>
        {!data ? <LoadingCards/> : recentAssets.length ? <DashboardRows rows={recentAssets} label="Assigned resources">{pageRows=><div className="up-resource-rows">{pageRows.map(resource => <div className="up-resource-row" key={resource.id}><AssetIcon protocol={resource.asset.protocol}/><div><strong>{resource.asset.name}</strong><small>{protocolLabel(resource.asset.protocol)} &middot; {resource.accounts.length} linked accounts</small></div><button className="rw-action" disabled={!available(resource)} onClick={() => openConnection(resource)}>Connect<ArrowUpRight size={13}/></button></div>)}</div>}</DashboardRows> : <Empty icon={FolderLock} title="Your next resource starts here" description="Your administrator can assign assets to you. If you belong to a team, request the access you need."/>}
      </Panel>
      <Panel title="Recent requests" description="Stay on top of your access reviews" action={<UserLink to={userPaths['My Requests']} className="up-text-link">All requests<ArrowUpRight size={13}/></UserLink>}>
        {!workspace ? <LoadingCards/> : requests.length ? <DashboardRows rows={requests} label="Recent requests">{pageRows=><div className="up-request-rows">{pageRows.map(request => <UserLink key={request.id} to={'/user/requests/' + request.id} className="up-request-row"><span className="up-mini-icon"><FileClock size={17}/></span><div><strong>{assetName(request.assetId)}</strong><small>{request.type.replaceAll('_', ' ')} &middot; {shortDate(request.createdAt)}</small></div><RequestStatus value={request.status} request={request}/><ChevronRight size={14}/></UserLink>)}</div>}</DashboardRows> : <Empty icon={FileClock} title="No requests to keep track of" description="Your new access requests and their review status will appear here."/>}
      </Panel>
    </div><div className="rw-stack">
      <Panel title="Request outcomes" description="Recent access requests">{workspace ? <Distribution rows={requestMix} totalLabel="Requests"/> : <LoadingCards/>}</Panel>
      <Panel title="Asset availability">{data ? <Distribution rows={assetMix} variant="track" totalLabel="Assigned assets"/> : <LoadingCards/>}</Panel>
      <Panel title="Right now" description="Your active connections">
        {liveSessions.length ? <DashboardRows rows={liveSessions} label="Active connections">{pageRows=><div className="up-live-list">{pageRows.map(session => <UserLink key={session.id} to={'/user/sessions/' + session.id} className="up-live-item"><div><span className="up-live-dot"/><strong>{assetName(session.assetId)}</strong><ChevronRight size={14}/></div><p>{session.databaseName || 'No database selected'} &middot; {session.commandCount} commands</p><small>Started {new Date(session.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></UserLink>)}</div>}</DashboardRows> : <div className="up-quiet"><Monitor size={26} strokeWidth={1.4}/><strong>No active sessions</strong><p>Start a connection when you are ready.</p></div>}
      </Panel>
      <Panel title="Needs your attention">{expiring.length ? <DashboardRows rows={expiring} label="Expiring access">{pageRows=><div className="up-attention-list">{pageRows.map(resource => <div key={resource.id}><Clock3 size={17}/><div><strong>{resource.asset.name}</strong><small>Access expires {shortDate(resource.accessPolicy.expiresAt)}</small></div></div>)}</div>}</DashboardRows> : <div className="up-quiet up-quiet-inline"><CheckCircle2 size={22}/><div><strong>You are up to date</strong><p>No access expires in the next 7 days.</p></div></div>}</Panel>
      <div className="up-security-note"><ShieldCheck size={21}/><div><strong>Your account is protected</strong><p>Authenticator verification is enabled for your sign-ins.</p><UserLink to={userPaths.Profile} className="up-text-link">Security settings<ArrowRight size={12}/></UserLink></div></div>
    </div></div>
  </div>;
}

export function UserAssets({ resources, route, filters, openConnection, loading, token, onRefresh, lead = false }) {
  const [details, setDetails] = useState(null),[paths,setPaths]=useState({});
  const rows = resources.map(r=>{const chosen=r.accessPaths?.find(p=>p.id===paths[r.smart?.accountKey||r.assetId]);return chosen?{...chosen,accessPaths:r.accessPaths}:r;}).sort((a, b) => a.asset.name.localeCompare(b.asset.name)).filter(resource => (resource.asset.name + ' ' + protocolLabel(resource.asset.protocol)).toLowerCase().includes(route.search.toLowerCase()) && (route.status === 'available' ? available(resource) : route.status === 'expired' ? expired(resource) : true));
  const paged = slicePage(rows, route, 12);
  return <div className="rw-stack">
    <div className="up-filter-bar"><SearchField value={route.search} onChange={q => filters({ q, page: 1 })} label="Search my assets" placeholder="Search name or protocol..."/><select aria-label="Filter access availability" value={['available', 'expired'].includes(route.status) ? route.status : 'all'} onChange={event => filters({ status: event.target.value, page: 1 })}><option value="all">All assets</option><option value="available">Policy enabled</option><option value="expired">Expired access</option></select><span className="up-result-count">{rows.length} assets</span><div className="up-view-switch" aria-label="Asset display"><button aria-label="Card view" aria-pressed={route.view === 'grid'} onClick={() => filters({ view: 'grid' })}><LayoutGrid size={16}/></button><button aria-label="List view" aria-pressed={route.view === 'list'} onClick={() => filters({ view: 'list' })}><List size={16}/></button></div></div>
    {loading ? <LoadingCards/> : !rows.length ? <Panel title="My assets"><Empty icon={route.search ? Search : FolderLock} title={resources.length ? 'No matching assets' : 'No resources assigned yet'} description={resources.length ? 'Try another search or clear your filters.' : (lead ? 'Assets assigned to your Team Lead sign-in appear here.' : 'Your assigned resources will appear here. You can request access to resources assigned to your team.')} action={resources.length ? <button className="rw-action" onClick={() => filters({ q: '', status: 'all', page: 1 })}>Clear filters</button> : undefined}/></Panel> : route.view === 'list' ? <Panel title="Assigned resources"><Table columns={['Resource', 'Protocol', 'Accounts', 'Access', 'Expires', 'Action']} rows={paged.rows.map(resource => [<strong>{resource.asset.name}</strong>, protocolLabel(resource.asset.protocol), resource.accounts.length, statusLabel(resource), resource.accessPolicy?.expiresAt ? shortDate(resource.accessPolicy.expiresAt) : 'No scheduled expiry', <div className="sg-resource-actions"><button className="rw-action" disabled={!available(resource)} onClick={() => openConnection(resource)}>Connect<ArrowUpRight size={12}/></button><SmartResourceActions {...{resource,token,onRefresh,lead}}/></div>])}/><Pager count={rows.length} page={paged.page} size={12} onChange={page => filters({ page })}/></Panel> : <>
      <div className="up-asset-grid">{paged.rows.map(resource => <article className="up-asset-card" key={resource.id}><div className="up-card-heading"><AssetIcon protocol={resource.asset.protocol}/><span className={'up-access-state ' + (available(resource) ? 'up-access-enabled' : '')}><span/>{statusLabel(resource)}</span></div><span className="up-kicker up-asset-protocol">{protocolLabel(resource.asset.protocol)}</span><h2>{resource.asset.name}</h2><p className="up-asset-description">{resource.awsRole ? 'AWS role · Up to ' + resource.awsRole.minutes + ' min' : resource.smart?.accountKey?'Specific vault account':resource.accounts.length+' linked '+(resource.accounts.length===1?'account':'accounts')}{resource.accessPolicy&&<> &middot; {resource.accessPolicy.allDatabases?'All accessible databases':resource.accessPolicy.databases.length+' permitted databases'}</>}</p>{resource.accessPaths?.length>1&&<select className="sg-path-select" aria-label="Access path" value={resource.id} onChange={e=>setPaths(p=>({...p,[resource.smart?.accountKey||resource.assetId]:e.target.value}))}>{resource.accessPaths.map(path=><option key={path.id} value={path.id}>{path.smart?path.smart.groupName+' / '+path.smart.level+' / '+path.smart.approval+' approval':'Direct assignment'}</option>)}</select>}<div className="up-asset-meta"><span><Clock3 size={13}/>{resource.accessPolicy?.expiresAt ? 'Until ' + shortDate(resource.accessPolicy.expiresAt) : 'No scheduled expiry'}</span><span><ShieldCheck size={13}/>Policy controlled</span></div><div className="up-asset-actions"><button className="up-text-link" aria-expanded={details === resource.id} onClick={() => setDetails(details === resource.id ? null : resource.id)}>Access details<ChevronRight size={12}/></button>{!resource.awsRole && <button className="rw-action rw-primary" disabled={!available(resource)} onClick={() => openConnection(resource)}>Connect<ArrowUpRight size={13}/></button>}</div><SmartResourceActions {...{resource,token,onRefresh,lead}}/>{details === resource.id && <dl className="up-policy-details"><div><dt>Session limit</dt><dd>{resource.accessPolicy?.sessionMinutes || '-'} min</dd></div><div><dt>Idle timeout</dt><dd>{resource.accessPolicy?.idleMinutes || '-'} min</dd></div><div><dt>Commands per session</dt><dd>{resource.accessPolicy?.maxCommands ?? '-'}</dd></div><div><dt>Permitted databases</dt><dd>{resource.accessPolicy?.allDatabases?'All account-accessible databases':resource.accessPolicy?.databases?.join(', ') || 'No enabled policy'}</dd></div></dl>}</article>)}</div><Pager count={rows.length} page={paged.page} size={12} onChange={page => filters({ page })}/>
    </>}
  </div>;
}

export function UserRequests({ requests, route, filters, assetName, saving, loading, onCancel }) {
  const [cancelId, setCancelId] = useState(null);
  if (loading) return <LoadingCards/>;
  if (route.requestId) {
    const request = requests.find(row => row.id === route.requestId);
    if (!request) return <Empty title="Request not found" description="It may be outside your recent request history." action={<UserLink to={userPaths['My Requests']}>Back to requests</UserLink>}/>;
    const rejected = ['rejected', 'cancelled'].includes(request.status);
    return <div className="rw-stack"><div className="up-context-bar"><UserLink to={userPaths['My Requests']}><ChevronLeft size={13}/>All requests</UserLink><RequestStatus value={request.status} request={request}/></div><div className="up-detail-grid"><Panel title={assetName(request.assetId)} description={'Submitted ' + date(request.createdAt)}><dl className="up-detail-list"><div><dt>Request type</dt><dd>{request.smart?'Access approval':request.type}</dd></div><div><dt>Requested duration</dt><dd>{requestDuration(request)}</dd></div>{request.approvedMinutes != null && <div><dt>Approved duration</dt><dd>{request.approvedMinutes} minutes</dd></div>}{request.ticket && <div><dt>Ticket</dt><dd>{request.ticket}</dd></div>}<div><dt>Business reason</dt><dd className="up-prose">{request.reason}</dd></div>{request.reviewNote && <div><dt>Review note</dt><dd className="up-prose">{request.reviewNote}</dd></div>}</dl><RequestLocation location={request.browserLocation}/>{request.status === 'pending' && <div className="up-panel-actions"><button className="rw-action" disabled={saving} onClick={() => setCancelId(request.id)}>Cancel request</button>{cancelId === request.id && <div className="up-confirm" role="alert"><p>Cancel this access request?</p><button className="rw-action" disabled={saving} onClick={async () => { if (await onCancel(request.id)) setCancelId(null); }}>Confirm cancellation</button><button className="rw-action" onClick={() => setCancelId(null)}>Keep request</button></div>}</div>}</Panel><Panel title="Review progress"><ol className="up-timeline">{(request.smart?[{title:"Request submitted",detail:shortDate(request.createdAt),done:true},...(request.approvalMode==='both'?['lead','admin']:[request.approvalMode]).map(slot=>{const decision=request.approvalTrail?.find(d=>d.slot===slot);return {title:slot==='lead'?'Team Lead review':'Administrator review',detail:decision?decision.decision+' / '+date(decision.createdAt)+(decision.note?' / '+decision.note:''):rejected?'Review closed':'Awaiting review',done:!!decision||rejected};}),{title:request.status==='fulfilled'?'Access approved':'Access result',detail:request.status==='fulfilled'?'Valid until '+date(request.expiresAt):request.status,done:request.status!=='pending'}]:[{ title: 'Request submitted', detail: shortDate(request.createdAt), done: true }, { title: 'Team review', detail: request.status === 'pending' ? 'Awaiting your team lead' : rejected ? 'Review closed' : 'First-level review recorded', done: request.status !== 'pending' }, { title: rejected ? requestLabels[request.status] : 'Administrator grant', detail: request.status === 'fulfilled' ? 'Access follows your assigned policy' : rejected ? 'No access granted by this request' : 'Access is granted by your administrator', done: request.status === 'fulfilled' || rejected }]).map((step, index) => <li key={step.title} className={step.done ? 'up-step-done' : ''}><span>{step.done ? <Check size={13}/> : index + 1}</span><div><strong>{step.title}</strong><small>{step.detail}</small></div></li>)}</ol></Panel></div></div>;
  }
  const filtered = requests.filter(request => (assetName(request.assetId) + ' ' + request.reason).toLowerCase().includes(route.search.toLowerCase()) && (route.status === 'all' || request.status === route.status));
  const paged = slicePage(filtered, route);
  return <div className="rw-stack"><div className="up-filter-bar"><SearchField value={route.search} onChange={q => filters({ q, page: 1 })} label="Search requests" placeholder="Search resource or reason..."/><select aria-label="Filter request status" value={route.status} onChange={event => filters({ status: event.target.value, page: 1 })}><option value="all">All statuses</option>{Object.entries(requestLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><span className="up-result-count">{filtered.length} requests</span></div><Panel title="Your access requests" description="Each request stays within your own access history."><Table columns={['Resource', 'Request', 'Duration', 'Submitted', 'Status', 'Details']} rows={paged.rows.map(request => [<strong>{assetName(request.assetId)}</strong>, request.type, requestDuration(request), shortDate(request.createdAt), <RequestStatus value={request.status} request={request}/>, <UserLink to={'/user/requests/' + request.id} className="up-text-link">View request<ArrowUpRight size={12}/></UserLink>])} empty={route.search || route.status !== 'all' ? 'No matching requests' : 'No requests yet'}/><Pager count={filtered.length} page={paged.page} onChange={page => filters({ page })}/></Panel></div>;
}

export function UserRequestForm({ workspace, resources, saving, onSubmit, onCancel }) {
  const [target, setTarget] = useState('');
  const [type, setType] = useState('access');
  const [hours, setHours] = useState(8);
  const [minutes, setMinutes] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [reason, setReason] = useState('');
  const teamAssets = workspace?.requestAssets || [];
  const grants = (resources || []).filter(resource => resource.smart?.approvalState === 'required');
  const grant = grants.find(resource => 'approval:' + resource.id === target);
  const teamAsset = teamAssets.find(asset => 'team:' + asset.teamId + ':' + asset.id === target);
  if (!workspace && !resources) return <LoadingCards/>;
  if (!teamAssets.length && !grants.length) {
    return <Panel title="Available resources"><Empty icon={FolderLock} title="No resources available to request"
      description={onCancel ? 'Assets assigned to you that require approval appear here.' : 'New request options appear when an administrator adds a team resource or an assignment requiring approval.'}
      action={onCancel ? <button type="button" className="rw-action" onClick={onCancel}>Back to requests</button> : <UserLink to={userPaths['My Requests']}>Back to My Requests</UserLink>}/></Panel>;
  }
  function submit(event) {
    event.preventDefault();
    if (grant) {
      const ticket = String(new FormData(event.currentTarget).get('ticket') || '').trim();
      onSubmit({grantId:grant.id,reason,durationMinutes:Number(minutes),urgent,...(ticket ? {ticket} : {})}, true);
    } else if (teamAsset) {
      onSubmit({teamId:teamAsset.teamId,assetId:teamAsset.id,type,reason,durationHours:Number(hours)}, false);
    }
  }
  const review = grant?.smart.approval === 'both' ? 'Team Lead and Admin review' : grant?.smart.approval === 'lead' ? 'Team Lead review' : 'Admin review';
  return <section className={onCancel ? undefined : 'up-request-panel'} aria-labelledby={onCancel ? undefined : 'up-request-details'}>
    {!onCancel && <header className="up-request-panel-header">
      <span className="up-request-panel-icon"><FolderLock size={21} aria-hidden="true"/></span>
      <h2 id="up-request-details">Access details</h2>
    </header>}
    <form className="rw-form up-request-form" onSubmit={submit} aria-busy={saving}>
      <div className="up-request-fields">
        <label>Resource<select autoFocus required disabled={saving} value={target} onChange={event=>{setTarget(event.target.value);setMinutes('');}}>
          <option value="">Choose a resource</option>
          {!!grants.length&&<optgroup label="Assignments requiring approval">{grants.map(resource=>
            <option key={resource.id} value={'approval:'+resource.id}>{resource.asset.name}{resource.smart.groupName!==resource.asset.name?' / '+resource.smart.groupName:''}</option>
          )}</optgroup>}
          {!!teamAssets.length&&<optgroup label="Team resources">{teamAssets.map(asset=>
            <option key={asset.teamId+':'+asset.id} value={'team:'+asset.teamId+':'+asset.id}>{asset.name} / {workspace.teams.find(team=>team.id===asset.teamId)?.name}</option>
          )}</optgroup>}
        </select></label>
        {grant&&<>
          <div className="up-request-review"><ShieldCheck size={17} aria-hidden="true"/><div>
            <strong>{review}</strong><p>Access starts after final approval.</p>
          </div></div>
          <ApprovalDuration maxMinutes={grant.smart.approvalMinutes??60} minutes={minutes} setMinutes={setMinutes} busy={saving}/>
          <label>Ticket ID (optional)<input name="ticket" maxLength={100} disabled={saving}/></label>
          <label className="rw-inline"><input type="checkbox" checked={urgent} disabled={saving} onChange={event=>setUrgent(event.target.checked)}/>Mark as urgent</label>
        </>}
        {teamAsset&&<div className="up-form-pair">
          <label>Request type<select value={type} disabled={saving} onChange={event=>setType(event.target.value)}>
            <option value="access">New access</option><option value="change">Change access</option><option value="extend">Extend access</option>
          </select></label>
          <label>Duration in hours<input type="number" required min={1} max={168} step={1} value={hours} disabled={saving} onChange={event=>setHours(event.target.value)}/></label>
        </div>}
        <label className="up-request-reason">Business reason<textarea required minLength={10} maxLength={1000} disabled={saving}
          placeholder="What do you need access for?" value={reason} onChange={event=>setReason(event.target.value)}/>
          <small className="up-request-count">{reason.length} / 1000 characters</small>
        </label>
        <RequestLocationNotice/>
        {saving&&<OperationProgress label="Submitting request"/>}
      </div>
      <div className="up-form-actions">
        {onCancel ? <button type="button" className="rw-action" disabled={saving} onClick={onCancel}>Cancel</button> : <UserLink to={userPaths['My Requests']} className="rw-action">Cancel</UserLink>}
        <button className="rw-action rw-primary" disabled={saving||(!grant&&!teamAsset)}>Submit request<ArrowRight size={14}/></button>
      </div>
    </form>
  </section>;
}

export function UserSessions({ token, sessions, route, filters, assetName, loading }) {
  if (loading) return <LoadingCards/>;
  if (route.sessionId) {
    const session = sessions.find(row => row.id === route.sessionId);
    if (!session) return <Empty title="Session not found" description="This session may be outside your 50 most recent sessions." action={<UserLink to={userPaths['My Sessions']}>Back to sessions</UserLink>}/>;
    return <div className="rw-stack"><div className="up-context-bar"><UserLink to={userPaths['My Sessions']}><ChevronLeft size={13}/>All sessions</UserLink><Badge value={sessionStatus(session)}/></div><Panel title={assetName(session.assetId)} description={session.provider + ' connection'} action={<div className="rw-inline">
      {session.resumable && active(session) && <UserLink to={connectionPath(session.assignmentId, session.id)} className="rw-action rw-primary">Open console<ArrowUpRight size={13}/></UserLink>}
      <RecordingDownloadAction session={session} role="user" token={token} asset={assetName(session.assetId)} />
    </div>}><dl className="up-detail-list"><div><dt>Database</dt><dd>{session.databaseName || 'No database selected'}</dd></div><div><dt>Started</dt><dd>{date(session.createdAt)}</dd></div><div><dt>Ended</dt><dd>{date(session.endedAt)}</dd></div><div><dt>Session deadline</dt><dd>{date(session.deadline)}</dd></div><div><dt>Commands issued</dt><dd>{session.commandCount}</dd></div><div><dt>Session location</dt><dd>{formatSessionLocation(session.browserLocation)}</dd></div><div><dt>Session ID</dt><dd className="up-mono">{session.id}</dd></div>{session.endReason && <div><dt>End reason</dt><dd>{session.endReason.replaceAll('_', ' ')}</dd></div>}</dl></Panel></div>;
  }
  const filtered = sessions.filter(session => (assetName(session.assetId) + ' ' + session.databaseName).toLowerCase().includes(route.search.toLowerCase()) && (route.status === 'all' || (route.status === 'active' ? active(session) : !active(session))));
  const paged = slicePage(filtered, route);
  return <div className="rw-stack"><div className="up-filter-bar"><SearchField value={route.search} onChange={q => filters({ q, page: 1 })} label="Search sessions" placeholder="Search resource or database..."/><select aria-label="Filter sessions" value={route.status} onChange={event => filters({ status: event.target.value, page: 1 })}><option value="all">All sessions</option><option value="active">Active now</option><option value="ended">Ended or expired</option></select><button className="rw-action" disabled={!filtered.length} onClick={() => downloadReport('my-sessions.csv', ['Resource', 'Database', 'Started', 'Ended', 'Commands', 'Status'], filtered.map(session => [assetName(session.assetId), session.databaseName, session.createdAt, session.endedAt, session.commandCount, sessionStatus(session)]))}><Download size={14}/>Export</button></div><Panel title="Connection history" description="Your 50 most recent sessions. Times use your local timezone."><Table columns={['Resource', 'Database', 'Started', 'Commands', 'Status', 'Details']} rows={paged.rows.map(session => [<strong>{assetName(session.assetId)}</strong>, <span className="up-mono">{session.databaseName || 'No database selected'}</span>, date(session.createdAt), session.commandCount, <Badge value={sessionStatus(session)}/>, <UserLink to={'/user/sessions/' + session.id} className="up-text-link">View session<ArrowUpRight size={12}/></UserLink>])} empty="No matching sessions"/><Pager count={filtered.length} page={paged.page} onChange={page => filters({ page })}/></Panel></div>;
}

export function UserProfile({ data, workspace, saving, onPreferences, onPassword }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [validation, setValidation] = useState('');
  const [preferences, setPreferences] = useState({ requestUpdates: true, expiryReminders: true });
  useEffect(() => { if (workspace?.preferences) setPreferences(workspace.preferences); }, [workspace?.preferences]);
  if (!data || !workspace) return <LoadingCards/>;
  return <div className="rw-stack"><section className="up-profile-banner"><span className="up-profile-avatar">{data.user.displayName.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</span><div><h2>{data.user.displayName}</h2><p>{data.user.email}</p></div><span className="up-access-state up-access-enabled"><span/>Authenticator protected</span></section><div className="up-detail-grid"><div className="rw-stack"><Panel title="Personal information" description="Contact your administrator to update managed account details."><dl className="up-detail-list"><div><dt>Full name</dt><dd>{data.user.displayName}</dd></div><div><dt>Email address</dt><dd>{data.user.email}</dd></div><div><dt>Department</dt><dd>{workspace.profile.department || 'Not specified'}</dd></div></dl></Panel><Panel title="Change password" description="All your sign-ins and active connections end when you change your password."><form className="rw-form" onSubmit={event => { event.preventDefault(); setValidation(''); if (newPassword !== confirmation) { setValidation('The new passwords do not match.'); return; } onPassword({ currentPassword, newPassword }); }}><label>Current password<input required type="password" autoComplete="current-password" maxLength={128} value={currentPassword} onChange={event => setCurrentPassword(event.target.value)}/></label><div className="up-form-pair"><label>New password<input required type="password" autoComplete="new-password" minLength={8} maxLength={128} value={newPassword} onChange={event => setNewPassword(event.target.value)}/></label><label>Confirm new password<input required type="password" autoComplete="new-password" minLength={8} maxLength={128} value={confirmation} onChange={event => setConfirmation(event.target.value)}/></label></div><small>Use at least 8 characters with uppercase, lowercase, a number and a special character.</small>{validation && <p role="alert" className="rw-message rw-error">{validation}</p>}<div className="up-form-actions"><button className="rw-action rw-primary" disabled={saving}><LockKeyhole size={14}/>{saving ? 'Updating...' : 'Update password'}</button></div></form></Panel></div><div className="rw-stack"><Panel title="Multi-factor authentication"><div className="up-mfa-summary"><span className="up-resource-icon"><ShieldCheck size={24}/></span><div><strong>Authenticator app</strong><p>Required at every sign-in</p></div><Badge value="enabled"/></div><div className="up-review-note"><LockKeyhole size={16}/><p>Need to change your authenticator? Ask your tenant administrator to reset your MFA enrollment.</p></div></Panel><Panel title="Notification preferences" description="Your preferences are saved to your profile."><form className="rw-form" onSubmit={event => { event.preventDefault(); onPreferences(preferences); }}>{[['requestUpdates', 'Request updates', 'Changes to your access request status.'], ['expiryReminders', 'Expiry reminders', 'Reminders about access nearing its end.']].map(([key, title, detail]) => <label className="up-preference" key={key}><span><strong>{title}</strong><small>{detail}</small></span><input type="checkbox" checked={preferences[key]} onChange={event => setPreferences(value => ({ ...value, [key]: event.target.checked }))}/></label>)}<div className="up-form-actions"><button className="rw-action" disabled={saving}>Save preferences</button></div></form></Panel></div></div></div>;
}
