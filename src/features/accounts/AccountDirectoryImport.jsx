import { useState } from 'react';
import { ArrowUpRight, Building2, Check, Cloud, Users } from 'lucide-react';
import DirectoryUserOnboarding from '../user-management/DirectoryUserOnboarding';
import UserImportPreview from '../user-management/UserImportPreview';
import { Modal } from '../user-management/UserImportDialogs';
import { primary, secondary } from '../user-management/UserUi';
import { userApi } from '../user-management/userApi';
import { navigateBrowser } from '../../app/routing/useBrowserRoute';
import '../user-management/users.css';
import './directory-import.css';

import EntraAssets from './EntraAssets';

const providers = [
  { id: 'ad', name: 'Local Active Directory', detail: 'LDAPS or STARTTLS', icon: Building2 },
  { id: 'entra', name: 'Microsoft Entra ID', detail: 'Microsoft Graph', icon: Cloud },
  { id: 'google_workspace', name: 'Google Workspace', detail: 'Google Admin SDK', icon: Users },
];

export default function AccountDirectoryImport({ accessToken, adminProfile }) {
  const [provider, setProvider] = useState('entra');
  const [assets, setAssets] = useState(false);
  const [preview, setPreview] = useState(null);
  const [selection, setSelection] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  if (adminProfile?.role !== 'admin' || !adminProfile.organization?.id) {
    return <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">An organization administrator session is required.</p>;
  }

  async function commit() {
    setBusy(true);
    setError('');
    try {
      const { result: outcome } = await userApi(accessToken, `/imports/${selection.batchId}/commit`, 'POST', { rowIds: selection.rowIds });
      setResult(outcome);
      setPreview(null);
      setSelection(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="directory-import mt-4 min-w-0 space-y-3">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Directory import</h2>
        <p className="mt-1 text-sm text-slate-600">{provider === 'entra' && assets ? 'Save asset details for review. Importing does not grant access or create a remote session.' : 'Import profiles into Users & groups without enabling directory sign-in.'}</p>
      </div>
      <a href="/identity-providers" onClick={event => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); navigateBrowser('/identity-providers'); } }} className={secondary}>Manage identity providers <ArrowUpRight size={14}/></a>
    </header>
    <div className="grid gap-3 md:grid-cols-3" role="group" aria-label="Directory provider">
      {providers.map(({ id, name, detail, icon: Icon }) => <button
        key={id} type="button" aria-pressed={provider === id} disabled={busy}
        onClick={() => { if (provider !== id) { setProvider(id); setResult(null); setPreview(null); setAssets(false); } }}
        className={`directory-provider flex items-center gap-3 rounded-xl border p-3 text-left transition disabled:opacity-60 ${provider === id ? 'border-[#155968] bg-teal-50 ring-1 ring-[#155968]' : 'border-slate-200 bg-white hover:border-teal-400'}`}
      >
        <span className="rounded-lg bg-white p-2 text-[#155968]"><Icon size={19}/></span>
        <span className="min-w-0 flex-1"><strong className="block text-sm text-slate-900">{name}</strong><span className="mt-1 block text-xs text-slate-600">{detail}</span></span>
        {provider === id && <Check size={16} className="shrink-0 text-[#155968]"/>}
      </button>)}
    </div>
    {provider === 'entra' && <div className="directory-modes inline-flex gap-1" role="group" aria-label="Import type">
      {['Users', 'Assets'].map(label => <button key={label} disabled={busy} aria-pressed={assets === (label === 'Assets')} className={assets === (label === 'Assets') ? primary : secondary} onClick={() => { if (assets === (label === 'Assets')) return; setAssets(label === 'Assets'); setPreview(null); setResult(null); }}>{label}</button>)}
    </div>}
    {provider === 'entra' && assets ? <EntraAssets token={accessToken}/> : <DirectoryUserOnboarding compact key={provider} accessToken={accessToken} provider={provider} busy={busy} onPreview={next => { setPreview(next); if (next) setResult(null); }}/> }
    {preview && <UserImportPreview compact key={preview.id} preview={preview} busy={busy}
      onDismiss={() => setPreview(null)} onImport={(batchId, rowIds) => { setError(''); setSelection({ batchId, rowIds }); }}/>}
    {result && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-[#155968]" role="status">
      <p>{result.imported} imported · {result.duplicates} duplicates · {result.disabled} disabled or missing · {result.sourceChanged} changed since preview</p>
      <button type="button" className={secondary} onClick={() => navigateBrowser('/users')}>View users</button>
    </div>}
    {selection && <Modal title={`Import ${selection.rowIds.length} selected users?`} onClose={() => { if (!busy) setSelection(null); }}
      footer={<><button className={secondary} disabled={busy} onClick={() => setSelection(null)}>Cancel</button><button className={primary} disabled={busy} onClick={commit}>{busy ? 'Importing…' : 'Import users'}</button></>}>
      <p className="text-sm text-slate-600">PAM will recheck the selected users against the directory and skip existing records.</p>
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    </Modal>}
  </section>;
}
