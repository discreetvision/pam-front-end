import { useState } from "react";
import { adminAuthApi } from "../auth/adminAuthApi";
import { Modal } from "../user-management/UserImportDialogs";
import { Field, primary, secondary } from "../user-management/UserUi";

export default function AccountMetadataDialog({ account, token, onClose, onSaved, securityLabel = "Database TLS settings", children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const tags = form.get("tags").split(",").map(tag => tag.trim()).filter(Boolean);
    if (tags.length > 30 || tags.some(tag => tag.length > 50)) {
      setError("Use up to 30 tags of 50 characters each.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await adminAuthApi.updateAccountMetadata(token, account.kind, account.accountId, {
        title: form.get("title"), environment: form.get("environment"), tags, notes: form.get("notes"),
      });
      onSaved();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  return <Modal title="Edit account" subtitle={account.title} onClose={() => { if (!busy) onClose(); }}>
    <form onSubmit={save}>
      <fieldset disabled={busy} className="space-y-4">
        <Field label="Account title" name="title" defaultValue={account.title} required maxLength={180} />
        <Field label="Environment" name="environment" defaultValue={account.environment || ""} maxLength={40} />
        <Field label="Tags (comma separated)" name="tags" defaultValue={account.tags.join(", ")} />
        <Field label="Notes"><textarea name="notes" defaultValue={account.notes || ""} rows={3} maxLength={10000} className="auth-input mt-2" /></Field>
        {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={secondary} onClick={onClose}>Cancel</button>
          <button type="submit" className={primary}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      </fieldset>
    </form>
    {children && <details className="mt-5 rounded-xl border border-slate-200 px-4 py-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#155968]">{securityLabel}</summary>
      {children}
    </details>}
  </Modal>;
}
