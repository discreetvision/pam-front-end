import { ChevronRight, RefreshCw, ShieldCheck } from 'lucide-react';
import SolutionFooter from "../../components/SolutionFooter";
import ProductBrand from '../../components/ProductBrand';
import AccountMenu from '../../components/AccountMenu';
import WorkspaceCompany from '../../components/WorkspaceCompany';
import './workspace.css';

export function Empty({ icon: Icon = ShieldCheck, title, description, action }) {
  return <div className="rw-empty"><span><Icon size={24}/></span><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function Badge({ value }) {
  const good = ['active', 'approved', 'lead_approved', 'fulfilled', 'success', 'enabled'].includes(String(value).toLowerCase());
  const waiting = ['pending', 'pending_activation'].includes(value);
  return <span className={'rw-badge ' + (good ? 'rw-good' : waiting ? 'rw-wait' : '')}>{String(value || 'Unknown').replaceAll('_', ' ')}</span>;
}

export function Stats({ items }) {
  return <div className="rw-stats">{items.map(({ label, value, detail, icon: Icon }) =>
    <article className="rw-stat" key={label}><div><span>{label}</span>{Icon && <Icon size={17}/>}</div><strong>{value ?? '\u2014'}</strong><small>{detail}</small></article>
  )}</div>;
}

export function Panel({ title, description, action, children }) {
  return <section className="rw-panel"><div className="rw-panel-head"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>{children}</section>;
}

export function Table({ columns, rows, empty = 'Nothing here yet', stacked = false }) {
  return <div className={'rw-table-wrap' + (stacked ? ' se-stacked-table' : '')}>
    <table className="rw-table" role={stacked ? 'table' : undefined}>
      <thead role={stacked ? 'rowgroup' : undefined}><tr role={stacked ? 'row' : undefined}>{columns.map(column =>
        <th key={column} scope="col" role={stacked ? 'columnheader' : undefined}>{column}</th>)}</tr></thead>
      <tbody role={stacked ? 'rowgroup' : undefined}>{rows.map((row, index) => <tr key={index} role={stacked ? 'row' : undefined}>
        {row.map((cell, i) => <td key={i} role={stacked ? 'cell' : undefined}>
          {stacked && <span className="se-cell-label" aria-hidden="true">{columns[i]}</span>}
          {stacked ? <div className="se-cell-value">{cell}</div> : cell}
        </td>)}
      </tr>)}</tbody>
    </table>
    {!rows.length && <Empty title={empty} description="New activity will appear here when available."/>}
  </div>;
}

export default function WorkspaceShell({ role, name, email, companyName, tabs, tab, setTab, title, description, pending = 0, busy, error, notice, onRefresh, onLogout, toolbar, children, className = '', headerSearch, sidebarContent }) {
  const PageIcon = tabs.find(item => item.label === tab)?.icon;
  const profileTab = tabs.find(item => item.label === 'Profile');
  const accountActions = onRefresh
    ? [{ label: 'Refresh workspace', icon: RefreshCw, onSelect: onRefresh, disabled: busy }]
    : [];
  return <div className={'rw-shell ' + className}>
    <a className="rw-skip-link" href="#workspace-content">Skip to content</a>
    <aside className="rw-sidebar">
      <ProductBrand href={role === 'Team Lead' ? '/?role=Lead' : '/user/dashboard'} className="rw-brand" />
      <div className="rw-role">{role} workspace</div>
      <select className="workspace-mobile-nav" aria-label={role + ' navigation'} value={tab} onChange={event => setTab(event.target.value)}>
        {tabs.map(({ label }) => <option key={label} value={label}>
          {label}{pending > 0 && ['Requests & Approvals', 'My Requests'].includes(label) ? ' (' + pending + ')' : ''}
        </option>)}
      </select>
      <nav aria-label={role + ' navigation'}>{tabs.map(({ label, icon: Icon, href }) => {
        const content = <><Icon size={18} aria-hidden="true"/><span>{label}</span>{['Requests & Approvals', 'My Requests'].includes(label) && pending > 0 && <b>{pending}</b>}{tab === label && <ChevronRight size={14} aria-hidden="true"/>}</>;
        return href
          ? <a key={label} href={href} aria-current={tab === label ? 'page' : undefined} onClick={event => { if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); setTab(label); } }}>{content}</a>
          : <button type="button" key={label} aria-current={tab === label ? 'page' : undefined} onClick={() => setTab(label)}>{content}</button>;
      })}</nav>
      {sidebarContent}
      <WorkspaceCompany name={companyName} className="hidden md:block" />
    </aside>
    <div className="rw-body">
      <header className="rw-topbar">
        <div className="rw-breadcrumb">Workspace <ChevronRight size={13}/><strong>{tab}</strong></div>
        {headerSearch}
        <div className="rw-topbar-actions">
          <AccountMenu name={name} email={email} role={role} onSignOut={onLogout} actions={accountActions}
            onProfile={profileTab ? () => setTab(profileTab.label) : undefined} />
        </div>
      </header>
      <main id="workspace-content" tabIndex={-1} className="rw-main">
        <div className="rw-page-head"><div className="workspace-page-title">
          {PageIcon && <span className="workspace-page-icon"><PageIcon size={20} aria-hidden="true"/></span>}
          <div><h1>{title || tab}</h1>{tab!=='Dashboard'&&description&&<p>{description}</p>}</div>
        </div>{toolbar}</div>
        {error && <div role="alert" className="rw-message rw-error">{error}</div>}
        {notice && <div role="status" className="rw-message">{notice}</div>}
        {busy && <p role="status" className="rw-loading">Updating workspace...</p>}
        {children}
      </main>
      <WorkspaceCompany name={companyName} className="md:hidden" />
      <SolutionFooter />
    </div>
  </div>;
}
