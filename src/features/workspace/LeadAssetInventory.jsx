import { useState } from 'react';
import { ArrowUpRight, Boxes, Clock3, Cloud, Database, Download, Globe, KeyRound, Plus, Search, Server, SlidersHorizontal } from 'lucide-react';
import DashboardRows from '../../components/DashboardRows';
import { Badge, Empty, Panel, Stats } from './WorkspaceShell';
import { date, downloadReport } from './workspaceApi';

const initial = { query: '', type: '', environment: '', group: '', status: '', member: '', attention: '' };
const labels = { view: 'View only', connect: 'Connect', manage: 'Manage access' };
export const accessLabel = level => labels[level] || level;
export const approvalLabel = value => ({ none: 'No approval', admin: 'Administrator', lead: 'Team Lead', both: 'Team Lead + administrator' }[value] || '—');
export const validUntil = value => value ? date(value) : 'No end date';
const unique = values => [...new Set(values.filter(Boolean))].sort();
const assetIcons = { database: Database, server: Server, cloud: Cloud, web: Globe };

function Filter({ label, value, onChange, options }) {
  return <label><span>{label}</span><select value={value} onChange={event => onChange(event.target.value)}>
    <option value="">All</option>{options.map(option => <option key={option.id || option} value={option.id || option}>{option.name || option}</option>)}
  </select></label>;
}

