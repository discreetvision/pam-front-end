import TrustedCaField from "./components/TrustedCaField";
import MssqlTlsFields from "./components/MssqlTlsFields";
﻿import { useState } from "react";
import { adminAuthApi } from "../auth/adminAuthApi";

export function readPostgresTls(values) {
  const fields = Object.fromEntries(["ca", "cert", "key", "passphrase"].map(name => [
    name, name === "passphrase" ? values.get(name) : values.get(name)?.trim(),
  ]).filter(([, value]) => value));
  return Object.keys(fields).length ? fields : undefined;
}

export function PostgresTlsFields({ defaultOpen = false, allowPlaintext = false }) {
  const [plaintext, setPlaintext] = useState(false);
  return <details open={defaultOpen || undefined} className="rounded-lg border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
    <summary className="cursor-pointer text-sm font-semibold">Security and certificates</summary>
    <p className="my-3 text-sm text-slate-600">Upload the PostgreSQL CA to verify the server. PAM uses only the CA you supply.</p>
    {allowPlaintext && <label className="my-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={plaintext} onChange={event => setPlaintext(event.target.checked)} /> Use unencrypted PostgreSQL for local development</label>}
    {plaintext ? <label className="block text-sm text-amber-900">Credentials and queries travel without encryption. Local hosts only.
      <input name="postgresPlaintextReason" required minLength={10} maxLength={500} className="auth-input mt-2" placeholder="Reason for using plaintext" />
    </label> : <div className="grid gap-3 sm:grid-cols-2">
      <TrustedCaField name="ca" />
      <label className="text-sm font-medium">Client certificate chain (PEM)
        <textarea name="cert" rows={3} maxLength={16384} spellCheck={false} className="auth-input mt-2" />
      </label>
      <label className="text-sm font-medium">Client private key (PEM)
        <textarea name="key" rows={3} maxLength={8192} spellCheck={false} autoComplete="off" className="auth-input mt-2" />
      </label>
      <label className="text-sm font-medium">Private key passphrase
        <input name="passphrase" type="password" autoComplete="new-password" maxLength={1024} className="auth-input mt-2" />
      </label>
    </div>}
  </details>;
}

export default function PostgresTlsEditor({ account, token, onUpdated }) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const uploaded = account.postgresTlsSummary;
  const daysRemaining = uploaded && Math.ceil((Date.parse(uploaded.expiresAt) - Date.now()) / 86400000);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const action = event.nativeEvent.submitter?.value || "test";
    setFeedback(null);
    const settings = action === "remove" ? undefined : readPostgresTls(new FormData(form));
    if (action === "replace" && !settings?.ca) {
      setFeedback({ error: true, message: "Enter a trusted CA bundle to save." });
      return;
    }
    setBusy(true);
    try {
      const result = await adminAuthApi.updatePostgresTls(token, account.id, { action, settings });
      if (action !== "test") {
        form.reset();
        await onUpdated();
      }
      setFeedback({ message: result.message || "Connection verified." });
    } catch (error) {
      setFeedback({ error: true, message: error.message });
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="mt-3 w-full min-w-0 space-y-3">
    <fieldset disabled={busy} className="space-y-3">
      {account.postgresPlaintext && <p className="text-xs font-semibold text-amber-800">Unencrypted local connection</p>}
      {uploaded && <div className="space-y-1 text-xs">
        <span className={daysRemaining <= 30 ? "font-semibold text-amber-800" : "font-semibold text-teal-800"}>
          {daysRemaining < 0 ? "CA expired" : daysRemaining <= 30 ? "CA expires soon" : "Custom CA uploaded"}
        </span>
        <p className="break-all">SHA-256 {uploaded.fingerprint}</p>
        <p>Expires {new Date(uploaded.expiresAt).toISOString().slice(0, 10)} UTC{uploaded.mutualTls && " · Client key uploaded"}</p>
      </div>}
      <PostgresTlsFields />
      <div className="flex flex-wrap gap-2">
        <button type="submit" value="test" className="rounded-md border border-slate-300 px-3 py-2 font-medium">Test connection</button>
        <button type="submit" value="replace" className="rounded-md bg-teal-800 px-3 py-2 font-medium text-white">{uploaded ? "Replace certificates" : "Save certificates"}</button>
        {uploaded && <button type="submit" value="remove" className="rounded-md border border-slate-300 px-3 py-2 font-medium text-rose-800">Remove certificates</button>}
      </div>
      {busy && <p role="status">Checking connection…</p>}
      {feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "text-rose-800" : "text-teal-800"}>{feedback.message}</p>}
    </fieldset>
  </form>;
}

export function DatabaseCaEditor({ account, token, onUpdated }) {
  const isMssql = account.platform === "mssql";
  const [savedMode, setSavedMode] = useState(account.tlsVerificationMode || "public_trust");
  const [formVersion, setFormVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const trustedCa = fields.get("trustedCa")?.trim() || undefined;
    const tlsVerificationMode = isMssql ? fields.get("tlsVerificationMode") : undefined;
    if ((!isMssql || tlsVerificationMode === "custom_ca") && !trustedCa) {
      setFeedback({ error: true, message: "Enter or upload a trusted CA certificate." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const response = await adminAuthApi.updateDatabaseCa(token, account.id, { trustedCa, tlsVerificationMode });
      if (isMssql) {
        setSavedMode(tlsVerificationMode);
        setFormVersion(version => version + 1);
        await onUpdated?.();
      } else {
        form.reset();
      }
      setFeedback({ message: response.message });
    } catch (error) {
      setFeedback({ error: true, message: error.message });
    } finally {
      setBusy(false);
    }
  }

  return <details className="mt-2 min-w-48 text-left normal-case">
    <summary className="cursor-pointer text-sm font-medium text-teal-800">{isMssql ? "TLS verification" : "Manage certificate"}</summary>
    <form onSubmit={submit} className="mt-2">
      <fieldset disabled={busy} className="space-y-2">
        {isMssql ? <MssqlTlsFields key={formVersion} initialMode={savedMode} /> : <TrustedCaField />}
        <button className="rounded-md bg-teal-800 px-3 py-2 text-xs font-medium text-white">{busy ? "Checking connection…" : isMssql ? "Verify and save TLS settings" : "Verify and save CA"}</button>
        {feedback && <p role={feedback.error ? "alert" : "status"} className="text-xs">{feedback.message}</p>}
      </fieldset>
    </form>
  </details>;
}
