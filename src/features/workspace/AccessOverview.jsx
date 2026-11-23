import { useEffect, useState } from 'react';
import { ArrowUpRight, Boxes, ClipboardCheck } from 'lucide-react';
import DashboardRows from '../../components/DashboardRows';
import { Distribution } from '../pam/DashboardCharts';
import { Badge, Panel, Table } from './WorkspaceShell';
import { workspaceApi } from './workspaceApi';
import './access-overview.css';

const smartPath = '/api/v1/admin/smart-groups';
export default function AccessOverview({ token, revision = 0, onGroups }) {
  const [smart, setSmart] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    async function load() {
      try {
        const result = await workspaceApi(smartPath, token);
        if (live) {
          setSmart(result);
          setError('');
        }
      } catch (cause) {
        if (live) setError(cause.message);
      }
    }
    load();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 60000);
    return () => { live = false; clearInterval(timer); };
  }, [token, revision]);

  const groups = smart?.groups || [];
  const assignments = smart?.assignments || [];
  const groupTypes = [
    {label: 'Asset groups', count: groups.filter(group => group.kind === 'asset').length, color: '#28766b'},
    {label: 'User groups', count: groups.filter(group => group.kind === 'user').length, color: '#6673a4'},
  ];
  const grantStates = [
    {label: 'Active', count: assignments.filter(assignment => assignment.effectiveStatus === 'active').length, color: '#28766b'},
    {label: 'Paused or scheduled', count: assignments.filter(assignment => ['paused', 'scheduled'].includes(assignment.effectiveStatus)).length, color: '#ad783e'},
    {label: 'Expired or revoked', count: assignments.filter(assignment => ['expired', 'revoked'].includes(assignment.effectiveStatus)).length, color: '#646d7a'},
  ];
  const smartPending = smart?.requests.filter(request => request.effectiveStatus === 'pending').length;
  const metrics = [
    {label: 'Smart Groups', value: smart ? groups.length : null, icon: Boxes, action: onGroups},
    {label: 'Active assignments', value: smart ? grantStates[0].count : null, icon: ClipboardCheck, action: onGroups},
  ];
  return <div className="access-overview">
    <div className="access-overview-metrics">
      {metrics.map(({label, value, icon: Icon, action}) =>
        <button type="button" className="access-overview-metric" key={label} onClick={action}>
          <span className="access-overview-icon"><Icon size={19} aria-hidden="true"/></span>
          <span><small>{label}</small><strong>{value ?? '—'}</strong></span><ArrowUpRight size={15} aria-hidden="true"/>
        </button>
      )}
    </div>
      <Panel title="Groups and assignments" action={<button className="rw-action" onClick={onGroups}>Open Smart Groups<ArrowUpRight size={13}/></button>}>
        {error && <p role="alert" className="access-overview-message">{error}</p>}
        {!smart ? <p className="access-overview-message">{error ? 'Group data unavailable' : 'Loading groups…'}</p> :
          <>
            <div className="access-overview-charts">
              <Distribution rows={groupTypes} totalLabel="Groups"/>
              <div className="access-overview-grants">
                <Distribution rows={grantStates} variant="strip" totalLabel="Assignment status"/>
                <p>{smartPending} pending Smart Group {smartPending === 1 ? 'request' : 'requests'}</p>
              </div>
            </div>
            <DashboardRows rows={groups} label="Overview groups">{pageRows =>
              <Table columns={['Group', 'Type', 'Members / assets', 'Status']} rows={pageRows.map(group => [
                <strong>{group.name}</strong>, group.kind === 'asset' ? 'Asset group' : 'User group',
                group.memberCount, <Badge value={group.status}/>,
              ])} empty="No groups in scope"/>
            }</DashboardRows>
          </>
        }
      </Panel>
  </div>;
}