export default function LeadAssetInventory({ data, onDetails, onRequest }) {
  const [view, setView] = useState('all');
  const [filter, setFilter] = useState(initial);
  const [showFilters, setShowFilters] = useState(false);
  const group = data.groups.find(item => item.id === filter.group);
  const filterCount = Object.entries(filter).filter(([key, value]) => key !== 'query' && value).length;
  const update = (key, value) => setFilter(current => ({ ...current, [key]: value }));
  const scoped = data.assets.flatMap(asset => {
    const paths = asset.paths.filter(path => (view !== 'personal' || path.personal) &&
      (!filter.group || path.groupId === filter.group) &&
      (!filter.status || path.status === filter.status) && (!filter.member || path.userIds.includes(filter.member)) &&
      (filter.attention !== 'expiring' || path.status === 'expiring soon'));
    const query = filter.query.trim().toLowerCase();
    return paths.length && (!query || [asset.name, asset.type, asset.environment, ...(asset.tags || []), ...paths.map(path => path.groupName)]
      .some(value => value?.toLowerCase().includes(query))) && (!filter.type || asset.type === filter.type) &&
      (!filter.environment || asset.environment === filter.environment) && (filter.attention !== 'unused' || asset.unused)
      ? [{ ...asset, paths }] : [];
  });
  const filterKey = JSON.stringify([view, filter]);
  const report = () => downloadReport('asset-usage.csv',
    ['Asset', 'Type', 'Environment', 'Groups', 'Last member connection', 'Recorded member sessions', 'Unused for 30 days'],
    scoped.map(asset => [asset.name, asset.type, asset.environment, unique(asset.paths.map(path => path.groupName)).join(', '),
      asset.lastUsed, asset.sessions, asset.unused ? 'Yes' : 'No']));

  return <div className="rw-stack">
    <Stats items={[
      { label: 'Assigned assets', value: data.assets.length, icon: Boxes },
      { label: 'My access', value: data.assets.filter(asset => asset.paths.some(path => path.personal)).length, icon: KeyRound },
      { label: 'Expiring in 7 days', value: data.assets.filter(asset => asset.paths.some(path => path.status === 'expiring soon')).length, icon: Clock3 },
    ]}/>
    <div className="lead-asset-toolbar">
      <nav className="sg-embedded-nav" aria-label="Asset views">
        {[['all', 'All assigned assets'], ['personal', 'My access']].map(([value, text]) =>
          <button className="rw-action" key={value} aria-pressed={view === value}
            onClick={() => setView(value)}>{text}</button>)}
      </nav>
      <div className="rw-inline">
        <button className="rw-action" disabled={!scoped.length} onClick={report}><Download size={15}/> Usage report</button>
        <button className="rw-action rw-primary" onClick={() => onRequest({ title: 'Request an asset', kind: 'asset_help' })}><Plus size={15}/>Request an asset</button>
      </div>
    </div>

      {group && <Panel title={group.name} action={<button className="rw-action" onClick={() => update('group', '')}>Clear group filter</button>}>
        <div className="lead-asset-group-review">
          <span>Access review due {date(group.reviewDueAt)}</span>
          <div className="rw-inline">
            <button className="rw-action" onClick={() => onRequest({ title: 'Keep group access', kind: 'asset_help', group, intent: 'keep' })}>Keep</button>
            <button className="rw-action" onClick={() => onRequest({ title: 'Request group removal', kind: 'asset_help', group, intent: 'remove' })}>Request removal</button>
          </div>
        </div>
      </Panel>}
      <div className="lead-asset-filter-panel">
      <div className="lead-asset-searchbar">
        <label className="up-search"><Search size={15}/><input aria-label="Search my assets" placeholder="Search assets" maxLength={120}
          value={filter.query} onChange={event => update('query', event.target.value)}/></label>
        <span className="lead-asset-result" role="status">{scoped.length} {scoped.length === 1 ? 'asset' : 'assets'}</span>
        <button className="rw-action" aria-expanded={showFilters} aria-controls="lead-advanced-filters" onClick={() => setShowFilters(value => !value)}>
          <SlidersHorizontal size={15}/>Filters{filterCount > 0 && <span className="lead-filter-count">{filterCount}</span>}
        </button>
        {(filterCount > 0 || filter.query) && <button className="rw-action" onClick={() => setFilter(initial)}>Clear</button>}
      </div>
      <div className="lead-asset-filters" id="lead-advanced-filters" hidden={!showFilters}>
        <Filter label="Type" value={filter.type} onChange={value => update('type', value)} options={unique(data.assets.map(asset => asset.type))}/>
        <Filter label="Environment" value={filter.environment} onChange={value => update('environment', value)} options={unique(data.assets.map(asset => asset.environment))}/>
        <Filter label="Asset group" value={filter.group} onChange={value => update('group', value)} options={data.groups}/>
        <Filter label="Status" value={filter.status} onChange={value => update('status', value)}
          options={unique(data.assets.flatMap(asset => asset.paths.map(path => path.status)))}/>
        <Filter label="Member" value={filter.member} onChange={value => update('member', value)} options={data.people}/>
        <Filter label="Attention" value={filter.attention} onChange={value => update('attention', value)}
          options={[{ id: 'expiring', name: 'Expiring in 7 days' }, { id: 'unused', name: 'Unused for 30 days' }]}/>
      </div>
      </div>
      <DashboardRows rows={scoped} label="Assigned assets" filterKey={filterKey} hideSinglePage>{assets =>
        assets.length ? <div className="up-asset-grid">{assets.map(asset => {
          const Icon = assetIcons[asset.type] || Boxes;
          return <article className="lead-asset-card" key={asset.key}>
          <header><span className="lead-asset-icon"><Icon size={20} aria-hidden="true"/></span>
            <div className="rw-inline">{unique(asset.paths.map(path => path.status)).map(status => <Badge key={status} value={status}/>)}</div></header>
          <h2>{asset.name}</h2><p>{asset.type} · {asset.environment}</p>
          <dl>
            <div><dt>Asset group</dt><dd>{unique(asset.paths.map(path => path.groupName)).join(', ')}</dd></div>
            <div><dt>Access</dt><dd>{unique(asset.paths.map(path => accessLabel(path.level))).join(', ')}</dd></div>
            <div><dt>Approval</dt><dd>{unique(asset.paths.map(path => approvalLabel(path.approval))).join(', ')}</dd></div>
            <div><dt>Valid till</dt><dd>{unique(asset.paths.map(path => validUntil(path.endsAt))).join(', ')}</dd></div>
            <div><dt>Last team use</dt><dd>{asset.lastUsed ? date(asset.lastUsed) : 'No recorded use'}</dd></div>
          </dl>
          <div className="lead-asset-card-actions">
            {asset.paths.some(path => path.personal) && <Badge value="My access"/>}
            {asset.unused && <Badge value="Unused for 30 days"/>}
            <button className="rw-action rw-primary" onClick={() => onDetails(asset)}>View details<ArrowUpRight size={14}/></button>
          </div>
        </article>;
        })}</div> : <Empty title={data.assets.length ? 'No matching assets' : 'No assets assigned'}
          action={data.assets.length ? <button className="rw-action" onClick={() => setFilter(initial)}>Clear filters</button> : undefined}/>
      }</DashboardRows>
  </div>;
}
