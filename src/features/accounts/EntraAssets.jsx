import { useEffect, useState } from 'react';
import { directoryApi } from '../identity-providers/directoryApi';
import DirectoryConnectionForm from '../user-management/DirectoryConnectionForm';
import { primary, secondary } from '../user-management/UserUi';

const types = { servers: 'Devices', cloud: 'App registrations', services: 'Enterprise applications' };
export default function EntraAssets({ token }) {
  const [connections, setConnections] = useState([]);
  const [id, setId] = useState('');
  const [kind, setKind] = useState('servers');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState([]);
  const permission = kind === 'servers' ? 'Device.Read.All' : 'Application.Read.All';
  const path = '/' + id + '/assets';

  useEffect(() => {
    let active = true;
    directoryApi(token).then(result => {
      if (!active) return;
      const items = result.connections.filter(c => c.provider === 'entra');
      setConnections(items);
      setId(items[0]?.id || '');
    }).catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [token]);

  function reset() {
    setData(null); setQuery(''); setPage(0); setSelected([]); setError(''); setNotice('');
  }

  async function run(work) {
    setBusy(true); setError(''); setNotice('');
    try { await work(); }
    catch (err) {
      setError(err.message === 'ENTRA_PERMISSION_OR_CONNECTION_FAILED'
        ? 'Check the tenant, client ID, secret and administrator consent for ' + permission + '.'
        : err.message === 'ENTRA_THROTTLED' ? 'Microsoft Graph is busy. Try again later.' : err.message);
    } finally { setBusy(false); }
  }

  function save(connection) {
    return run(async () => {
      const { connection: saved } = await directoryApi(token, '/entra-assets', 'POST', { kind, connection });
      setConnections(items => [...items, saved]); setId(saved.id); setEditing(false);
      setNotice('Connection saved. Read access verified for ' + types[kind].toLowerCase() + '.');
    });
  }

  function load(preview) {
    reset();
    return run(async () => setData(preview
      ? await directoryApi(token, path + '/preview', 'POST', { kind })
      : await directoryApi(token, path + '?kind=' + kind)));
  }

  function commit() {
    return run(async () => {
      const result = await directoryApi(token, path + '/import', 'POST', { kind, ids: selected, revision: data.revision });
      reset();
      setNotice(result.imported + ' imported, ' + result.skipped + ' already saved or missing. Open Saved assets to review.');
    });
  }

  const filtered = (data?.rows || []).filter(row =>
    [row.displayName, row.id, row.deviceId, row.appId, row.operatingSystem].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const visible = filtered.slice(page * 10, page * 10 + 10);
  const available = visible.filter(row => !row.reviewStatus).map(row => row.id);
  const all = available.length > 0 && available.every(key => selected.includes(key));
  const preview = Boolean(data?.revision);

  return <section className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 text-sm">
    <fieldset disabled={busy} className="flex min-w-0 flex-wrap items-end gap-3">
      <label className="min-w-44 flex-1 font-medium">Asset type
        <select className="auth-input mt-2" value={kind} onChange={e => { reset(); setKind(e.target.value); }}>
          {Object.entries(types).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select>
      </label>
      <label className="min-w-44 flex-1 font-medium">Entra connection
        <select className="auth-input mt-2" value={id} disabled={editing} onChange={e => { reset(); setId(e.target.value); }}>
          {!connections.length && <option value="">No saved connections</option>}
          {connections.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
      <button className={secondary} disabled={editing} onClick={() => { reset(); setEditing(true); }}>+ New connection</button>
    </fieldset>
    <p className="text-xs text-slate-600">Microsoft Graph application permission <strong>{permission}</strong> requires admin consent.</p>
    {editing && <DirectoryConnectionForm provider="entra" assetMode busy={busy} onSave={save} onCancel={() => { setEditing(false); reset(); }}/>}
    {!editing && <div className="flex flex-wrap gap-2">
      <button className={primary} disabled={busy || !id} onClick={() => load(true)}>Preview assets</button>
      <button className={secondary} disabled={busy || !id} onClick={() => load(false)}>Saved assets</button>
    </div>}
    {busy && <p role="status">Loading…</p>}
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-teal-50 p-3 text-teal-900">{notice}</p>}
    {data && <>
      <div className="flex flex-wrap items-center gap-3">
        <strong>{preview ? 'Preview' : 'Saved assets'} ({filtered.length})</strong>
        <input aria-label="Filter assets" className="auth-input min-w-44 flex-1" placeholder="Filter by name, ID or OS" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }}/>
        {preview && <button className={primary} disabled={busy || !selected.length} onClick={commit}>Import selected ({selected.length}/100)</button>}
      </div>
      {!visible.length ? <p>No matching {types[kind].toLowerCase()}.</p> : <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-left text-xs [&_td]:p-3 [&_th]:p-3">
          <thead className="bg-slate-50"><tr>
            {preview && <th><input type="checkbox" aria-label="Select available assets on this page" checked={all}
              disabled={busy || !available.length || (!all && new Set([...selected, ...available]).size > 100)}
              onChange={() => setSelected(all ? selected.filter(key => !available.includes(key)) : [...new Set([...selected, ...available])])}/></th>}
            <th>Name</th><th>Review</th>{kind !== 'cloud' && <th>State</th>}{kind === 'servers' && <th>Operating system</th>}
            <th>{kind === 'servers' ? 'Device ID' : 'Application ID'}</th><th>Object ID</th>
          </tr></thead>
          <tbody>{visible.map(row => <tr key={row.id} className="border-t border-slate-100">
            {preview && <td><input type="checkbox" aria-label={'Select ' + (row.displayName || row.id)} checked={selected.includes(row.id)}
              disabled={busy || Boolean(row.reviewStatus) || (selected.length >= 100 && !selected.includes(row.id))}
              onChange={e => setSelected(e.target.checked ? [...selected, row.id] : selected.filter(key => key !== row.id))}/></td>}
            <td className="font-semibold">{row.displayName || 'Unnamed'}</td><td>{row.reviewStatus || 'New'}</td>
            {kind !== 'cloud' && <td>{row.enabled ? 'Enabled' : 'Disabled'}</td>}
            {kind === 'servers' && <td>{row.operatingSystem || '—'} {row.operatingSystemVersion}</td>}
            <td>{row.deviceId || row.appId || '—'}</td><td>{row.id}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      {filtered.length > 10 && <div className="flex items-center justify-end gap-3">
        <button className={secondary} disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
        {page + 1} / {Math.ceil(filtered.length / 10)}
        <button className={secondary} disabled={(page + 1) * 10 >= filtered.length} onClick={() => setPage(page + 1)}>Next</button>
      </div>}
    </>}
  </section>;
}
