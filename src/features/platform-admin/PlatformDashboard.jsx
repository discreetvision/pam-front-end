import { useEffect, useState } from "react";
import { ArrowUpRight, Building2, KeyRound, Layers3, LayoutDashboard, RefreshCw, Users } from "lucide-react";
import { adminAuthApi } from "../auth/adminAuthApi";
import { Distribution } from "../admin/DashboardCharts";
import { tenantDetailPath } from "../../app/routing/routes.mjs";
import { navigateBrowser } from "../../app/routing/useBrowserRoute";

const emptyFilters = { search: "", status: "", plan: "", region: "", from: "", to: "" };
const number = new Intl.NumberFormat();
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
const button = "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800";
const labelFor = value => value?.replaceAll("_", " ") || "Unavailable";

const formatCount = value => value == null ? "—" : number.format(value);

function MetricCard({ label, value, detail, icon: Icon }) {
  return (
    <div className="platform-metric">
      <dt><Icon size={16} aria-hidden="true" />{label}</dt>
      <dd className="platform-metric-value">{formatCount(value)}</dd>
      {detail && <dd className="mt-1 text-xs text-slate-600">{detail}</dd>}
    </div>
  );
}

function Status({ value }) {
  const color = ["online", "connected", "ready", "active"].includes(value)
    ? "bg-emerald-50 text-emerald-800"
    : "bg-amber-50 text-amber-800";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${color}`}>{labelFor(value)}</span>;
}

function DailyTrend({ growth, title, variant = "pine" }) {
  const [selectedDay, setSelectedDay] = useState(null);
  if (!growth) return null;
  const counts = new Map(growth.counts.map(row => [row.day, row.count]));
  const days = Array.from({ length: growth.days }, (_, index) => {
    const current = new Date(`${growth.from}T00:00:00Z`);
    current.setUTCDate(current.getUTCDate() + index);
    const key = current.toISOString().slice(0, 10);
    return { key, count: counts.get(key) ?? 0 };
  });
  const step = Math.max(1, Math.ceil(Math.max(0, ...days.map(day => day.count)) / 3));
  const scale = step * 3;
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const selection = days.find(day => day.key === selectedDay);

  return <section className="dashboard-chart platform-chart">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{title}</h2><span className="text-sm text-slate-600">{formatCount(total)} in the last {growth.days} days · UTC</span></div>
    <div className="platform-plot" data-variant={variant}>
      <div className="platform-plot-axis" aria-hidden="true">
        {[scale, step * 2, step, 0].map(tick => <span key={tick}>{formatCount(tick)}</span>)}
      </div>
      <ol className="platform-plot-bars" aria-label={title}>
        {days.map(day => <li key={day.key}>
          <button type="button" aria-label={`${day.key}: ${formatCount(day.count)}`} title={`${day.key}: ${formatCount(day.count)}`}
            aria-pressed={selectedDay === day.key} onClick={() => setSelectedDay(day.key)}>
            <span aria-hidden="true" style={{ height: `${day.count / scale * 100}%` }} />
          </button>
        </li>)}
      </ol>
    </div>
    <div className="platform-plot-dates"><time>{days[0]?.key}</time><time>{days.at(-1)?.key}</time></div>
    <p className="platform-plot-selection" aria-live="polite">
      {selection && `${date.format(new Date(selection.key))} · ${formatCount(selection.count)}`}
    </p>
  </section>;
}

export default function PlatformDashboard({ token, navigate }) {
  const [overview, setOverview] = useState(null);
  const [tab, setTab] = useState("Summary");
  const [revision, setRevision] = useState(0);
  const [overviewError, setOverviewError] = useState("");
  const [overviewBusy, setOverviewBusy] = useState(true);

  useEffect(() => {
    const request = new AbortController();
    setOverviewBusy(true);
    setOverviewError("");
    adminAuthApi.getPlatformDashboard(token, request.signal)
      .then(data => { if (!request.signal.aborted) setOverview(data.overview); })
      .catch(error => { if (!request.signal.aborted) setOverviewError(error.message); })
      .finally(() => { if (!request.signal.aborted) setOverviewBusy(false); });
    return () => request.abort();
  }, [token, revision]);

  const totals = overview?.totals ?? {};
  const statuses = overview?.tenants?.statuses ?? {};
  const activity = overview?.activity ?? {};
  const tenantStates = [...new Set(["active", "suspended", "archived", "expired", ...Object.keys(statuses)])]
    .map(status => ({ label: labelFor(status), count: statuses[status] ?? 0 }));
  return (
    <div className="space-y-4" aria-busy={overviewBusy}>
      <header className="platform-dashboard-header flex flex-wrap items-center justify-between gap-3">
        <div className="workspace-page-title">
          <span className="workspace-page-icon"><LayoutDashboard size={20} aria-hidden="true" /></span>
          <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={button} type="button" disabled={overviewBusy} onClick={() => setRevision(value => value + 1)}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button className={button} type="button" onClick={() => navigate("Customer organizations")}>Manage tenants <ArrowUpRight size={14} /></button>
        </div>
      </header>

      {overviewError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{overviewError}</p>}
      <nav aria-label="Dashboard views" className="platform-dashboard-views">
        {["Summary", "Trends", "Health & activity"].map(view => <button key={view} type="button" aria-pressed={tab === view} onClick={() => setTab(view)}
          >{view}</button>)}
      </nav>
      <div key={tab} className="platform-panel-enter space-y-4">
      {tab === "Summary" && <>
      <dl aria-label="Platform totals" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Building2} label="Tenants" value={totals.tenants} detail={overview && `${formatCount(overview.tenants.trials)} on trial plans`} />
        <MetricCard icon={Users} label="PAM users" value={totals.users} />
        <MetricCard icon={Layers3} label="Assets" value={totals.assets} />
        <MetricCard icon={KeyRound} label="Managed accounts" value={totals.accounts} detail={totals.vaultLinkedAccounts == null ? null : `${formatCount(totals.vaultLinkedAccounts)} linked to Vault`} />
      </dl>
        {overview && <div className="platform-summary-charts">
          <DailyTrend growth={overview.growth} title="New tenants" />
          <section className="dashboard-chart platform-chart">
            <h2 className="font-semibold">Tenant status</h2>
            <Distribution rows={tenantStates} totalLabel="Tenants" />
          </section>
        </div>}
      </>}
      {tab === "Trends" && <div className="grid gap-3 lg:grid-cols-2">
        <DailyTrend growth={overview?.growth} title="New tenants" />
        <DailyTrend growth={overview?.signIns} title="Administrator sign-ins" variant="indigo" />
        {!overview && !overviewError && <p className="text-sm text-slate-500" role="status">Loading trends...</p>}
      </div>}
      {tab === "Health & activity" &&
      <div className="grid gap-3 lg:grid-cols-2">
        <section className="dashboard-chart platform-chart">
          <h2 className="mb-3 font-semibold">Service health</h2>
          <dl className="space-y-2 text-sm">
            {[["PAM API", "api"], ["PostgreSQL", "database"], ["Redis", "redis"], ["Vault", "vault"]].map(([label, key]) =>
              <div className="flex items-center justify-between" key={key}><dt>{label}</dt><dd><Status value={overview?.health?.[key]} /></dd></div>
            )}
          </dl>
          {overview && <p className="mt-3 text-xs text-slate-500">Checked {new Date(overview.checkedAt).toLocaleTimeString()}</p>}
        </section>
        <section className="dashboard-chart platform-chart">
          <h2 className="mb-3 font-semibold">Activity</h2>
          <dl className="space-y-2 text-sm">
            {[["Open PAM database sessions", activity.databaseSessions], ["Admin sign-ins today (UTC)", activity.adminSignIns], ["Admin MFA failures today (UTC)", activity.adminMfaFailures]].map(([label, value]) =>
              <div className="flex justify-between gap-2" key={label}><dt>{label}</dt><dd className="font-semibold tabular-nums">{formatCount(value)}</dd></div>
            )}
          </dl>
          <button className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#155968]" type="button" onClick={() => navigate("Admin audit")}>Platform audit <ArrowUpRight size={14} /></button>
        </section>
      </div>
      }
      </div>
    </div>
  );
}

export function PlatformTenants({ token, navigate }) {
  const [tenantPage, setTenantPage] = useState(null);
  const [draft, setDraft] = useState(emptyFilters);
  const [filters, setFilters] = useState({ ...emptyFilters, page: 1 });
  const [tenantError, setTenantError] = useState("");
  const [tenantsBusy, setTenantsBusy] = useState(true);

  useEffect(() => {
    const request = new AbortController();
    setTenantsBusy(true);
    setTenantError("");
    adminAuthApi.listPlatformTenants(token, filters, request.signal)
      .then(data => { if (!request.signal.aborted) setTenantPage(data); })
      .catch(error => { if (!request.signal.aborted) setTenantError(error.message); })
      .finally(() => { if (!request.signal.aborted) setTenantsBusy(false); });
    return () => request.abort();
  }, [token, filters]);

  const setField = event => setDraft(current => ({ ...current, [event.target.name]: event.target.value }));
  const page = tenantPage?.page ?? 1;
  const pageCount = Math.max(1, Math.ceil((tenantPage?.total ?? 0) / (tenantPage?.pageSize ?? 12)));

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div className="workspace-page-title">
          <span className="workspace-page-icon"><Building2 size={20} aria-hidden="true" /></span>
          <h1 className="text-2xl font-semibold text-slate-900">Tenants</h1>
        </div>
        <button className={button} type="button" onClick={() => navigate("Admin onboarding", "Admins", undefined, "tenant-onboarding")}>Add tenant</button>
      </header>
      <section aria-label="Tenant directory" className="overflow-hidden rounded-xl border border-slate-200">
        <form className="grid items-end gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4" onSubmit={event => { event.preventDefault(); setTenantPage(null); setFilters({ ...draft, page: 1 }); }}>
          <label className="text-xs font-medium">Search<input className={input} name="search" placeholder="Name or domain" maxLength={120} value={draft.search} onChange={setField} /></label>
          <label className="text-xs font-medium">Status<select className={input} name="status" value={draft.status} onChange={setField}><option value="">All statuses</option>{["active", "suspended", "archived", "expired", "provisioning", "provisioning_failed"].map(value => <option key={value} value={value}>{labelFor(value)}</option>)}</select></label>
          <label className="text-xs font-medium">Plan<select className={input} name="plan" value={draft.plan} onChange={setField}><option value="">All plans</option>{["trial", "starter", "professional", "enterprise"].map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="text-xs font-medium">Region or country<input className={input} name="region" maxLength={100} value={draft.region} onChange={setField} /></label>
          <label className="text-xs font-medium">Created from<input className={input} type="date" name="from" max={draft.to || undefined} value={draft.from} onChange={setField} /></label>
          <label className="text-xs font-medium">Created through<input className={input} type="date" name="to" min={draft.from || undefined} value={draft.to} onChange={setField} /></label>
          <div className="flex gap-2"><button className={button} type="submit">Apply filters</button><button className={button} type="button" onClick={() => { setTenantPage(null); setDraft(emptyFilters); setFilters({ ...emptyFilters, page: 1 }); }}>Clear</button></div>
        </form>
        {tenantError && <p role="alert" className="px-4 pb-3 text-sm text-rose-800">{tenantError}</p>}
        <div className="overflow-x-auto" aria-busy={tenantsBusy}>
          <table className="w-full min-w-[660px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr>{["Tenant", "Status", "Plan", "Location", "Active users / seats", "Created", "Actions"].map(label => <th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {tenantPage?.rows.map(tenant => <tr key={tenant.id}>
                <th scope="row" className="px-4 py-3 font-semibold"><a href={tenantDetailPath(tenant.id)} className="text-[#155968] hover:underline" onClick={event => { if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return; event.preventDefault(); navigateBrowser(tenantDetailPath(tenant.id)); }}>{tenant.name}</a>{tenant.domain && <span className="block text-xs font-normal text-slate-500">{tenant.domain}</span>}</th>
                <td className="px-4 py-3"><Status value={tenant.status} /></td>
                <td className="px-4 py-3 capitalize">{tenant.subscriptionPlan}</td>
                <td className="px-4 py-3">{[tenant.region, tenant.country].filter(Boolean).join(", ")}</td>
                <td className="px-4 py-3 tabular-nums">{number.format(tenant._count.users)} / {number.format(tenant.licenseSeats)}</td>
                <td className="px-4 py-3">{date.format(new Date(tenant.createdAt))}</td>
                <td className="px-4 py-3"><a href={tenantDetailPath(tenant.id)} onClick={event => { if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return; event.preventDefault(); navigateBrowser(tenantDetailPath(tenant.id)); }} className={button}>Manage <ArrowUpRight size={14} aria-hidden="true" /></a></td>
              </tr>)}
              {!tenantPage?.rows.length && <tr><td colSpan={7} className="p-5 text-center text-slate-500">{tenantsBusy ? "Loading tenants…" : tenantError ? "Tenant data unavailable." : "No tenants match these filters."}</td></tr>}
            </tbody>
          </table>
        </div>
        {tenantPage && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
          <span>{number.format(tenantPage.total)} tenants · Page {page} of {pageCount}</span>
          <div className="flex gap-2">
            <button type="button" className={button} disabled={tenantsBusy || page <= 1} onClick={() => setFilters(current => ({ ...current, page: page - 1 }))}>Previous</button>
            <button type="button" className={button} disabled={tenantsBusy || page >= pageCount} onClick={() => setFilters(current => ({ ...current, page: page + 1 }))}>Next</button>
          </div>
        </footer>}
      </section>
    </div>
  );
}
