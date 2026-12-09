import { useState } from 'react';
import { Plug } from 'lucide-react';
import DashboardRows from '../../../shared/ui/DashboardRows';
import RecordingDownloadAction from '../../sessions/RecordingDownloadAction';
import SmartResourceActions from '../../smart-groups/SmartResourceActions';
import { Badge, Panel, Table } from '../../../shared/ui/workspace/WorkspaceShell';
import { active, date } from '../../../shared/api/workspaceApi';
import { formatSessionLocation } from '../../session-access/browserLocation';
import { accessLabel, approvalLabel, validUntil } from './LeadAssetInventory';

const sections = { access: 'Access and rules', members: 'Members', sessions: 'Sessions', requests: 'Requests' };
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const duration = seconds => seconds < 60 ? seconds + 's' : Math.floor(seconds / 60) + 'm ' + seconds % 60 + 's';

function PagedTable({ label, rows, columns, render, empty }) {
  return <DashboardRows rows={rows} label={label} hideSinglePage>{page =>
    <Table columns={columns} rows={page.map(render)} empty={empty}/>}
  </DashboardRows>;
}

export default function LeadAssetDetails({
  asset, detail, inventory, personal, token, busy, canConnect, onConnect, onResume, onRefresh, onRequest, onAction, onOpenRequests,
}) {
  const [section, setSection] = useState('access');
  if (!detail) return <p className="rw-loading" role="status">Loading asset details…</p>;
  const personalPaths = personal.resources.filter(row => row.smart?.resourceKey === asset.key);
  const grantIds = new Set(personalPaths.map(row => row.id));
  const ownSessions = personal.sessions.filter(row => grantIds.has(row.assignmentId));
  const ownRequests = personal.requests.filter(row => row.resourceKey === asset.key);
  const members = inventory.people.map(person => ({
    ...person, paths: detail.paths.filter(path => path.userIds.includes(person.id)),
  })).filter(person => person.paths.length);
  const isExpiring = asset.paths.some(path => path.status === 'expiring soon');

  return <div className="rw-stack">
    <Panel title={detail.name} description={detail.type + ' · ' + detail.environment}>
      <div className="lead-asset-detail-meta">
        {detail.owner && <span>Registered by <strong>{detail.owner}</strong></span>}
        {detail.tags.length > 0 && <span>Tags <strong>{detail.tags.join(', ')}</strong></span>}
        <span>Last team use <strong>{asset.lastUsed ? date(asset.lastUsed) : 'No recorded use'}</strong></span>
        <span>Failed connections in 30 days <strong>{detail.failed}</strong></span>
        {asset.unused && <Badge value="Unused for 30 days"/>}{isExpiring && <Badge value="Expiring in 7 days"/>}
        {detail.description && <span>Group description <strong>{detail.description}</strong></span>}
      </div>
      <div className="lead-asset-detail-actions">
        <button className="rw-action" disabled={!inventory.people.some(person => person.active)}
          onClick={() => onRequest({ title: 'Request member access', kind: 'access_help', asset })}>Request member access</button>
        {isExpiring && <button className="rw-action" onClick={() => onRequest({ title: 'Request extension', kind: 'asset_help', asset, intent: 'extension' })}>Request extension</button>}
        {asset.unused && <button className="rw-action" onClick={() => onRequest({ title: 'Review unused access', kind: 'asset_help', asset, intent: 'remove' })}>Review unused access</button>}
      </div>
    </Panel>
    <nav className="sg-embedded-nav" aria-label="Asset details">
      {Object.entries(sections).map(([key, label]) => <button className="rw-action" aria-pressed={section === key} key={key} onClick={() => setSection(key)}>{label}</button>)}
    </nav>
    {section === 'access' && <Panel title="Access paths">
      <DashboardRows rows={detail.paths} label="Access paths" hideSinglePage>{paths => <div className="lead-asset-paths">
        {paths.map(path => {
          const assigned = personalPaths.find(row => row.smart.assignmentId === path.id);
          const group = inventory.groups.find(item => item.id === path.groupId);
          const rules = path.rules;
          return <article className="lead-asset-card" key={path.id}>
            <header><h3>{path.groupName}</h3><Badge value={path.personal ? 'My access' : path.status}/></header>
            <dl>
              <div><dt>Access</dt><dd>{accessLabel(path.level)}</dd></div>
              <div><dt>Approval</dt><dd>{approvalLabel(rules.approval)}</dd></div>
              <div><dt>Allowed hours</dt><dd>{rules.weekdays.map(day => days[day]).join(', ')} · {rules.startHourUtc}:00–{rules.endHourUtc}:00 UTC</dd></div>
              <div><dt>MFA</dt><dd>{rules.mfaRequired ? 'Required' : 'Optional'}</dd></div>
              <div><dt>Recording</dt><dd>{rules.requireRecording ? 'Required' : 'Command audit'}</dd></div>
              <div><dt>Business reason</dt><dd>{rules.reasonRequired ? 'Required' : 'Optional'}</dd></div>
              {rules.officeOnly && <div><dt>Network</dt><dd>Office network only</dd></div>}
              {rules.locationRequired && <div><dt>Location</dt><dd>Current location required</dd></div>}
              <div><dt>Valid from</dt><dd>{path.startsAt ? date(path.startsAt) : 'Immediately'}</dd></div>
              <div><dt>Valid till</dt><dd>{validUntil(path.endsAt)}</dd></div>
              {group?.reviewDueAt && <div><dt>Review due</dt><dd>{date(group.reviewDueAt)}</dd></div>}
            </dl>
            {(assigned || group) && <div className="lead-asset-card-actions">
              {group && <>
                <button className="rw-action" onClick={() => onRequest({ title: 'Keep group access', kind: 'asset_help', group, intent: 'keep' })}>Keep group access</button>
                <button className="rw-action" onClick={() => onRequest({ title: 'Request group removal', kind: 'asset_help', group, intent: 'remove' })}>Request removal</button>
              </>}
              {assigned && <SmartResourceActions lead resource={assigned} token={token} onRefresh={onRefresh}/>}
              {assigned && !assigned.awsRole && <button type="button" className="rw-action rw-primary lead-connect-button" disabled={!canConnect(assigned)}
                onClick={() => onConnect(assigned)}><Plug size={15} aria-hidden="true"/>Connect</button>}
            </div>}
          </article>;
        })}
      </div>}</DashboardRows>
    </Panel>}
    {section === 'members' && <Panel title="Assigned members">
      <PagedTable label="Asset members" rows={members} columns={['Member', 'Access paths', 'Delegated actions']} render={member => [
        member.name,
        <ul>{member.paths.map(path => <li key={path.id}>{path.groupName} · {accessLabel(path.level)} · {path.status}</li>)}</ul>,
        <div className="rw-inline">{member.paths.filter(path => path.canPause || path.canRemove).map(path =>
          <div className="rw-inline" key={path.id}>
            {path.canPause && <button className="rw-action" disabled={busy}
              onClick={() => onAction({ title: 'Pause access', action: 'pause', path, member })}>Pause</button>}
            {path.canRemove && <button className="rw-action" disabled={busy}
              onClick={() => onAction({ title: 'Remove access', action: 'remove', path, member })}>Remove</button>}
          </div>)}</div>,
      ]} empty="No members assigned through the visible paths"/>
    </Panel>}
    {section === 'sessions' && <>
      <Panel title="Recent member sessions">
        <PagedTable label="Member sessions" rows={detail.sessions} columns={['Member', 'Started', 'Duration', 'Status', 'Video']} render={row => [
          row.member, date(row.startedAt), duration(row.durationSeconds), <Badge value={row.status}/>,
          <RecordingDownloadAction session={row} role="team-lead" token={token} asset={detail.name} />,
        ]} empty="No recorded member sessions"/>
      </Panel>
      {personalPaths.length > 0 && <Panel title="My sessions">
        <PagedTable label="My sessions" rows={ownSessions} columns={['Database', 'Interface', 'Started', 'Session location', 'Status', 'Actions']} render={row => [
          row.databaseName || '—', row.mode, date(row.createdAt), formatSessionLocation(row.browserLocation), <Badge value={active(row) ? 'active' : row.status === 'active' ? 'expired' : row.status}/>,
          <div className="rw-inline">
            {row.resumable && active(row) && <>
            <button className="rw-action" disabled={busy} onClick={() => onResume(personalPaths.find(path => path.id === row.assignmentId), row)}>Resume</button>
            <button className="rw-action" disabled={busy} onClick={() => onAction({ title: 'Disconnect session', action: 'disconnect', id: row.id })}>Disconnect</button>
            </>}
            <RecordingDownloadAction session={row} role="team-lead" token={token} asset={detail.name} />
          </div>,
        ]} empty="No personal sessions for this asset"/>
      </Panel>}
    </>}
    {section === 'requests' && <>
      <Panel title="Member request history" action={<button className="rw-action" onClick={() => onOpenRequests(asset.name)}>Open Requests &amp; Approvals</button>}>
        <PagedTable label="Member requests" rows={detail.requests} columns={['Member', 'Reason', 'Requested', 'Status']} render={row => [
          row.member, row.reason, date(row.createdAt), <Badge value={row.status}/>,
        ]} empty="No member requests for this asset"/>
      </Panel>
      {asset.paths.some(path => path.personal) && <Panel title="My access requests">
        <PagedTable label="My access requests" rows={ownRequests} columns={['Reason', 'Submitted', 'Review note', 'Status', 'Actions']} render={row => [
          row.reason, date(row.createdAt), row.reviewNote || '—', <Badge value={row.status}/>,
          row.status === 'pending' ? <button className="rw-action" disabled={busy}
            onClick={() => onAction({ title: 'Cancel request', action: 'cancel', id: row.id })}>Cancel request</button> : '—',
        ]} empty="No personal requests for this asset"/>
      </Panel>}
    </>}
  </div>;
}
