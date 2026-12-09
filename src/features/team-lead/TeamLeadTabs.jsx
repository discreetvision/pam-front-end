import { protocolLabel } from '../../shared/lib/protocolLabels';
import { ArrowUpRight, ClipboardCheck, Database, Download, Monitor, ShieldCheck } from 'lucide-react';
import DashboardRows from '../../shared/ui/DashboardRows';
import { Distribution } from '../admin/DashboardCharts';
import { Badge, Empty, Panel, Stats, Table } from '../../shared/ui/workspace/WorkspaceShell';
import { active, date, downloadReport } from '../../shared/api/workspaceApi';

const sessionColumns = ['Member', 'Asset', 'Database', 'Started', 'Expires / ended', 'Commands', 'Status'];
export const requestColumns = ['Member', 'Asset', 'Reason', 'Duration', 'Status', 'Review'];
const matches = (query, ...values) => values.some(value => String(value ?? '').toLowerCase().includes(query.trim().toLowerCase()));
const sessionStatus = session => active(session) ? 'active' : session.status === 'active' ? 'expired' : session.status;
const requestStatus = { pending: 'Team review', lead_approved: 'Admin review', fulfilled: 'Access granted', rejected: 'Rejected', cancelled: 'Cancelled' };
export const requestLabel = status => requestStatus[status] || status;

