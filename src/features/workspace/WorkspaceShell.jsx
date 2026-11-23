import { ChevronRight, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import SolutionFooter from "../../components/SolutionFooter";
import kubernesisLogo from '../../assets/kubernesis-logo.png';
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

export function Table({ columns, rows, empty = 'Nothing here yet' }) {
  return <div className="rw-table-wrap"><table className="rw-table"><thead><tr>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody></table>{!rows.length && <Empty title={empty} description="New activity will appear here when available."/>}</div>;
}

export default function WorkspaceShell({ role, name, email, tabs, tab, setTab, title, description, pending = 0, busy, error, notice, onRefresh, onLogout, toolbar, children, className = '', headerSearch, sidebarContent }) {
  const initials = (name || email || 'U').split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return <div className={'rw-shell ' + className}>
    <a className="rw-skip-link" href="#workspace-content">Skip to content</a>
    <aside className="rw-sidebar">
      <a href={role === 'Team Lead' ? '/?role=Lead' : '/user/dashboard'} className="rw-brand"><span>{role === 'Team Lead' ? <img src={kubernesisLogo} alt="" width="25" height="25"/> : <ShieldCheck size={23}/>}</span><div>KSPLPAM<small>Privileged access</small></div></a>
      <div className="rw-role">{role} workspace</div>
      <nav aria-label={role + ' navigation'}>{tabs.map(({ label, icon: Icon, href }) => {
        const content = <><Icon size={18}/><span>{label}</span>{['Requests & Approvals', 'My Requests'].includes(label) && pending > 0 && <b>{pending}</b>}{tab === label && <ChevronRight size={14}/>}</>;
        return href
          ? <a key={label} href={href} aria-current={tab === label ? 'page' : undefined} onClick={event => { if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); setTab(label); } }}>{content}</a>
          : <button key={label} aria-current={tab === label ? 'page' : undefined} onClick={() => setTab(label)}>{content}</button>;
      })}</nav>
      {sidebarContent}
      {role !== 'User' && <div className="rw-sidebar-footer"><ShieldCheck size={17}/><div>Secure by default<small>Access follows your assigned scope</small></div></div>}
    </aside>
    <div className="rw-body">
      <header className="rw-topbar">
        <div className="rw-breadcrumb">Workspace <ChevronRight size={13}/><strong>{tab}</strong></div>
        {headerSearch}
        <div className="rw-topbar-actions">
          <button aria-label="Refresh workspace" title="Refresh workspace" disabled={busy} onClick={onRefresh}><RefreshCw size={16} className={busy ? 'rw-spin' : ''}/></button>
          <span className="rw-avatar">{initials}</span><div className="rw-identity"><strong>{name || 'Welcome'}</strong><small>{role}</small></div>
          <button aria-label="Sign out" title="Sign out" onClick={onLogout} disabled={busy}><LogOut size={17}/></button>
        </div>
      </header>
      <main id="workspace-content" tabIndex={-1} className="rw-main">
        <div className="rw-page-head"><div><h1>{title || tab}</h1>{tab!=='Dashboard'&&description&&<p>{description}</p>}</div>{toolbar}</div>
        {error && <div role="alert" className="rw-message rw-error">{error}</div>}
        {notice && <div role="status" className="rw-message">{notice}</div>}
        {busy && <p role="status" className="rw-loading">Updating workspace...</p>}
        {children}
      </main>
      <SolutionFooter />
    </div>
  </div>;
}
