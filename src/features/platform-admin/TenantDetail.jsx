import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { adminAuthApi } from "../auth/adminAuthApi";
import { pagePath } from "../../app/routing/routes.mjs";
import { navigateBrowser } from "../../app/routing/useBrowserRoute";

const sections = ["Overview", "Admins", "Users", "Assets and accounts", "License", "Usage", "Settings", "Audit"];
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
const count = new Intl.NumberFormat();
const display = value => value == null ? "—" : String(value).replaceAll("_", " ");

const fieldGroups = {
  tenant: [["name", "Company name", true], ["legalName", "Legal name"], ["domain", "Company domain"], ["industry", "Industry", true], ["employeeRange", "Organization size", true], ["website", "Website"], ["phone", "Company phone"], ["addressLine1", "Address"], ["city", "City"], ["region", "Region"], ["postalCode", "Postal code"], ["country", "Country", true], ["timeZone", "Time zone"], ["identityProvider", "Identity provider"], ["deploymentModel", "Deployment model"]],
  plan: [["subscriptionPlan", "Subscription plan"], ["licenseSeats", "Licensed user seats", true]],
  admin: [["displayName", "Administrator name", true], ["jobTitle", "Job title"], ["phone", "Phone"]],
};
const options = { subscriptionPlan: ["trial", "starter", "professional", "enterprise"], deploymentModel: ["cloud", "self_hosted", "hybrid"] };
const actions = { pause: "Pause tenant", resume: "Resume tenant", archive: "Delete tenant", restore: "Restore tenant" };
const auditLabels = { "organization.onboarded": "Tenant onboarded", "organization.updated": "Tenant details updated", "organization.admin_updated": "Administrator details updated", "organization.paused": "Tenant paused", "organization.resumed": "Tenant resumed", "organization.archived": "Tenant archived", "organization.restored": "Tenant restored" };
const actionButton = "rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";

function Summary({ fields }) {
  return <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {fields.map(([label, value]) => <div className="rounded-lg border border-slate-200 px-4 py-3" key={label}>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-900">{display(value)}</dd>
    </div>)}
  </dl>;
}

