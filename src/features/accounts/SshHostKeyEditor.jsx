import { useState } from "react";
import { adminAuthApi } from "../auth/adminAuthApi";
import { primary } from "../user-management/UserUi";

export default function SshHostKeyEditor({ account, token, onUpdated }) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function save(event) {
    event.preventDefault();
    const publicKey = key.trim();
    if (!publicKey || busy) return;
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const result = await adminAuthApi.updateServerHostKey(token, account.id, publicKey);
      setKey("");
      setMessage(result.message);
      await onUpdated();
    } catch (error) {
      setFailed(true);
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={save} className="mt-3 space-y-3">
    <p className="text-sm text-slate-600">Paste the public host key from a trusted server console. PAM verifies it against the saved destination before updating Vault.</p>
    {account.hostKeyFingerprint && <p className="break-all text-xs">Current fingerprint <code>{account.hostKeyFingerprint}</code></p>}
    <label className="block text-sm font-semibold">OpenSSH public host key
      <textarea className="auth-input mt-1 !h-auto font-mono text-xs" rows={3} maxLength={8192}
        spellCheck={false} value={key} onChange={event => setKey(event.target.value)}
        required disabled={busy} placeholder="ssh-ed25519 AAAA…" />
    </label>
    <button className={primary} disabled={busy || !key.trim()}>{busy ? "Verifying…" : "Verify and save host key"}</button>
    {message && <p role={failed ? "alert" : "status"} className={failed ? "text-sm text-rose-800" : "text-sm text-slate-700"}>{message}</p>}
  </form>;
}