function Filters({ query, setQuery, filter, setFilter, options, subject }) {
  return <div className="lead-filters">
    <input type="search" className="rw-search" aria-label={`Search ${subject}`} placeholder={`Search ${subject}`} value={query} onChange={e => setQuery(e.target.value)}/>
    {options && <select className="rw-search" aria-label={`Filter ${subject}`} value={filter} onChange={e => setFilter(e.target.value)}>
      {Object.entries(options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>}
  </div>;
}

export function LeadInventory({ data, onEdit, ...filters }) {
  const { assets, assignments, team } = data;
  const rows = assets.filter(a => matches(filters.query, a.name, protocolLabel(a.protocol), a.environment) && (filters.filter === 'all' || a.status === filters.filter));
  const options = Object.fromEntries([['all', 'All statuses'], ...[...new Set(assets.map(a => a.status))].map(status => [status, status])]);
  return <Panel title="Team inventory" description={`${assets.length} assigned resources`} action={<Filters {...filters} options={options} subject="assets"/>}>
    <DashboardRows rows={rows} label="Team inventory" filterKey={`${team.id}/${filters.query}/${filters.filter}`}>{page => page.length ?
      <div className="lead-inventory">{page.map(asset => <article className="rw-asset-card" key={asset.id}>
        <div className="rw-card-top"><Database size={20}/><Badge value={asset.status}/></div>
        <h3>{asset.name}</h3><p>{[protocolLabel(asset.protocol), asset.environment].filter(Boolean).join(' · ')}</p>
        {asset.note && <p className="lead-asset-note">{asset.note}</p>}
        <footer><small>{new Set(assignments.filter(a => a.assetId === asset.id).map(a => a.subjectId)).size} directly assigned members</small><button className="rw-action" onClick={() => onEdit(asset)}>Edit note</button></footer>
      </article>)}</div> : <Empty icon={Database} title="No matching assets" description="Assigned resources for this team appear here."/>}</DashboardRows>
  </Panel>;
}

export function LeadRequests({ data, person, asset, renderRows, ...filters }) {
  const rows = data.requests.filter(r => matches(filters.query, person(r.userId), asset(r.assetId), r.reason) && (filters.filter === 'all' || r.status === filters.filter));
  const totals = ['pending', 'lead_approved', 'fulfilled'].map(status => ({ label: requestLabel(status), value: data.requests.filter(r => r.status === status).length, icon: ClipboardCheck }));
  return <div className="rw-stack"><Stats items={totals}/>
    <Panel title="Team requests" description="Team approval sends the request to a tenant administrator for the access decision." action={<Filters {...filters} options={{ all: 'All statuses', ...requestStatus }} subject="requests"/>}>
      <DashboardRows label="Team requests" rows={rows} fixedPageSize={5} filterKey={`${data.team.id}/${filters.query}/${filters.filter}`}>{page =>
        <Table columns={requestColumns} rows={renderRows(page)} empty="No matching requests"/>
      }</DashboardRows>
    </Panel>
  </div>;
}

export function LeadMembers({ data, onView, ...filters }) {
  const rows = data.members.filter(m => matches(filters.query, m.displayName, m.email, m.companyEmail, m.department));
  return <Panel title="Team directory" description={`${data.members.length} members`} action={<Filters {...filters} subject="members"/>}>
    <DashboardRows rows={rows} label="Team directory" filterKey={`${data.team.id}/${filters.query}`}>{page =>
      <Table columns={['Member', 'Department', 'Account status', 'Direct assets', 'Access']} empty="No matching members" rows={page.map(m => [
        <><strong>{m.displayName}</strong><small>{m.companyEmail || m.email}</small></>,
        m.department || '—', <Badge value={m.status}/>,
        new Set(data.assignments.filter(a => a.subjectId === m.id).map(a => a.assetId)).size,
        <button className="rw-action" onClick={() => onView(m)}>View access<ArrowUpRight size={12}/></button>,
      ])}/>
    }</DashboardRows>
  </Panel>;
}

function effectiveExpiry(session) {
  return session.deadline && Date.parse(session.deadline) < Date.parse(session.expiresAt) ? session.deadline : session.expiresAt;
}

export function LeadSessions({ data, person, asset, ...filters }) {
  const running = data.sessions.filter(active).length;
  const rows = data.sessions.filter(s => matches(filters.query, person(s.userId), asset(s.assetId), s.databaseName) && (filters.filter === 'all' || sessionStatus(s) === filters.filter));
  return <div className="rw-stack">
    <Stats items={[{ label: 'Active connections', value: running, icon: Monitor }, { label: 'Recent connections', value: data.sessions.length, icon: Database }, { label: 'Recent sign-ins', value: data.logins?.length || 0, icon: ShieldCheck }]}/>
    <Panel title="Asset sessions" description="Up to 200 recent connections to team assets." action={<Filters {...filters} options={{ all: 'All statuses', active: 'Active', ended: 'Ended', expired: 'Expired' }} subject="sessions"/>}>
      <DashboardRows rows={rows} label="Team connections" filterKey={`${data.team.id}/${filters.query}/${filters.filter}`}>{page => <Table columns={sessionColumns} empty="No matching connections" rows={page.map(s => [
        <strong>{person(s.userId)}</strong>, asset(s.assetId), s.databaseName || '—', date(s.createdAt), date(s.endedAt || effectiveExpiry(s)), s.commandCount, <Badge value={sessionStatus(s)}/>,
      ])}/>}</DashboardRows>
    </Panel>
    <LeadSignIns data={data}/>
  </div>;
}

export function LeadSignIns({ data }) {
  return <Panel title="Sign-in history">
    <DashboardRows rows={data.logins || []} label="Team sign-ins" filterKey={data.team.id}>{page =>
      <Table columns={['Member', 'Started', 'Expires', 'Status']} rows={page.map(login => [
        <strong>{login.user.displayName}</strong>, date(login.createdAt), date(login.expiresAt), <Badge value={login.status}/>,
      ])} empty="No recorded sign-ins for this team"/>
    }</DashboardRows>
  </Panel>;
}

export function LeadReports({ data, person, asset, period, setPeriod }) {
  const start = Date.now() - Number(period) * 86400000;
  const sessions = data.sessions.filter(s => Date.parse(s.createdAt) >= start);
  const requests = data.requests.filter(r => Date.parse(r.createdAt) >= start);
  const report = () => downloadReport('team-activity.csv', ['Team', ...sessionColumns], sessions.map(s => [data.team.name, person(s.userId), asset(s.assetId), s.databaseName, s.createdAt, s.endedAt || effectiveExpiry(s), s.commandCount, sessionStatus(s)]));
  const requestReport = () => downloadReport('team-requests.csv', ['Team', 'Member', 'Asset', 'Submitted', 'Duration (hours)', 'Status'], requests.map(r => [data.team.name, person(r.userId), asset(r.assetId), r.createdAt, r.durationHours, requestLabel(r.status)]));
  const outcomes = Object.keys(requestStatus).map((status, index) => ({ label: requestLabel(status), count: requests.filter(r => r.status === status).length, color: ['#a36a32', '#4c7180', '#286a5b', '#a75453', '#667477'][index] }));
  const totals = [
    { label: 'Connections started', value: sessions.length, icon: Monitor },
    { label: 'Commands in these connections', value: sessions.reduce((sum, s) => sum + s.commandCount, 0), icon: Database },
    { label: 'Requests submitted', value: requests.length, icon: ClipboardCheck },
  ];
  return <div className="rw-stack">
    <Panel title="Activity summary" description="Based on the latest 200 connections and 200 requests for this team." action={<select className="rw-search" aria-label="Reporting period" value={period} onChange={e => setPeriod(e.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select>}><Stats items={totals}/></Panel>
    <Panel title="Request outcomes" action={<button className="rw-action" disabled={!requests.length} onClick={requestReport}><Download size={14}/> Export requests</button>}><Distribution rows={outcomes} totalLabel="Requests"/></Panel>
    <Panel title="Activity by member" action={<button className="rw-action rw-primary" disabled={!sessions.length} onClick={report}><Download size={14}/> Export connections</button>}>
      <DashboardRows rows={data.members} label="Member activity" filterKey={`${data.team.id}/${period}`}>{page => <Table columns={['Member', 'Connections', 'Commands', 'Active now']} empty="No team members" rows={page.map(m => {
        const personal = sessions.filter(s => s.userId === m.id);
        return [<strong>{m.displayName}</strong>, personal.length, personal.reduce((sum, s) => sum + s.commandCount, 0), personal.filter(active).length];
      })}/>}</DashboardRows>
    </Panel>
  </div>;
}