export default function TenantDetail({ id, token }) {
  const [tenant, setTenant] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("Overview");
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [changeError, setChangeError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const request = new AbortController();
    adminAuthApi.getPlatformTenant(token, id, request.signal)
      .then(result => { if (!request.signal.aborted) setTenant(result.tenant); })
      .catch(cause => { if (!request.signal.aborted) setError(cause.message || "Could not load tenant."); });
    return () => request.abort();
  }, [id, token]);

  async function applyChange(change) {
    setBusy(true);
    setChangeError("");
    setNotice("");
    try {
      await adminAuthApi.updatePlatformTenant(token, id, change);
      setEditor(null);
      setNotice("Tenant changes saved.");
      try {
        const result = await adminAuthApi.getPlatformTenant(token, id);
        setTenant(result.tenant);
      } catch {
        setChangeError("Changes were saved, but the displayed details could not refresh. Reload this page.");
      }
    } catch (cause) {
      setChangeError(cause.message || "Could not save tenant changes.");
    } finally {
      setBusy(false);
    }
  }

  function saveEditor(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const changed = Object.fromEntries(Object.entries(fields).filter(([field, value]) => value !== String(editor.row[field] ?? "")));
    if (!Object.keys(changed).length) { setEditor(null); return; }
    const change = editor.type === "admin"
      ? { action: "edit_admin", adminId: editor.row.id, ...fields }
      : { action: "edit", fields: changed };
    void applyChange(change);
  }

  function changeStatus(action) {
    if (action === "archive" && !window.confirm("Remove this tenant from active service? Its records will be archived and can be restored later.")) return;
    if (action === "pause" && !window.confirm("Pause this tenant and revoke current PAM sign-ins?")) return;
    void applyChange({ action });
  }

  function content() {
    const { usage } = tenant;
    switch (tab) {
      case "Admins":
        return tenant.admins.length ? <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[460px] text-left text-sm">
            <thead className="bg-slate-50"><tr>{["Name", "Status", "MFA", "Actions"].map(label => <th key={label} scope="col" className="px-3 py-2">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{tenant.admins.map(admin => <tr key={admin.id}>
              <th scope="row" className="px-3 py-2 font-medium">{admin.displayName}<span className="block text-xs font-normal text-slate-500">{admin.email}</span></th>
              <td className="px-3 py-2 capitalize">{display(admin.status)}</td><td className="px-3 py-2">{admin.mfaEnabled ? "Enabled" : "Pending"}</td><td className="px-3 py-2"><button type="button" disabled={busy || tenant.status === "archived"} className={actionButton} onClick={() => setEditor({ type: "admin", row: admin })}>Edit</button></td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="text-sm text-slate-500">No tenant administrators.</p>;
      case "Users":
        return <Summary fields={[["PAM users", count.format(tenant._count.users)], ["Active PAM users", count.format(usage.activeUsers)]]} />;
      case "Assets and accounts":
        return <Summary fields={[["Assets", count.format(usage.assets)], ["Managed accounts", count.format(usage.accounts)]]} />;
      case "License":
        return <Summary fields={[["Subscription plan", tenant.subscriptionPlan], ["Licensed user seats", count.format(tenant.licenseSeats)]]} />;
      case "Usage":
        return <Summary fields={[["Active users / licensed seats", `${count.format(usage.activeUsers)} / ${count.format(tenant.licenseSeats)}`], ["Assets", count.format(usage.assets)], ["Managed accounts", count.format(usage.accounts)]]} />;
      case "Settings":
        return <Summary fields={[["Deployment model", tenant.deploymentModel], ["Identity provider", tenant.identityProvider], ["Region", tenant.region], ["Country", tenant.country]]} />;
      case "Audit":
        return tenant.audit.length ? <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {tenant.audit.map((event, index) => <li key={`${event.occurredAt}-${index}`} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm"><span>{auditLabels[event.eventType] || event.eventType}</span><time dateTime={event.occurredAt}>{date.format(new Date(event.occurredAt))}</time></li>)}
        </ul> : <p className="text-sm text-slate-500">No tenant audit events recorded.</p>;
      default:
        return <Summary fields={[["Status", tenant.status], ["Industry", tenant.industry], ["Country", tenant.country], ["Region", tenant.region], ["Created", date.format(new Date(tenant.createdAt))]]} />;
    }
  }

  return <section className="space-y-4" aria-busy={!tenant && !error}>
    <button type="button" onClick={() => navigateBrowser(pagePath("Customer organizations"))} className="inline-flex items-center gap-1 text-sm font-semibold text-[#155968]"><ArrowLeft size={16} /> Tenants</button>
    {error ? <p role="alert" className="text-sm text-rose-800">{error}</p> : !tenant ? <p role="status" className="text-sm">Loading tenant…</p> : <>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-slate-900">{tenant.name}</h1><p className="text-sm capitalize text-slate-500">{[tenant.domain, tenant.status].filter(Boolean).join(" ? ")}</p></div>
        <div className="flex flex-wrap gap-2">
          {tenant.status !== "archived" && <>
            <button type="button" className={actionButton} disabled={busy} onClick={() => setEditor({ type: "tenant", row: tenant })}>Edit tenant</button>
            <button type="button" className={actionButton} disabled={busy} onClick={() => setEditor({ type: "plan", row: tenant })}>Edit plan</button>
          </>}
          {({ active: ["pause", "archive"], suspended: ["resume", "archive"], archived: ["restore"] }[tenant.status] || []).map(action => <button type="button" className={actionButton + (action === "archive" ? " text-rose-700" : "")} key={action} disabled={busy} onClick={() => changeStatus(action)}>{actions[action]}</button>)}
        </div>
      </header>
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {changeError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{changeError}</p>}
      {editor && <form key={editor.type + (editor.row.id ?? "")} onSubmit={saveEditor} className="platform-panel-enter space-y-3 rounded-lg border border-slate-200 p-4">
        <h2 className="text-base font-semibold">{({ tenant: "Edit tenant", plan: "Edit subscription plan", admin: "Edit tenant administrator" })[editor.type]}</h2>
        {editor.type === "admin" && <p className="text-sm text-slate-500">{editor.row.email}</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {fieldGroups[editor.type].map(([field, label, required]) => <label key={field} className="text-sm font-medium">{label}
            {options[field] ? <select className="auth-input mt-1" name={field} defaultValue={editor.row[field]}>{options[field].map(value => <option key={value} value={value}>{display(value)}</option>)}</select>
              : <input className="auth-input mt-1" name={field} required={required} type={field === "licenseSeats" ? "number" : field === "website" ? "url" : "text"} min={field === "licenseSeats" ? 1 : undefined} max={field === "licenseSeats" ? 100000 : undefined} defaultValue={editor.row[field] ?? ""} />}
          </label>)}
        </div>
        <div className="flex gap-2"><button disabled={busy} className="rounded-md bg-[#155968] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving?" : "Save changes"}</button><button type="button" disabled={busy} className={actionButton} onClick={() => setEditor(null)}>Cancel</button></div>
      </form>}
      <nav aria-label="Tenant details" className="flex flex-wrap gap-1 border-b border-slate-200 pb-2">
        {sections.map(page => <button type="button" aria-current={page === tab ? "page" : undefined} onClick={() => setTab(page)} key={page}
          className={`rounded-md px-2.5 py-2 text-sm transition-colors ${page === tab ? "bg-teal-50 font-semibold text-[#155968]" : "text-slate-600 hover:bg-slate-50"}`}>{page}</button>)}
      </nav>
      <div className="platform-panel-enter" key={tab}>{content()}</div>
    </>}
  </section>;
}
