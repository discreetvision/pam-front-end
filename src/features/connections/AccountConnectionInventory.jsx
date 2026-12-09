import { protocolLabel } from '../../shared/lib/protocolLabels';
import { sessionLocation } from "../session-access/browserLocation";
import { useEffect, useState } from 'react';
import { ArrowUpRight, Boxes, Cloud, Database, Globe, KeyRound, LoaderCircle, Monitor, Search, Terminal } from 'lucide-react';
import { connectionApi } from './connectionApi';
import { navigateBrowser } from '../../app/routing/useBrowserRoute';
import { awsConnectionPath } from '../../app/routing/routes.mjs';
import { Modal } from '../user-management/UserImportDialogs';
import { primary, secondary, Status } from '../user-management/UserUi';
const PAGE_SIZE = 9;
const directSql = ["postgresql", "oracle", "mssql"];
const databaseConsoles = ["mysql", "mongodb", ...directSql];
const icons = { database: Database, server: Monitor, web: Globe, api: KeyRound, cloud: Cloud };
export default function AccountConnectionInventory({ accessToken, refreshKey, mode = 'connections' }) {
  const assetMode = mode === 'assets';
  const [data, setData] = useState({ accounts: [], total: 0, counts: {} }), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [protocol, setProtocol] = useState('All'), [query, setQuery] = useState(''), [search, setSearch] = useState(''), [page, setPage] = useState(1), [revision, setRevision] = useState(0), [details, setDetails] = useState(null);
  const [launchAccount, setLaunchAccount] = useState(null);
  const [target, setTarget] = useState(null), [database, setDatabase] = useState("");
  const api = (path, method, body) => connectionApi(accessToken, path, method, body);
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    api(`/inventory?${new URLSearchParams({ protocol, query: search, page: String(page), pageSize: String(PAGE_SIZE) })}`).then(result => { if (active) setData(result); }).catch(err => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, protocol, search, page, revision, refreshKey]);
  useEffect(() => { const timer = setInterval(() => { if (document.visibilityState === 'visible') setRevision(value => value + 1); }, 30000); return () => clearInterval(timer); }, []);
  async function connect(account, mode, selectedDatabase) {
    if (busy) return;
    if (account.type === 'web') { setError('Screen recording is required. Direct web access is blocked.'); return; }
    if (account.type === 'server') {
      if (mode === 'terminal' && account.protocol === 'RDP') { setDetails(account); return; }
      setBusy(true); setError('');
      try {
        const result = await api(`/inventory/server/${account.id}/launch`, 'POST', await sessionLocation());
        window.location.assign(result.launchUrl);
      } catch (err) { setError(err.message); } finally { setBusy(false); }
      return;
    }
    if (account.type !== 'database' || !databaseConsoles.includes(account.platform.toLowerCase())) { setDetails(account); return; }
    setBusy(true); setError('');
    const provider = account.platform.toLowerCase();
    const route = directSql.includes(provider) ? 'sql' : provider;
    try {
      const result = await api(`/inventory/${route}/${account.id}/sessions`, 'POST', { mode, ...await sessionLocation(), ...(selectedDatabase ? { database: selectedDatabase } : {}) });
      setTarget(null);
      navigateBrowser('/connections/' + route + '/' + result.session.id);
    } catch (err) {
      if (err.code === 'SQL_DATABASE_REQUIRED') { setDatabase(''); setTarget({ account, mode }); }
      else setError(err.message);
    } finally { setBusy(false); }
  }
  return <section className="space-y-4">
    <form className="connection-toolbar connection-filterbar" onSubmit={event => { event.preventDefault(); setSearch(query); setPage(1); }}>
      <label className="connection-filter-label">Protocol
        <select className="auth-input" value={protocol} onChange={event => { setProtocol(event.target.value); setPage(1); }}>
          {['All', 'RDP', 'SSH', 'SQL', 'Web', 'API', 'Cloud'].map(value => <option key={value} value={value}>{value === 'All' ? 'All protocols' : protocolLabel(value)}</option>)}
        </select>
      </label>
      <label className="relative min-w-0 flex-1">
        <Search size={15} className="absolute left-3 top-3 text-slate-400"/>
        <input className="auth-input !pl-9" aria-label="Search saved connection accounts" placeholder={assetMode ? 'Search resources' : 'Search accounts'} maxLength={120} value={query} onChange={event => setQuery(event.target.value)}/>
      </label>
      <button className={secondary}>Search</button>
    </form>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
    {busy && <p role="status" className="flex items-center gap-2 text-xs text-[#155968]"><LoaderCircle size={15} className="animate-spin"/> Connecting with saved credentials…</p>}
    <div className="connection-account-grid" aria-busy={loading}>{data.accounts.map(account => {
      const Icon = icons[account.type] || Boxes;
      const provider = account.platform.toLowerCase();
      const aws = account.type === 'cloud' && provider === 'aws';
      const hasConsole = account.type === 'database' && databaseConsoles.includes(provider);
      const canLaunch = aws || hasConsole || ['server', 'web'].includes(account.type);
      return <article key={account.type + account.id} className="connection-card connection-account-card" data-provider={provider.replaceAll(' ', '_')}>
        <header className="connection-account-head">
          <span className="connection-protocol"><Icon size={18}/>{protocolLabel(account.protocol || account.type)}</span>
          <Status tone={account.status === 'active' ? 'green' : 'neutral'}>{account.status}</Status>
        </header>
        <h3 className="connection-account-title">{account.title}</h3>
        {account.host && <p className="connection-card-endpoint">{account.host}{account.port ? ':' + account.port : ''}</p>}
        {account.username && <dl className="connection-card-account"><dt>Account</dt><dd>{account.username}</dd></dl>}
        <footer className="connection-launch-actions">
          {(assetMode || !canLaunch) && <button className={secondary} onClick={() => setDetails(account)}>Details</button>}
          {!assetMode && canLaunch && <button type="button" className={primary + " connection-connect-button"} aria-label={"Connect to " + account.title} disabled={busy || account.status !== 'active'} onClick={() => {
            if (aws) navigateBrowser(awsConnectionPath(account.id));
            else if (hasConsole) setLaunchAccount(account);
            else connect(account, 'web');
          }}><ArrowUpRight size={15}/> Connect</button>}
        </footer>
      </article>;
    })}</div>
    {!data.accounts.length && <div className="connection-empty"><Database size={30}/><h3>{loading ? 'Loading saved accounts…' : 'No matching accounts'}</h3><p>Adjust the filters to find a saved account.</p>{!assetMode && <button className={secondary+' mt-4'} onClick={() => navigateBrowser('/accounts')}>Open Accounts <ArrowUpRight size={13}/></button>}</div>}
    <div className="flex items-center justify-between text-xs text-slate-500"><span>{data.total} matching {assetMode ? 'resources' : 'accounts'} · Page {page}</span><div className="flex gap-2"><button className={secondary} disabled={loading || page === 1} onClick={() => setPage(value => value - 1)}>Previous</button><button className={secondary} disabled={loading || page * PAGE_SIZE >= data.total} onClick={() => setPage(value => value + 1)}>Next</button></div></div>
    {launchAccount && <Modal title="Choose how to connect" subtitle={launchAccount.title} onClose={() => setLaunchAccount(null)}>
      <div className="connection-mode-grid">
        {[['web', 'Web editor', Globe], ['terminal', 'Terminal', Terminal]].map(([mode, label, Icon]) =>
          <button key={mode} type="button" className={secondary} onClick={() => {
            const account = launchAccount;
            setLaunchAccount(null);
            connect(account, mode);
          }}><Icon size={17}/> {label}</button>)}
      </div>
    </Modal>}
    {target && <Modal title="Choose a database" subtitle={target.account.title} onClose={() => { if (!busy) setTarget(null); }}>
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); connect(target.account, target.mode, database.trim()); }}>
        <label className="block text-sm">Database name<input className="auth-input mt-2" required autoFocus maxLength={128} value={database} onChange={event => setDatabase(event.target.value)} disabled={busy}/></label>
        {error && <p role="alert" className="text-sm">{error}</p>}
        <button className={primary} disabled={busy || !database.trim()}>Connect</button>
      </form>
    </Modal>}
    {details && <Modal title={'Account details'} subtitle={details.title} onClose={() => setDetails(null)}><>{assetMode ? <dl className="grid grid-cols-2 gap-4 text-xs">{Object.entries({ Resource: details.title, Type: details.type, Platform: details.platform, Endpoint: details.host || 'Not provided', Port: details.port || 'Not applicable', Account: details.username || 'Not provided', Status: details.status }).map(([label,value]) => <div key={label}><dt className="text-slate-400">{label}</dt><dd className="mt-1 break-words text-slate-800">{value}</dd></div>)}</dl> : <p className="text-sm leading-6 text-slate-600">{details.type === 'server' ? 'This Windows account uses the RDP Web desktop. For a terminal, onboard an SSH account for this host.' : details.type === 'database' ? 'This database provider does not have an interactive console.' : 'API and cloud credentials are visible here as saved accounts. They do not expose an interactive Web or terminal session in this release.'}</p>}</></Modal>}
  </section>;
}
