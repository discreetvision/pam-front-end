import { useState } from 'react';
import { ArrowUpRight, Boxes, Cloud, Database, Globe, KeyRound, Plug, Search, Server } from 'lucide-react';
import DashboardRows from '../../../shared/ui/DashboardRows';
import { Badge, Empty } from '../../../shared/ui/workspace/WorkspaceShell';
import { date } from '../../../shared/api/workspaceApi';

const levels = { view: 'View only', connect: 'Connect', manage: 'Manage access' };
export const accessLabel = level => levels[level] || level;
export const approvalLabel = value => ({ none: 'No approval', admin: 'Administrator', lead: 'Team Lead', both: 'Team Lead + administrator' }[value] || '—');
export const validUntil = value => value ? date(value) : 'No end date';

const assetIcons = { database: Database, server: Server, cloud: Cloud, web: Globe, api: KeyRound };
const views = [
  { id: 'all', label: 'All assets', icon: Boxes },
  { id: 'personal', label: 'My access', icon: KeyRound },
];
const unique = values => [...new Set(values.filter(Boolean))];

export default function LeadAssetInventory({ data, resources, canConnect, onDetails, onConnect }) {
  const [view, setView] = useState('all');
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const scoped = data.assets.flatMap(asset => {
    const paths = view === 'personal' ? asset.paths.filter(path => path.personal) : asset.paths;
    const searchable = [asset.name, asset.type, asset.environment, ...(asset.tags || []), ...paths.map(path => path.groupName)];
    return paths.length && (!search || searchable.some(value => value?.toLowerCase().includes(search)))
      ? [{ ...asset, paths }] : [];
  });

  return <div className="rw-stack lead-asset-inventory">
    <div className="lead-asset-toolbar">
      <nav className="lead-asset-tabs" aria-label="Asset views">
        {views.map(({ id, label, icon: Icon }) =>
          <button type="button" className="rw-action" key={id} aria-pressed={view === id} onClick={() => setView(id)}>
            <Icon size={16} aria-hidden="true"/>{label}
          </button>)}
      </nav>
      <div className="lead-asset-searchbar">
        <label className="up-search">
          <Search size={16} aria-hidden="true"/>
          <input type="search" aria-label="Search assets" placeholder="Search assets" maxLength={120}
            value={query} onChange={event => setQuery(event.target.value)}/>
        </label>
        <span className="lead-asset-result" role="status">{scoped.length} {scoped.length === 1 ? 'asset' : 'assets'}</span>
      </div>
    </div>

    <DashboardRows rows={scoped} label="Assigned assets" filterKey={JSON.stringify([view, search])} hideSinglePage>{page =>
      page.length ? <div className="lead-asset-inventory-grid">{page.map(asset => {
        const Icon = assetIcons[asset.type] || Boxes;
        const statuses = unique(asset.paths.map(path => path.status));
        const access = unique(asset.paths.map(path => accessLabel(path.level)));
        const personalIds = new Set(asset.paths.filter(path => path.personal).map(path => path.id));
        const connectable = resources.filter(resource => resource.smart?.resourceKey === asset.key &&
          personalIds.has(resource.smart.assignmentId) && canConnect(resource));
        return <article className="lead-asset-card" key={asset.key} data-type={asset.type}>
          <header>
            <span className="lead-asset-icon"><Icon size={19} aria-hidden="true"/></span>
            <div className="rw-inline">{statuses.map(status => <Badge key={status} value={status}/>)}</div>
          </header>
          <div className="lead-asset-card-heading">
            <h2>{asset.name}</h2>
            <p>{[asset.type, asset.environment].filter(Boolean).join(' · ')}</p>
          </div>
          <footer className="lead-asset-card-actions">
            <span>{access.join(' · ')}</span>
            <div className="rw-inline">
              <button type="button" className="rw-action" aria-label={'Details for ' + asset.name} onClick={() => onDetails(asset)}>
                Details<ArrowUpRight size={14} aria-hidden="true"/>
              </button>
              {connectable.length > 0 && <button type="button" className="rw-action rw-primary lead-connect-button"
                aria-label={'Connect to ' + asset.name} onClick={() => {
                  if (connectable.length === 1) onConnect(asset, connectable[0]);
                  else onDetails(asset);
                }}><Plug size={15} aria-hidden="true"/>Connect</button>}
            </div>
          </footer>
        </article>;
      })}</div> : <Empty title={search ? 'No matching assets' : view === 'personal' ? 'No personal assets assigned' : 'No assets assigned'}
        action={search ? <button type="button" className="rw-action" onClick={() => setQuery('')}>Clear search</button> : undefined}/>
    }</DashboardRows>
  </div>;
}
