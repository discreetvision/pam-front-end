import { useEffect, useState } from 'react';
import { KeyRound, LockKeyhole, RefreshCw } from 'lucide-react';
import { workspaceApi } from '../../shared/api/workspaceApi';
import { Modal } from '../user-management/UserImportDialogs';
import { primary, secondary } from '../user-management/UserUi';

const endpoint = '/api/v1/admin/vault/security';

export default function VaultSecurity({ token }) {
  const [status, setStatus] = useState(null);
  const [revision, setRevision] = useState(0);
  const [action, setAction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let current = true;
    setStatus(null);
    workspaceApi(endpoint, token).then(data => {
      if (current) setStatus(data);
    }).catch(cause => {
      if (current) setError(cause.message);
    });
    return () => { current = false; };
  }, [token, revision]);

  async function confirm() {
    const sealing = action === 'seal';
    setBusy(true);
    setError('');
    try {
      await workspaceApi(endpoint + (sealing ? '/seal' : '/keys/rotate'), token, 'POST',
        sealing ? { confirm: true } : { expectedVersion: status.keyVersion ?? 0 });
      setNotice(sealing ? 'Vault sealed.' : 'Tenant key rotated.');
    } catch (cause) {
      setError(cause.message);
    } finally {
      setAction('');
      setBusy(false);
      setRevision(value => value + 1);
    }
  }

  return <section className="space-y-5" aria-labelledby="vault-security-title">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 id="vault-security-title" className="flex items-center gap-2 text-xl font-semibold"><LockKeyhole size={20} /> Vault Security</h1>
      <button type="button" className={secondary} disabled={busy} onClick={() => { setError(''); setRevision(value => value + 1); }}>
        <RefreshCw size={15} /> Refresh
      </button>
    </header>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {!status && !error && <p role="status">Loading vault status…</p>}
    {status && <>
      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-4"><dt className="text-sm text-slate-600">Vault state</dt>
          <dd className={status.sealed ? 'font-semibold text-amber-800' : 'font-semibold text-emerald-800'}>{status.sealed ? 'Sealed' : 'Unsealed'}</dd></div>
        <div className="rounded-xl border border-slate-200 p-4"><dt className="text-sm text-slate-600">Tenant key version</dt>
          <dd className="font-semibold">{status.keyVersion ?? 'No key yet'}</dd></div>
        <div className="rounded-xl border border-slate-200 p-4"><dt className="text-sm text-slate-600">Last tenant key rotation</dt>
          <dd className="font-semibold">{status.rotatedAt ? new Date(status.rotatedAt).toLocaleString() : 'No recorded rotation'}</dd></div>
      </dl>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} disabled={busy || status.sealed} onClick={() => { setNotice(''); setAction('rotate'); }}><KeyRound size={15} /> Rotate tenant key</button>
        {status.canSeal && <button type="button" className={secondary} disabled={busy || status.sealed} onClick={() => { setNotice(''); setAction('seal'); }}>Panic seal</button>}
      </div>
    </>}
    {action && status && <Modal title={action === 'seal' ? 'Seal the vault?' : 'Rotate the tenant key?'} onClose={() => !busy && setAction('')}
      footer={<><button type="button" className={secondary} disabled={busy} onClick={() => setAction('')}>Cancel</button>
        <button type="button" className={primary} disabled={busy} onClick={confirm}>{busy ? 'Working…' : action === 'seal' ? 'Seal vault' : 'Rotate key'}</button></>}>
      <p className="text-sm text-slate-700">{action === 'seal'
        ? 'This seals the vault for every tenant. A key custodian must unseal it from the operator console.'
        : 'New writes will use the new wrapping key. Existing versions remain readable with their original keys.'}</p>
    </Modal>}
  </section>;
}
