import { useState } from "react";
import { BarChart3, Building2, Monitor, RefreshCw, ScrollText, ShieldCheck, Users } from "lucide-react";
import { roleLabels } from "../../shared/config/roles";
import { Table } from "../../shared/ui/workspace/WorkspaceShell";
import useModalFocus from "../../shared/hooks/useModalFocus";
import ReportTabs from "../reporting/ReportTabs";

const refreshClass = "inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50";
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const number = new Intl.NumberFormat();
const auditDetailFields = [
  ["organizationName", "Tenant"], ["role", "Role"], ["method", "Method"],
  ["result", "Result"], ["count", "Count"],
];
const platformAuditViews = [
  { id: "all", label: "All events", icon: ScrollText },
  { id: "organization", label: "Tenants", icon: Building2 },
  { id: "admin", label: "Administrators", icon: Users },
  { id: "platform", label: "Platform", icon: ShieldCheck },
];

function PageHeading({ title, icon: Icon, busy, onRefresh }) {
  return <header className="se-overview-head flex flex-wrap items-center justify-between gap-3">
    <h1><span className="se-heading-icon"><Icon size={20} aria-hidden="true" /></span>{title}</h1>
    {onRefresh && <button type="button" className={refreshClass} onClick={onRefresh} disabled={busy}>
      <RefreshCw size={15} aria-hidden="true" /> {busy ? "Refreshing…" : "Refresh"}
    </button>}
  </header>;
}

function ErrorMessage({ message }) {
  return message ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{message}</p> : null;
}

export function PlatformAudit({ events, busy, error, onRefresh }) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(25);
  const [source, setSource] = useState("all");
  const [detail, setDetail] = useState(null);
  useModalFocus(Boolean(detail), () => setDetail(null));
  const term = query.trim().toLowerCase();
  const visible = events.filter(event =>
    (source === "all" || event.eventType?.startsWith(source + ".")) &&
    (!term || [event.eventType, event.admin?.displayName, event.admin?.email, roleLabels[event.admin?.role], event.metadata?.organizationName, event.ipAddress]
      .some(value => typeof value === "string" && value.toLowerCase().includes(term)))
  );
  const eventName = event => event.eventType?.replaceAll(".", " ").replaceAll("_", " ") || "—";
  const eventTime = event => {
    const time = new Date(event.occurredAt);
    return Number.isNaN(time.valueOf()) ? "—" : dateTime.format(time);
  };
  const rows = visible.slice(0, limit).map(event => [
    <div><time dateTime={event.occurredAt}>{event.occurredAt?.replace("T", " ").slice(0, 19)} UTC</time><small>{eventTime(event)} local</small></div>,
    <div><strong>{event.admin?.displayName || "System"}</strong>{event.admin?.role && <small>{roleLabels[event.admin.role]}</small>}</div>,
    <button type="button" className="se-event-link" onClick={() => setDetail(event)}>{eventName(event)}</button>,
    event.metadata?.organizationName || "—",
    event.ipAddress ? <code className="font-mono">{event.ipAddress}</code> : "—",
  ]);

  return <section className="se-overview space-y-4" aria-busy={busy}>
    <PageHeading title="Platform audit" icon={ScrollText} busy={busy} onRefresh={onRefresh} />
    <ErrorMessage message={error} />
    <ReportTabs label="Platform audit views" views={platformAuditViews} value={source} onChange={value => { setSource(value); setLimit(25); }}>
    <div className="se-panel se-overview-surface overflow-hidden border border-slate-200">
      <div className="se-toolbar">
        <input type="search" aria-label="Search recent events" placeholder="Search event, actor or IP" value={query}
          onChange={event => { setQuery(event.target.value); setLimit(25); }} className="rw-search" />
        <span className="se-count">{term || source !== "all" ? visible.length + " / " + events.length : events.length} recent events</span>
      </div>
      {rows.length ? <Table columns={["Time", "Actor", "Event", "Tenant", "IP"]} rows={rows} stacked/> :
        !error && <p className="se-message" role="status">{busy ? "Loading…" : term || source !== "all" ? "No matches" : "No events yet"}</p>}
      {visible.length > limit && <div className="border-t border-slate-200 px-4 py-3">
        <button type="button" className={refreshClass} onClick={() => setLimit(value => value + 25)}>Show more</button>
      </div>}
      {detail && <div className="se-drawer-backdrop" onClick={event => { if (event.target === event.currentTarget) setDetail(null); }}>
        <section className="se-drawer" role="dialog" aria-modal="true" aria-labelledby="platform-audit-detail">
          <div className="se-toolbar"><h2 id="platform-audit-detail">Event details</h2>
            <button type="button" className="rw-action" onClick={() => setDetail(null)}>Close</button></div>
          <dl>{[
            ["Event", eventName(detail)], ["Time (UTC)", detail.occurredAt], ["Local time", eventTime(detail)],
            ["Record ID", detail.id], ["Actor", detail.admin?.displayName || "System"],
            ["Email", detail.admin?.email], ["IP", detail.ipAddress],
            ...auditDetailFields.map(([key, label]) => [label, detail.metadata?.[key]]),
          ].filter(([, value]) => value != null && value !== "").map(([label, value]) =>
            <div key={label}><dt>{label}</dt><dd>{label === "IP" ? <code className="font-mono">{value}</code> : value}</dd></div>)}</dl>
        </section>
      </div>}
    </div>
    </ReportTabs>
  </section>;
}

const platformReportViews = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "sessions", label: "Session usage", icon: Monitor },
];

export function PlatformReports({ report, busy, error, onRefresh, children }) {
  const [view, setView] = useState("overview");
  const fields = [["Active tenants", "organizations"], ["Administrators", "total"], ["Active administrators", "active"], ["Active with MFA", "mfaEnabled"], ["Active awaiting MFA", "pendingMfa"]];
  return <section className="se-overview space-y-4">
    <PageHeading title="Platform reports" icon={BarChart3} busy={busy} onRefresh={view === "overview" ? onRefresh : undefined} />
    <ReportTabs label="Platform report views" views={platformReportViews} value={view} onChange={setView}>
      {view === "sessions" ? children : <div className="space-y-3" aria-busy={busy}>
        <ErrorMessage message={error} />
        <dl className="grid grid-cols-2 gap-3 xl:grid-cols-5">
          {fields.map(([label, key]) => <div key={key} className="se-overview-stat">
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{report ? number.format(report[key] ?? 0) : "—"}</dd>
          </div>)}
        </dl>
        {!report && !error && <p role="status" className="text-sm text-slate-500">{busy ? "Loading report…" : "Report unavailable."}</p>}
      </div>}
    </ReportTabs>
  </section>;
}
