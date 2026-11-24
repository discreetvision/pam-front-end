import { useEffect, useState } from 'react';
import { ArrowUpRight, Boxes, Cloud, Database, Globe, KeyRound, LoaderCircle, Monitor, Search, Terminal } from 'lucide-react';
import { connectionApi } from './connectionApi';
import { navigateBrowser } from '../useBrowserRoute';
import { awsConnectionPath, connectionPaths } from '../routes.mjs';
import { Modal } from '../users/UserImportDialogs';
import { primary, secondary, Status } from '../users/UserUi';
const directSql = ["postgresql", "oracle", "mssql"];
const databaseConsoles = ["mysql", "mongodb", ...directSql];
const icons = { database: Database, server: Monitor, web: Globe, api: KeyRound, cloud: Cloud };
export default function AccountConnectionInventory({ accessToken, refreshKey, mode = 'connections' }) {
  const assetMode = mode === 'assets';
  const [data, setData] = useState({ accounts: [], total: 0, counts: {} }), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [protocol, setProtocol] = useState('All'), [query, setQuery] = useState(''), [search, setSearch] = useState(''), [page, setPage] = useState(1), [revision, setRevision] = useState(0), [details, setDetails] = useState(null);
  const [target, setTarget] = useState(null), [database, setDatabase] = useState("");
  const api = (path, method, body) => connectionApi(accessToken, path, method, body);
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    api(`/inventory?${new URLSearchParams({ protocol, query: search, page: String(page) })}`).then(result => { if (active) setData(result); }).catch(err => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, protocol, search, page, revision, refreshKey]);
  useEffect(() => { const timer = setInterval(() => { if (document.visibilityState === 'visible') setRevision(value => value + 1); }, 30000); return () => clearInterval(timer); }, []);
  async function connect(account, mode, selectedDatabase) {
    if (busy) return;
    if (account.type === 'web') { window.open(account.host, '_blank', 'noopener,noreferrer'); return; }
    if (account.type === 'server') {
      if (mode === 'terminal' && account.protocol === 'RDP') { setDetails(account); return; }
      const popup = window.open('about:blank', '_blank'); if (!popup) { setError('Allow popups to open the secure gateway.'); return; } popup.opener = null; popup.document.body.textContent = 'Authorizing secure connection…';
      setBusy(true); setError('');
      try { const result = await api(`/inventory/server/${account.id}/launch`, 'POST', {}); popup.location.replace(result.launchUrl); } catch (err) { popup.close(); setError(err.message); } finally { setBusy(false); }
      return;
    }
    if (account.type !== 'database' || !databaseConsoles.includes(account.platform.toLowerCase())) { setDetails(account); return; }
    setBusy(true); setError('');
    const provider = account.platform.toLowerCase();
    const route = directSql.includes(provider) ? 'sql' : provider;
    try {
      const result = await api(`/inventory/${route}/${account.id}/sessions`, 'POST', { mode, ...(selectedDatabase ? { database: selectedDatabase } : {}) });
      setTarget(null);
      navigateBrowser('/connections/' + route + '/' + result.session.id);
    } catch (err) {
      if (err.code === 'SQL_DATABASE_REQUIRED') { setDatabase(''); setTarget({ account, mode }); }
      else setError(err.message);
    } finally { setBusy(false); }
  }
  const total = Object.values(data.counts).reduce((sum, count) => sum + count, 0);
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold text-slate-800">{assetMode ? 'Resources from your vault' : 'Saved accounts'}</h2><p className="mt-1 text-xs text-slate-500">{assetMode ? 'Database, server, cloud, web and API resources linked to saved accounts.' : 'Connect directly using accounts already in your vault.'}</p></div><Status tone="green">{assetMode ? 'Live inventory' : 'Administrator · No approval required'}</Status></div>
    <div className="connection-toolbar"><div className="flex flex-wrap gap-1">{['All', 'RDP', 'SSH', 'SQL', 'Web', 'API', 'Cloud'].map(value => <button className={protocol === value ? 'selected' : ''} key={value} onClick={() => { setProtocol(value); setPage(1); }}>{value}<span className="ml-1.5 text-[10px] opacity-60">{value === 'All' ? total : data.counts[value] || 0}</span></button>)}</div><form className="flex min-w-48 flex-1 gap-2" onSubmit={event => { event.preventDefault(); setSearch(query); setPage(1); }}><label className="relative flex-1"><Search size={15} className="absolute left-3 top-3 text-slate-400"/><input className="auth-input !pl-9" aria-label="Search saved connection accounts" placeholder={assetMode ? 'Search resource, provider or host' : 'Search account, host or username'} maxLength={120} value={query} onChange={e => setQuery(e.target.value)}/></label><button className={secondary}>Search</button></form></div>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
    {busy && <p role="status" className="flex items-center gap-2 text-xs text-[#155968]"><LoaderCircle size={15} className="animate-spin"/> Connecting with saved credentials…</p>}
    <div className="connection-account-grid">{data.accounts.map(account => { const Icon = icons[account.type] || Boxes; const aws = account.type === 'cloud' && account.platform.toLowerCase() === 'aws'; const hasConsole = account.type === 'database' && databaseConsoles.includes(account.platform.toLowerCase()); return <article key={account.type+account.id} className="connection-card connection-account-card" data-provider={account.platform.toLowerCase().replaceAll(' ', '_')}><div className="flex items-center justify-between gap-3"><span className="connection-protocol"><Icon size={19}/>{account.platform.replaceAll('_', ' ')}</span><Status tone={account.status === 'active' ? 'green' : 'neutral'}>{account.status}</Status></div><h3 className="connection-account-title">{account.title}</h3><p className="break-all font-mono text-[11px] text-slate-500">{account.host}{account.port ? ':'+account.port : ''}</p><div className="connection-account-identity"><p className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">Account</p><p className="mt-1 truncate text-xs font-medium text-slate-700">{account.username || account.title}<span className="ml-1 font-normal capitalize text-slate-400">({account.platform.replaceAll('_', ' ')})</span></p></div><div className="connection-account-actions">{assetMode ? <><button className={primary} onClick={() => setDetails(account)}><Database size={14}/> Details</button><button className={secondary} onClick={() => navigateBrowser(aws ? awsConnectionPath(account.id) : connectionPaths.connections)}>{aws ? 'Connect to AWS' : 'Access options'} <ArrowUpRight size={13}/></button></> : aws ? <button className={primary} disabled={busy || account.status !== 'active'} onClick={() => navigateBrowser(awsConnectionPath(account.id))}><Cloud size={14}/> Connect to AWS</button> : <><button className={primary} disabled={busy || account.status !== 'active'} onClick={() => connect(account, 'web')}><Globe size={14}/>{account.type === 'web' ? 'Open Web' : 'Web'}</button><button className={secondary} disabled={busy || account.status !== 'active' || account.type === 'web'} title={account.type === 'web' ? 'Web accounts do not provide a terminal' : hasConsole ? 'Database terminal inside the browser' : 'Connection options'} onClick={() => connect(account, 'terminal')}><Terminal size={14}/> Terminal</button></>}</div>{!assetMode && hasConsole && <p className="mt-2 text-[10px] text-slate-400">Web editor or browser terminal · Password hidden</p>}</article>; })}</div>
    {!data.accounts.length && <div className="connection-empty"><Database size={30}/><h3>{loading ? 'Loading saved accounts…' : 'No matching accounts'}</h3><p>Add an account in Accounts or adjust these filters.</p><button className={secondary+' mt-4'} onClick={() => navigateBrowser('/accounts')}>Open Accounts <ArrowUpRight size={13}/></button></div>}
    <div className="flex items-center justify-between text-xs text-slate-500"><span>{data.total} matching {assetMode ? 'resources' : 'accounts'} · Page {page}</span><div className="flex gap-2"><button className={secondary} disabled={loading || page === 1} onClick={() => setPage(value => value - 1)}>Previous</button><button className={secondary} disabled={loading || page * 25 >= data.total} onClick={() => setPage(value => value + 1)}>Next</button></div></div>
    {target && <Modal title="Choose a database" subtitle={target.account.title} onClose={() => { if (!busy) setTarget(null); }}>
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); connect(target.account, target.mode, database.trim()); }}>
        <label className="block text-sm">Database name<input className="auth-input mt-2" required autoFocus maxLength={128} value={database} onChange={event => setDatabase(event.target.value)} disabled={busy}/></label>
        {error && <p role="alert" className="text-sm">{error}</p>}
        <button className={primary} disabled={busy || !database.trim()}>Connect</button>
      </form>
    </Modal>}
    {details && <Modal title={assetMode ? 'Asset details' : 'Connection support'} subtitle={details.title} onClose={() => setDetails(null)}><>{assetMode ? <dl className="grid grid-cols-2 gap-4 text-xs">{Object.entries({ Resource: details.title, Type: details.type, Platform: details.platform, Endpoint: details.host || 'Not provided', Port: details.port || 'Not applicable', Account: details.username || 'Not provided', Status: details.status }).map(([label,value]) => <div key={label}><dt className="text-slate-400">{label}</dt><dd className="mt-1 break-words text-slate-800">{value}</dd></div>)}</dl> : <p className="text-sm leading-6 text-slate-600">{details.type === 'server' ? 'This Windows account uses the RDP Web desktop. For a terminal, onboard an SSH account for this host.' : details.type === 'database' ? 'This database provider does not have an interactive console.' : 'API and cloud credentials are visible here as saved accounts. They do not expose an interactive Web or terminal session in this release.'}</p>}</></Modal>}
  </section>;
}
