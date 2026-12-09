import { useState } from "react";
import { Activity, Building2, ChevronRight, ClipboardList, Fingerprint, RefreshCw, Search, ShieldCheck, Users } from "lucide-react";
import { roleLabels } from "../../shared/config/roles";

const roles = { ...roleLabels, admin: "Tenant Admin" };
const methods = {
  email: "Email code",
  google_authenticator: "Google Authenticator",
  microsoft_authenticator: "Microsoft Authenticator",
};
const actionClass = "inline-flex items-center gap-2 rounded-lg border border-[var(--app-border)] px-3 py-2 text-sm font-semibold";

function mfaLabel(admin) {
  return admin.mfaEnabled ? methods[admin.mfaMethod] || "Enabled" : "Setup pending";
}

export default function AdminWorkspace({ profile, platform, showOnboarding, admins, busy, error, notice, onRefresh, navigate, children }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const rows = (admins ?? []).filter(admin => !platform || admin.role === "admin");
  const statuses = [...new Set(rows.map(admin => admin.status).filter(Boolean))].sort();
  const term = query.trim().toLowerCase();
  const visible = rows.filter(admin =>
    (!status || admin.status === status) &&
    [admin.displayName, admin.email, admin.organization?.name, roles[admin.role] || admin.role]
      .some(value => value?.toLowerCase().includes(term))
  );
  const actions = platform
    ? [
        [Building2, "Organizations", () => navigate("Customer organizations")],
        [ClipboardList, "Admin audit", () => navigate("Admin audit")],
      ]
    : [
        [Users, "Manage users", () => navigate("Users & groups")],
        [Activity, "Login monitoring", () => navigate("Users & groups", "Users", "Login monitoring")],
        [Building2, "Identity providers", () => navigate("Identity providers")],
      ];

  return <div className="space-y-6">
    <header className="dashboard-hero">
      <div>
        <h1>{platform ? "Tenant Admins" : "Administration"}</h1>
        <p className="mt-1 text-sm">{platform ? "Manage administrator onboarding and review account security." : profile?.organization?.name}</p>
      </div>
      <button type="button" className={actionClass} onClick={() => navigate("Security settings")}><Fingerprint size={16}/> My security</button>
    </header>

    <nav aria-label="Administration tools" className={`grid gap-3 ${platform ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
      {actions.map(([Icon, label, open]) => <button key={label} type="button" onClick={open} className={actionClass + " min-h-12 text-left"}>
        <Icon size={17} className="shrink-0"/><span>{label}</span><ChevronRight size={15} className="ml-auto shrink-0"/>
      </button>)}
    </nav>

    {platform ? <>
      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-lg border border-rose-300 p-3 text-sm">{error}</p>}
      <details id="tenant-onboarding" open={showOnboarding || undefined} className="rounded-xl border border-[var(--app-border)] p-4">
        <summary className="cursor-pointer font-semibold">Add a tenant and its first administrator</summary>
        {children}
      </details>
      <section aria-label="Administrator directory" aria-busy={busy} className="overflow-hidden rounded-xl border border-[var(--app-border)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-border)] p-4">
          <div><h2 className="font-semibold">Administrator directory</h2>{admins && <p className="text-xs">{rows.length} total · {rows.filter(admin => admin.status === "active").length} active · {rows.filter(admin => !admin.mfaEnabled).length} awaiting MFA setup</p>}</div>
          <button type="button" className={actionClass} onClick={onRefresh} disabled={busy}><RefreshCw size={15}/> Refresh</button>
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row">
          <label className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"/>
            <input className="auth-input !pl-9" type="search" aria-label="Search administrators" placeholder="Search name, email, organization or role" value={query} onChange={event => setQuery(event.target.value)}/>
          </label>
          <select className="auth-input sm:max-w-44" aria-label="Filter by account status" value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {statuses.map(value => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr>{["Administrator", "Organization", "Role", "Status", "MFA"].map(label => <th scope="col" key={label} className="px-4 py-3">{label}</th>)}</tr></thead>
            <tbody>
              {visible.map(admin => <tr key={admin.id} className="border-t border-[var(--app-border)]">
                <td className="px-4 py-3"><p className="font-semibold">{admin.displayName}</p><p className="break-all text-xs">{admin.email}</p></td>
                <td className="px-4 py-3">{admin.organization?.name || (admin.role === "super_admin" ? "Platform" : "Unassigned")}</td>
                <td className="whitespace-nowrap px-4 py-3">{roles[admin.role] || admin.role}</td>
                <td className="whitespace-nowrap px-4 py-3 capitalize">{admin.status?.replaceAll("_", " ") || "Unknown"}</td>
                <td className="whitespace-nowrap px-4 py-3">{mfaLabel(admin)}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {!visible.length && (admins || !error || busy) && <p role="status" className="px-4 pb-4 text-sm">{busy ? "Loading administrators…" : rows.length ? "No administrators match your filters." : admins ? "No administrators yet." : "Loading administrators…"}</p>}
      </section>
    </> : <section className="rounded-xl border border-[var(--app-border)] p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck size={18}/> My administrator account</h2>
      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        {[
          ["Name", profile?.displayName],
          ["Email", profile?.email],
          ["Role", roles[profile?.role] || profile?.role],
          ["Multi-factor authentication", profile ? mfaLabel(profile) : null],
        ].map(([label, value]) => <div key={label}><dt className="text-xs">{label}</dt><dd className="mt-1 break-words font-semibold">{value || "—"}</dd></div>)}
      </dl>
    </section>}
  </div>;
}
