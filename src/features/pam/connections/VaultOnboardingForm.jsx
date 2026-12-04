import TrustedCaField from "../TrustedCaField";
import { useState } from 'react';
import { Database, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Field, primary, secondary } from '../users/UserUi';

const statusDetails = {
  ready: { label: 'Ready', tone: 'bg-emerald-100 text-emerald-900', hint: 'Verified credentials are encrypted in the vault.' },
  sealed: { label: 'Sealed', tone: 'bg-amber-100 text-amber-900', hint: 'Unseal the vault to onboard a MySQL account.' },
  unavailable: { label: 'Unavailable', tone: 'bg-red-100 text-red-900', hint: 'The API could not reach the vault.' },
};

export function VaultOnboardingStatus({ state, busy, onOpen }) {
  const { label, tone, hint } = statusDetails[state.status] ?? statusDetails.unavailable;
  return <section aria-label="MySQL vault" className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#c4dce0] bg-[#edf6f6] px-5 py-4">
    <div className="flex items-start gap-3">
      <span className="rounded-xl bg-[#155968] p-2.5 text-white"><Database aria-hidden="true" size={19} /></span>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-[#163b44]">MySQL vault</h2>
          <span role="status" className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{label}</span>
        </div>
        <p className="mt-1 text-xs text-[#426570]">{state.enabled ? hint : 'Asset onboarding is disabled.'}</p>
      </div>
    </div>
    <button type="button" className={primary} disabled={busy || !state.enabled || state.status !== 'ready'} onClick={onOpen}>
      <ShieldCheck aria-hidden="true" size={15} /> Onboard MySQL
    </button>
  </section>;
}

export default function VaultOnboardingForm({ busy, error, onCancel, onSave }) {
  const [onboardingId] = useState(() => crypto.randomUUID());

  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    onSave({ ...values, trustedCa: values.trustedCa?.trim() || undefined, onboardingId, port: Number(values.port) });
  }

  return <form onSubmit={submit}>
    <fieldset disabled={busy} className="grid gap-3 rounded-xl border border-slate-200 px-4 pb-4 pt-2 sm:grid-cols-2">
      <legend className="px-1 text-sm font-semibold text-slate-800">Destination</legend>
      <Field label="Asset name"><input name="name" className="auth-input mt-2" minLength={2} maxLength={120} required /></Field>
      <Field label="Environment"><select name="environment" className="auth-input mt-2">
        <option value="production">Production</option><option value="staging">Staging</option>
        <option value="development">Development</option><option value="test">Test</option>
      </select></Field>
      <Field label="MySQL host"><input name="host" className="auth-input mt-2" maxLength={253} required /></Field>
      <Field label="Port"><input name="port" className="auth-input mt-2" type="number" min={1} max={65535} defaultValue={3306} required /></Field>
      <Field label="Database (optional)"><input name="database" className="auth-input mt-2" maxLength={128} /></Field>
    </fieldset>
    <fieldset disabled={busy} className="mt-4 grid gap-3 rounded-xl border border-slate-200 px-4 pb-4 pt-2 sm:grid-cols-2">
      <legend className="px-1 text-sm font-semibold text-slate-800"><span className="inline-flex items-center gap-1.5"><LockKeyhole aria-hidden="true" size={14} /> Credential</span></legend>
      <Field label="Username"><input name="username" className="auth-input mt-2" maxLength={254} autoComplete="off" required /></Field>
      <Field label="Password"><input name="password" className="auth-input mt-2" type="password" maxLength={4096} autoComplete="new-password" required /></Field>
    </fieldset>
    <div className="mt-4"><TrustedCaField /></div>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    <div className="mt-4 flex justify-end gap-2">
      <button type="button" className={secondary} disabled={busy} onClick={onCancel}>Cancel</button>
      <button type="submit" className={primary} disabled={busy}>{busy ? 'Verifying…' : 'Verify and vault'}</button>
    </div>
  </form>;
}
