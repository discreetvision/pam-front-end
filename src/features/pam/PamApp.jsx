import { useState } from "react";
import { appConfig } from "../../config/appConfig";
import { adminAuthApi } from "../auth/adminAuthApi";
import { Activity, BarChart3, Boxes, Building2, ChevronRight, ClipboardList, Cloud, Copy, Database, Fingerprint, Gauge, Grid2X2, KeyRound, LayoutDashboard, LogOut, Plus, Server, Settings, ShieldAlert, ShieldCheck, Smartphone, Users } from "lucide-react";

const adminSections = [
  { title: "Overview", icon: Gauge, pages: ["Dashboard"] },
  { title: "Organization", icon: Building2, pages: ["Organizations", "Users & groups", "Departments", "Identity providers"] },
  { title: "Access", icon: ShieldCheck, pages: ["Access requests", "Roles & policies", "Approval workflows", "Access reviews"] },
  { title: "Assets & credentials", icon: Boxes, pages: ["Assets", "Privileged accounts", "Credential vault", "Password rotation"] },
  { title: "Sessions & audit", icon: Activity, pages: ["Active sessions", "Session recordings", "Audit logs", "Reports"] },
  { title: "Security settings", icon: Fingerprint, pages: ["Security settings", "MFA policies", "Integrations", "System settings"] },
];

const superAdminSections = [
  { title: "Platform", icon: Gauge, pages: ["Dashboard", "Admin onboarding", "Customer organizations"] },
  { title: "Oversight", icon: ClipboardList, pages: ["Admin audit", "Reports"] },
  { title: "Platform security", icon: Fingerprint, pages: ["Security settings"] },
];

const topNavigation = ["Dashboard", "Account", "Users", "Connections", "Vendors", "Audit", "Sessions", "Report", "Admins"];
const dashboardNavigation = ["Dashboard", "PAM", "Cloud Asset", "Risk Analysis", "Vendor Access", "EPM"];
const dashboardIcons = {
  Dashboard: LayoutDashboard,
  PAM: ShieldCheck,
  "Cloud Asset": Cloud,
  "Risk Analysis": ShieldAlert,
  "Vendor Access": Users,
  EPM: Grid2X2,
};

const topPageMap = {
  Account: "Privileged accounts",
  Users: "Users & groups",
  Connections: "Integrations",
  Vendors: "Organizations",
  Audit: "Audit logs",
  Sessions: "Active sessions",
  Report: "Reports",
  Admins: "Admin onboarding",
};

export default function PamApp({ onSignOut, adminProfile, accessToken }) {
  const initialAdminForm = { displayName: "", email: "", password: "", jobTitle: "", adminPhone: "", organization: { name: "", legalName: "", domain: "", industry: "", employeeRange: "1-50", website: "", phone: "", addressLine1: "", city: "", region: "", postalCode: "", country: "", timeZone: "", compliance: [], identityProvider: "", deploymentModel: "cloud", subscriptionPlan: "trial", licenseSeats: 10 } };
  const [activePage, setActivePage] = useState("Dashboard");
  const [activeTop, setActiveTop] = useState("Dashboard");
  const [mfaAction, setMfaAction] = useState("idle");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaEnrollment, setMfaEnrollment] = useState(null);
  const [freshRecoveryCodes, setFreshRecoveryCodes] = useState([]);
  const [resetInProgress, setResetInProgress] = useState(false);
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaError, setMfaError] = useState("");
  const [mfaMessage, setMfaMessage] = useState("");
  const [admins, setAdmins] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [adminForm, setAdminForm] = useState(initialAdminForm);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminNotice, setAdminNotice] = useState("");
  const [adminError, setAdminError] = useState("");
  const [auditEvents, setAuditEvents] = useState([]);
  const [platformReport, setPlatformReport] = useState(null);
  const [oversightBusy, setOversightBusy] = useState(false);
  const [oversightError, setOversightError] = useState("");
  const [accountTab, setAccountTab] = useState("Discover accounts");
  const [accountCategory, setAccountCategory] = useState("Cloud applications");
  const [accountNotice, setAccountNotice] = useState("");
  const [accountError, setAccountError] = useState("");
  const [accountBusy, setAccountBusy] = useState(false);
  const [serverAccounts, setServerAccounts] = useState([]);
  const [apiCredentials, setApiCredentials] = useState([]);
  const [webAccounts, setWebAccounts] = useState([]);
  const [cloudApplicationAccounts, setCloudApplicationAccounts] = useState([]);
  const [serverAuthType, setServerAuthType] = useState("password");
  const [serverConnectionProtocol, setServerConnectionProtocol] = useState("ssh");
  const [manualCategory, setManualCategory] = useState("database");
  const [manualPlatform, setManualPlatform] = useState("MySQL");
  const [showAccountPassword, setShowAccountPassword] = useState(false);
  const [accountFile, setAccountFile] = useState(null);
  const [directoryType, setDirectoryType] = useState("Active Directory");
  const accountCategories = {
    "Cloud applications": ["Microsoft Azure", "Amazon Web Services (AWS)", "Google Cloud Platform", "Microsoft 365", "Salesforce"],
    Servers: ["Windows", "Linux", "macOS", "Workgroup"],
    Databases: ["PostgreSQL", "Microsoft SQL Server", "Oracle", "MySQL", "MongoDB"],
    "Network devices": ["Cisco IOS", "Cisco NX-OS", "Palo Alto Networks", "Fortinet", "Juniper JunOS"],
  };
  const manualPlatformOptions = {
    web_account: ["Website login"],
    api_credential: ["OAuth client", "API key", "Service account", "Other API credential"],
    cloud_application: ["Microsoft Entra ID", "Amazon Web Services (AWS)", "Google Workspace", "Azure Key Vault"],
    server: ["Linux", "macOS", "Windows Server"],
    database: ["PostgreSQL", "Microsoft SQL Server", "Oracle", "MySQL", "MongoDB"],
    network_device: ["Cisco IOS", "Cisco NX-OS", "Palo Alto Networks", "Fortinet", "Juniper JunOS"],
  };
  const supportsManualAccountSubmit = ["api_credential", "web_account", "cloud_application"].includes(manualCategory) || (manualCategory === "database" && ["MySQL", "MongoDB", "PostgreSQL", "Microsoft SQL Server", "Oracle"].includes(manualPlatform)) || (manualCategory === "server" && ["Linux", "macOS", "Windows Server"].includes(manualPlatform));
  const accountTabs = ["Discover accounts", "Add manually", "Import from files", "Import from directory"];
  const displayName = adminProfile?.displayName || adminProfile?.email || "Administrator";
  const isSuperAdmin = adminProfile?.role === "super_admin";
  const visibleSections = isSuperAdmin ? superAdminSections : adminSections;
  const navigateTo = (page, top = "Dashboard") => {
    setActivePage(page);
    setActiveTop(top);
    if (page === "Admin onboarding") loadAdmins();
    if (page === "Customer organizations" || page === "Organizations") loadOrganizations();
    if (page === "Admin audit" || page === "Audit logs") loadPlatformAudit();
    if (page === "Reports" && isSuperAdmin) loadPlatformReport();
  };
  async function loadServerAccounts() {
    try {
      const result = await adminAuthApi.listServerAccounts(accessToken);
      setServerAccounts(result.accounts || []);
    } catch (cause) {
      setAccountError(cause.message || "Unable to load server accounts.");
    }
  }
  async function loadApiCredentials() {
    try {
      const result = await adminAuthApi.listApiCredentials(accessToken);
      setApiCredentials(result.credentials || []);
    } catch (cause) {
      setAccountError(cause.message || "Unable to load API credentials.");
    }
  }
  async function loadWebAccounts() {
    try {
      const result = await adminAuthApi.listWebAccounts(accessToken);
      setWebAccounts(result.accounts || []);
    } catch (cause) {
      setAccountError(cause.message || "Unable to load web accounts.");
    }
  }
  async function loadCloudApplicationAccounts() {
    try {
      const result = await adminAuthApi.listCloudApplicationAccounts(accessToken);
      setCloudApplicationAccounts(result.accounts || []);
    } catch (cause) {
      setAccountError(cause.message || "Unable to load cloud application accounts.");
    }
  }
  const updateAdminField = (field, value) => setAdminForm((current) => ({ ...current, [field]: value }));
  const updateOrganizationField = (field, value) => setAdminForm((current) => ({ ...current, organization: { ...current.organization, [field]: value } }));

  async function addManualAccount(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setAccountBusy(true);
    setAccountError("");
    setAccountNotice("");
    const values = new FormData(event.currentTarget);
    const tags = String(values.get("tags") || "").split(",").map((tag) => tag.trim()).filter(Boolean);
    if (manualCategory === "cloud_application") {
      const providerMap = {
        "Microsoft Entra ID": "microsoft_entra",
        "Amazon Web Services (AWS)": "aws",
        "Google Workspace": "google_workspace",
        "Azure Key Vault": "azure_key_vault",
      };
      const details = {
        title: values.get("title"),
        provider: providerMap[manualPlatform],
        environment: values.get("environment"),
        tags,
        notes: values.get("notes"),
      };
      if (manualPlatform === "Microsoft Entra ID") {
        Object.assign(details, { tenantId: values.get("tenantId"), clientId: values.get("clientId"), clientSecret: values.get("clientSecret") });
      } else if (manualPlatform === "Amazon Web Services (AWS)") {
        Object.assign(details, { region: values.get("region") || "us-east-1", accessKeyId: values.get("accessKeyId"), secretAccessKey: values.get("secretAccessKey"), sessionToken: values.get("sessionToken") || "" });
      } else if (manualPlatform === "Google Workspace") {
        Object.assign(details, { serviceAccountEmail: values.get("serviceAccountEmail"), delegatedAdminEmail: values.get("delegatedAdminEmail"), privateKey: values.get("privateKey") });
      } else {
        Object.assign(details, { tenantId: values.get("tenantId"), clientId: values.get("clientId"), clientSecret: values.get("clientSecret"), vaultUrl: values.get("vaultUrl") });
      }
      try {
        const result = await adminAuthApi.addCloudApplicationAccount(accessToken, details);
        if (result.account) setCloudApplicationAccounts((current) => [result.account, ...current]);
        form.reset();
        setAccountNotice(`${manualPlatform} credentials validated and saved securely.`);
      } catch (cause) {
        setAccountError(cause.message || "Unable to validate cloud credentials.");
      } finally {
        setAccountBusy(false);
      }
      return;
    }
    if (manualCategory === "web_account") {
      try {
        const result = await adminAuthApi.addWebAccount(accessToken, {
          title: values.get("title"),
          websiteUrl: values.get("websiteUrl"),
          username: values.get("username"),
          password: values.get("webPassword"),
          environment: values.get("environment"),
          tags,
          notes: values.get("notes"),
        });
        if (result.account) setWebAccounts((current) => [result.account, ...current]);
        form.reset();
        setAccountNotice("Web account saved securely.");
      } catch (cause) {
        setAccountError(cause.message || "Unable to add the web account.");
      } finally {
        setAccountBusy(false);
      }
      return;
    }
    if (manualCategory === "api_credential") {
      try {
        const result = await adminAuthApi.addApiCredential(accessToken, {
          title: values.get("title"),
          accountType: ({ "OAuth client": "oauth_client", "API key": "api_key", "Service account": "service_account", "Other API credential": "other" })[manualPlatform],
          clientId: values.get("clientId"),
          secret: values.get("secret"),
          tokenUrl: values.get("tokenUrl"),
          scopes: String(values.get("scopes") || "").split(/[\s,]+/).map((scope) => scope.trim()).filter(Boolean),
          expiresAt: values.get("expiresAt") ? new Date(values.get("expiresAt")).toISOString() : null,
          environment: values.get("environment"),
          tags,
          notes: values.get("notes"),
        });
        if (result.credential) setApiCredentials((current) => [result.credential, ...current]);
        form.reset();
        setAccountNotice("API credential saved securely.");
      } catch (cause) {
        setAccountError(cause.message || "Unable to add the API credential.");
      } finally {
        setAccountBusy(false);
      }
      return;
    }
    const platformCodeMap = {
      MySQL: "mysql",
      MongoDB: "mongodb",
      PostgreSQL: "postgresql",
      "Microsoft SQL Server": "mssql",
      Oracle: "oracle",
    };
    try {
      if (manualCategory === "server") {
        const connectionProtocol = manualPlatform === "Windows Server" ? serverConnectionProtocol : "ssh";
        const authType = connectionProtocol === "winrm_https" ? "password" : String(values.get("authType") || "password");
        const osType = manualPlatform === "Windows Server" ? "windows" : manualPlatform.toLowerCase();
        const result = await adminAuthApi.addServerAccount(accessToken, {
          title: values.get("title"),
          osType,
          connectionProtocol,
          host: values.get("host"),
          port: values.get("port") || (connectionProtocol === "winrm_https" ? 5986 : 22),
          username: values.get("username"),
          accountType: values.get("accountType"),
          authType,
          rawSecret: values.get("rawSecret"),
          passphrase: connectionProtocol === "ssh" ? values.get("passphrase") || "" : "",
          environment: values.get("environment"),
          tags,
          notes: values.get("notes"),
        });
        if (result.account) setServerAccounts((current) => [result.account, ...current]);
        form.reset();
        setServerAuthType("password");
        setServerConnectionProtocol("ssh");
        setAccountNotice(`${manualPlatform} server credentials validated, disconnected, and saved.`);
        return;
      }
      const details = {
        title: values.get("title"),
        category: values.get("category"),
        platform: platformCodeMap[manualPlatform] || String(values.get("platform") || "").trim().toLowerCase(),
        host: values.get("host"),
        port: values.get("port") || (manualPlatform === "MongoDB" ? 27017 : manualPlatform === "PostgreSQL" ? 5432 : manualPlatform === "Microsoft SQL Server" ? 1433 : manualPlatform === "Oracle" ? 1521 : 3306),
        username: values.get("username"),
        password: values.get("password"),
        database: values.get("database"),
        serviceName: values.get("serviceName"),
        useTls: manualPlatform === "MongoDB" && values.get("useTls") === "on",
        environment: values.get("environment"),
        tags,
        notes: values.get("notes"),
      };
      if (manualPlatform === "MongoDB") {
        await adminAuthApi.addMongoAccountCredentials(accessToken, details);
      } else if (manualPlatform === "PostgreSQL") {
        await adminAuthApi.addPostgresAccountCredentials(accessToken, details);
      } else if (manualPlatform === "Microsoft SQL Server") {
        await adminAuthApi.addMssqlAccountCredentials(accessToken, details);
      } else if (manualPlatform === "Oracle") {
        await adminAuthApi.addOracleAccountCredentials(accessToken, details);
      } else {
        await adminAuthApi.addAccountCredentials(accessToken, details);
      }
      form.reset();
      setAccountNotice(`${manualPlatform} account ${manualPlatform === "Oracle" && !details.serviceName ? "added" : "validated and added"} successfully.`);
    } catch (cause) {
      setAccountError(cause.message || "Unable to add the account.");
    } finally {
      setAccountBusy(false);
    }
  }

  async function beginMfaReset(event) {
    event.preventDefault(); setMfaBusy(true); setMfaError(""); setMfaMessage("");
    try {
      const result = await adminAuthApi.resetTotp(accessToken, mfaCode);
      setMfaEnrollment({ ...result, token: result.enrollmentToken }); setResetInProgress(true); setMfaCode(""); setMfaAction("enroll");
      setMfaMessage("Scan the new QR code, then verify a code from the replacement authenticator.");
    } catch (cause) { setMfaError(cause.message || "Unable to start authenticator reset."); }
    finally { setMfaBusy(false); }
  }

  async function confirmMfaReset(event) {
    event.preventDefault(); setMfaBusy(true); setMfaError("");
    try {
      const result = await adminAuthApi.confirmTotpEnrollment(mfaEnrollment.token, mfaEnrollment.method, mfaCode);
      setFreshRecoveryCodes(result.recoveryCodes || []); setMfaCode(""); setMfaAction("recovery");
      setMfaMessage("Authenticator replaced. Save these new recovery codes; previous codes are invalid.");
    } catch (cause) { setMfaError(cause.message || "Unable to verify the replacement authenticator."); }
    finally { setMfaBusy(false); }
  }

  async function regenerateMfaRecoveryCodes(event) {
    event.preventDefault(); setMfaBusy(true); setMfaError(""); setMfaMessage("");
    try {
      const result = await adminAuthApi.regenerateRecoveryCodes(accessToken, mfaCode);
      setFreshRecoveryCodes(result.recoveryCodes || []); setMfaCode(""); setMfaAction("recovery");
      setMfaMessage("New recovery codes created. All previous codes are invalid.");
    } catch (cause) { setMfaError(cause.message || "Unable to regenerate recovery codes."); }
    finally { setMfaBusy(false); }
  }

  function finishRecoveryCodes() {
    setFreshRecoveryCodes([]); setMfaAction("idle"); setMfaMessage("");
    if (resetInProgress) onSignOut();
    setResetInProgress(false);
  }

  async function loadAdmins() {
    setAdminBusy(true); setAdminError("");
    try { const result = await adminAuthApi.listAdmins(accessToken); setAdmins(result.admins || []); }
    catch (cause) { setAdminError(cause.message || "Could not load administrators."); }
    finally { setAdminBusy(false); }
  }

  async function loadOrganizations() {
    setAdminBusy(true); setAdminError("");
    try { const result = await adminAuthApi.listOrganizations(accessToken); setOrganizations(result.organizations || []); }
    catch (cause) { setAdminError(cause.message || "Could not load customer organizations."); }
    finally { setAdminBusy(false); }
  }

  async function createAdmin(event) {
    event.preventDefault(); setAdminBusy(true); setAdminError(""); setAdminNotice("");
    try {
      const result = await adminAuthApi.createAdmin(accessToken, adminForm);
      setAdmins((current) => [result.admin, ...current]);
      if (result.organization) setOrganizations((current) => [{ ...result.organization, admins: [result.admin] }, ...current]);
      setAdminForm(initialAdminForm);
      setAdminNotice("Organization onboarded. Share the admin’s temporary password securely; they must enroll an authenticator at first sign-in.");
    } catch (cause) { setAdminError(cause.message || "Could not create administrator."); }
    finally { setAdminBusy(false); }
  }

  async function loadPlatformAudit() {
    setOversightBusy(true); setOversightError("");
    try { const result = await adminAuthApi.getPlatformAudit(accessToken); setAuditEvents(result.events || []); }
    catch (cause) { setOversightError(cause.message || "Could not load administrator audit events."); }
    finally { setOversightBusy(false); }
  }

  async function loadPlatformReport() {
    setOversightBusy(true); setOversightError("");
    try { const result = await adminAuthApi.getPlatformReport(accessToken); setPlatformReport(result.report || null); }
    catch (cause) { setOversightError(cause.message || "Could not load the platform report."); }
    finally { setOversightBusy(false); }
  }

  return (
    <div className="pam-workspace min-h-screen bg-slate-100 text-slate-800">
      <header className="pam-topbar fixed inset-x-0 top-0 z-20 flex h-16 items-center gap-5 overflow-x-auto border-b border-slate-800 bg-slate-950 px-3 text-white shadow-lg shadow-slate-950/10 sm:px-5">
        <div className="flex shrink-0 items-center gap-3 border-r border-slate-700/80 pr-5">
          <div className="grid size-9 place-items-center rounded-lg bg-blue-600 text-white shadow-md shadow-blue-950/30"><ShieldCheck size={20}/></div>
          <div className="leading-tight"><p className="text-sm font-bold tracking-wide">{appConfig.name || "PAM"}</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-400">Access control</p></div>
        </div>
        <nav aria-label="Admin navigation" className="flex min-w-max items-center gap-1">
          {topNavigation.map((item) => <button key={item} onClick={() => navigateTo(item === "Dashboard" ? "Dashboard" : (topPageMap[item] || item), item)} className={`rounded-lg px-3 py-2 text-sm font-medium transition ${activeTop === item ? "bg-blue-600 text-white shadow-sm shadow-blue-950/30" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}>{item}</button>)}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-3 border-l border-slate-700 pl-4 pr-1">
          <div className="grid size-9 place-items-center rounded-full border border-slate-600 bg-slate-800 text-sm font-semibold text-blue-200">{displayName.trim().charAt(0).toUpperCase()}</div>
          <div className="hidden leading-tight sm:block"><p className="max-w-40 truncate text-sm font-medium text-white">{displayName}</p><p className="mt-1 text-xs capitalize text-slate-400">{adminProfile?.role || "Administrator"}</p></div>
          <Smartphone size={15} className="ml-1 text-slate-400" aria-label="Multi-factor authentication enabled"/>
        </div>
      </header>
      <aside className="pam-sidebar fixed bottom-0 left-0 top-16 z-10 hidden w-64 flex-col border-r border-slate-800 bg-slate-900 shadow-xl md:flex">
        <div className="border-b border-slate-800 px-5 py-5"><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-slate-500">Workspace</p><p className="mt-1 text-sm font-semibold text-slate-100">Privileged access</p></div>
        <nav aria-label="Dashboard sections" className="flex-1 overflow-y-auto px-3 py-4">
          {dashboardNavigation.map((page) => { const Icon = dashboardIcons[page]; const selected = activeTop === "Dashboard" && activePage === page; return <button key={page} onClick={() => navigateTo(page)} className={`mb-1 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition ${selected ? "bg-blue-600 text-white shadow-md shadow-blue-950/30" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}><Icon size={18} strokeWidth={1.8}/><span>{page}</span>{selected && <span className="ml-auto size-1.5 rounded-full bg-blue-200"/>}</button>; })}
        </nav>
        <div className="border-t border-slate-800 p-4">
          <button onClick={onSignOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"><LogOut size={16}/> Sign out</button>
        </div>
      </aside>

      <main className="min-h-screen pt-16 md:pl-64">
        <section className="mx-auto max-w-[1600px] p-4 sm:p-7 xl:p-9">
          <select aria-label="Choose dashboard section" value={activeTop === "Dashboard" ? activePage : activeTop} onChange={(event) => { const page = event.target.value; navigateTo(page, topNavigation.includes(page) ? page : "Dashboard"); }} className="mb-5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm md:hidden">
            {[...topNavigation, ...dashboardNavigation.filter((page) => page !== "Dashboard")].map((page) => <option key={page} value={page}>{page}</option>)}
          </select>
          <div className="pam-content-panel min-h-[calc(100vh-7rem)] rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            {activePage !== "Privileged accounts" && <div className="flex items-center gap-3 border-b border-slate-100 pb-5"><div className="grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><Settings size={21}/></div><div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">{activePage}</h1></div></div>}
            {activePage === "Dashboard" ? <>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">{isSuperAdmin ? "Platform overview for administrator onboarding, security and activity." : "Your company privileged access workspace."}</p>
              {isSuperAdmin ? <div className="mt-7 grid gap-4 sm:grid-cols-3"><button onClick={() => { setActivePage("Admin onboarding"); loadAdmins(); }} className="rounded-xl border border-slate-200 p-5 text-left hover:border-emerald-400"><Users className="text-emerald-700"/><p className="mt-3 font-semibold">Onboard an admin</p><p className="mt-1 text-sm text-slate-500">Create a company administrator account.</p></button><button onClick={() => { setActivePage("Admin audit"); loadPlatformAudit(); }} className="rounded-xl border border-slate-200 p-5 text-left hover:border-emerald-400"><ClipboardList className="text-emerald-700"/><p className="mt-3 font-semibold">Admin audit</p><p className="mt-1 text-sm text-slate-500">Review sign-ins and security events.</p></button><button onClick={() => { setActivePage("Reports"); loadPlatformReport(); }} className="rounded-xl border border-slate-200 p-5 text-left hover:border-emerald-400"><BarChart3 className="text-emerald-700"/><p className="mt-3 font-semibold">Platform report</p><p className="mt-1 text-sm text-slate-500">Review administrator and MFA status.</p></button></div> : <div className="mt-7 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">Use the navigation to manage users, access, assets, sessions and security settings.</div>}
            </> : activePage === "Admin onboarding" && isSuperAdmin ? <>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Capture the customer organization, its PAM security and service setup, and the first administrator. The admin must enroll Microsoft Authenticator or another TOTP app at first sign-in.</p>
              <form onSubmit={createAdmin} className="mt-6 grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
                <h2 className="font-semibold sm:col-span-2">Organization profile</h2>
                <label className="text-sm font-medium">Organization name<input required maxLength={180} value={adminForm.organization.name} onChange={(e) => updateOrganizationField("name", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Legal name<input maxLength={200} value={adminForm.organization.legalName} onChange={(e) => updateOrganizationField("legalName", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Company domain<input placeholder="example.com" value={adminForm.organization.domain} onChange={(e) => updateOrganizationField("domain", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Industry<input required maxLength={100} value={adminForm.organization.industry} onChange={(e) => updateOrganizationField("industry", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Organization size<select value={adminForm.organization.employeeRange} onChange={(e) => updateOrganizationField("employeeRange", e.target.value)} className="auth-input mt-2"><option value="1-50">1–50 employees</option><option value="51-200">51–200</option><option value="201-1000">201–1,000</option><option value="1001-5000">1,001–5,000</option><option value="5001+">5,001+</option></select></label>
                <label className="text-sm font-medium">Website<input type="url" value={adminForm.organization.website} onChange={(e) => updateOrganizationField("website", e.target.value)} className="auth-input mt-2" placeholder="https://example.com"/></label>
                <label className="text-sm font-medium">Organization phone<input type="tel" value={adminForm.organization.phone} onChange={(e) => updateOrganizationField("phone", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Address<input value={adminForm.organization.addressLine1} onChange={(e) => updateOrganizationField("addressLine1", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">City<input value={adminForm.organization.city} onChange={(e) => updateOrganizationField("city", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">State / region<input value={adminForm.organization.region} onChange={(e) => updateOrganizationField("region", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Postal code<input value={adminForm.organization.postalCode} onChange={(e) => updateOrganizationField("postalCode", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Country<input required value={adminForm.organization.country} onChange={(e) => updateOrganizationField("country", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Time zone<input value={adminForm.organization.timeZone} onChange={(e) => updateOrganizationField("timeZone", e.target.value)} className="auth-input mt-2" placeholder="Asia/Kolkata"/></label>
                <label className="text-sm font-medium">Identity provider<select value={adminForm.organization.identityProvider} onChange={(e) => updateOrganizationField("identityProvider", e.target.value)} className="auth-input mt-2"><option value="">Not selected yet</option><option>Microsoft Entra ID</option><option>Okta</option><option>Google Workspace</option><option>Ping Identity</option><option>Other</option></select></label>
                <label className="text-sm font-medium">Deployment model<select value={adminForm.organization.deploymentModel} onChange={(e) => updateOrganizationField("deploymentModel", e.target.value)} className="auth-input mt-2"><option value="cloud">Cloud</option><option value="self_hosted">Self-hosted</option><option value="hybrid">Hybrid</option></select></label>
                <label className="text-sm font-medium">Plan<select value={adminForm.organization.subscriptionPlan} onChange={(e) => updateOrganizationField("subscriptionPlan", e.target.value)} className="auth-input mt-2"><option value="trial">Trial</option><option value="starter">Starter</option><option value="professional">Professional</option><option value="enterprise">Enterprise</option></select></label>
                <label className="text-sm font-medium">Initial licensed seats<input required type="number" min="1" max="100000" value={adminForm.organization.licenseSeats} onChange={(e) => updateOrganizationField("licenseSeats", Number(e.target.value))} className="auth-input mt-2"/></label>
                <div className="sm:col-span-2"><p className="text-sm font-medium">Compliance requirements</p><div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">{["ISO 27001", "SOC 2", "PCI DSS", "HIPAA", "GDPR", "NIST CSF", "CIS Controls"].map((item) => <label key={item} className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={adminForm.organization.compliance.includes(item)} onChange={(e) => updateOrganizationField("compliance", e.target.checked ? [...adminForm.organization.compliance, item] : adminForm.organization.compliance.filter((value) => value !== item))}/>{item}</label>)}</div></div>
                <h2 className="font-semibold sm:col-span-2">First company administrator</h2>
                <label className="text-sm font-medium">Full name<input required maxLength={120} value={adminForm.displayName} onChange={(event) => setAdminForm({ ...adminForm, displayName: event.target.value })} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Work email<input required type="email" value={adminForm.email} onChange={(event) => setAdminForm({ ...adminForm, email: event.target.value })} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Job title<input value={adminForm.jobTitle} onChange={(e) => updateAdminField("jobTitle", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Phone<input type="tel" value={adminForm.adminPhone} onChange={(e) => updateAdminField("adminPhone", e.target.value)} className="auth-input mt-2"/></label>
                <label className="text-sm font-medium sm:col-span-2">Temporary password (at least 12 characters)<input required minLength={12} maxLength={128} type="password" value={adminForm.password} onChange={(event) => setAdminForm({ ...adminForm, password: event.target.value })} className="auth-input mt-2"/></label>
                <button disabled={adminBusy} className="rounded-lg bg-[#173b37] px-4 py-2.5 text-sm font-semibold text-white sm:col-span-2">{adminBusy ? "Working…" : "Create organization and admin"}</button>
              </form>
              {adminNotice && <p role="status" className="mt-3 text-sm text-emerald-700">{adminNotice}</p>}{adminError && <p role="alert" className="mt-3 text-sm text-rose-700">{adminError}</p>}
              <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Organization</th><th className="p-3">Role</th><th className="p-3">Authenticator</th></tr></thead><tbody>{admins.map((admin) => <tr key={admin.id} className="border-t border-slate-100"><td className="p-3">{admin.displayName}</td><td className="p-3">{admin.email}</td><td className="p-3">{admin.organization?.name || "—"}</td><td className="p-3">{admin.role}</td><td className="p-3">{admin.totpEnabled ? "Enabled" : "Setup required"}</td></tr>)}</tbody></table>{!admins.length && <p className="p-4 text-sm text-slate-500">{adminBusy ? "Loading administrators…" : "No administrators loaded."}</p>}</div>
            </> : activePage === "Customer organizations" && isSuperAdmin ? <>
              <p className="mt-2 text-sm text-slate-500">Customer tenant profiles, subscription seats and first administrator status.</p>
              {adminError && <p role="alert" className="mt-3 text-sm text-rose-700">{adminError}</p>}
              <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Organization</th><th className="p-3">Country</th><th className="p-3">Plan / seats</th><th className="p-3">Company admin</th><th className="p-3">MFA</th></tr></thead><tbody>{organizations.map((org) => { const owner = org.admins?.[0]; return <tr key={org.id} className="border-t border-slate-100"><td className="p-3">{org.name}<span className="block text-xs text-slate-500">{org.domain || org.industry}</span></td><td className="p-3">{org.country}</td><td className="p-3 capitalize">{org.subscriptionPlan} · {org.licenseSeats}</td><td className="p-3">{owner?.displayName || "—"}<span className="block text-xs text-slate-500">{owner?.email || "Admin not assigned"}</span></td><td className="p-3">{owner?.totpEnabled ? "Enabled" : "Setup pending"}</td></tr>; })}</tbody></table>{!organizations.length && <p className="p-4 text-sm text-slate-500">{adminBusy ? "Loading organizations…" : "No organizations onboarded."}</p>}</div>
            </> : activePage === "Admin audit" && isSuperAdmin ? <>
              <p className="mt-2 text-sm text-slate-500">Latest platform administrator sign-in, MFA and onboarding events.</p>
              {oversightError && <p role="alert" className="mt-3 text-sm text-rose-700">{oversightError}</p>}
              <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Time</th><th className="p-3">Administrator</th><th className="p-3">Event</th><th className="p-3">Details</th></tr></thead><tbody>{auditEvents.map((event) => <tr key={String(event.id)} className="border-t border-slate-100"><td className="whitespace-nowrap p-3">{new Date(event.occurredAt).toLocaleString()}</td><td className="p-3">{event.admin?.displayName || "System"}<span className="block text-xs text-slate-500">{event.admin?.email || ""}</span></td><td className="p-3">{event.eventType}</td><td className="max-w-xs truncate p-3">{JSON.stringify(event.metadata || {})}</td></tr>)}</tbody></table>{!auditEvents.length && <p className="p-4 text-sm text-slate-500">{oversightBusy ? "Loading audit events…" : "No audit events found."}</p>}</div>
            </> : activePage === "Reports" && isSuperAdmin ? <>
              <p className="mt-2 text-sm text-slate-500">Administrator account and authenticator enrollment status across the platform.</p>
              {oversightError && <p role="alert" className="mt-3 text-sm text-rose-700">{oversightError}</p>}
              {platformReport && <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{[["Organizations", platformReport.organizations], ["Total administrators", platformReport.total], ["Active", platformReport.active], ["MFA enabled", platformReport.mfaEnabled], ["Enrollment pending", platformReport.pendingMfa]].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p></div>)}</div>}
              {!platformReport && !oversightError && <p className="mt-6 text-sm text-slate-500">{oversightBusy ? "Loading report…" : "Report unavailable."}</p>}
            </> : activePage === "Privileged accounts" ? <>
              <div className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-[#103d49] via-[#145766] to-[#1d7080] px-6 py-7 text-white shadow-lg shadow-[#123e49]/15 sm:px-8 sm:py-8">
                <div className="pointer-events-none absolute -right-12 -top-28 -z-10 size-80 rounded-full border-[36px] border-white/[0.06]"/><div className="pointer-events-none absolute right-28 top-10 -z-10 size-36 rounded-full bg-cyan-200/10 blur-3xl"/>
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between"><div><div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.16em] text-cyan-100"><ShieldCheck size={14}/> Secure account vault</div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Privileged accounts</h1><p className="mt-2 text-sm text-cyan-50/80">A clear view of the credentials that protect your critical systems.</p></div><button onClick={() => { setAccountTab("Add manually"); setAccountNotice(""); setAccountError(""); }} className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#124b59] shadow-sm transition hover:bg-cyan-50 sm:self-center"><Plus size={17}/> Add account</button></div>
              </div>
              <div role="tablist" aria-label="Account onboarding methods" className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {accountTabs.map((tab) => { const TabIcon = { "Discover accounts": Cloud, "Add manually": KeyRound, "Import from files": Copy, "Import from directory": Users }[tab]; const tabHint = { "Discover accounts": "Explore connected platforms", "Add manually": "Securely add a credential", "Import from files": "Review a credential file", "Import from directory": "Connect an identity source" }[tab]; return <button key={tab} role="tab" aria-selected={accountTab === tab} onClick={() => { setAccountTab(tab); setAccountNotice(""); }} className={`group flex min-h-[72px] items-center gap-3 rounded-xl border p-3 text-left transition ${accountTab === tab ? "border-[#287987] bg-[#eff8f9] shadow-sm ring-1 ring-[#287987]/15" : "border-slate-200 bg-white hover:border-[#9bc8cf] hover:bg-[#f8fcfc]"}`}><span className={`grid size-10 shrink-0 place-items-center rounded-lg ${accountTab === tab ? "bg-[#d8eef0] text-[#155968]" : "bg-slate-100 text-slate-500 group-hover:bg-[#e9f4f5] group-hover:text-[#155968]"}`}><TabIcon size={18}/></span><span><span className={`block text-sm font-semibold ${accountTab === tab ? "text-[#124b59]" : "text-slate-800"}`}>{tab}</span><span className="mt-1 block text-xs text-slate-500">{tabHint}</span></span></button>; })}
              </div>
              {accountTab === "Discover accounts" && <div className="mt-6 grid gap-6 lg:grid-cols-[250px_1fr]">
                <div><h2 className="text-sm font-semibold text-slate-800">Account types</h2><p className="mt-1 text-xs text-slate-500">Browse by system category</p><div className="mt-3 grid gap-2">{Object.keys(accountCategories).map((category) => <button key={category} onClick={() => setAccountCategory(category)} className={`flex items-center justify-between rounded-xl border px-4 py-3.5 text-left transition ${accountCategory === category ? "border-[#4b8f9a] bg-[#eff8f9] text-[#124b59] shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:border-[#b7d7db] hover:bg-[#fbfefe]"}`}><span className="flex items-center gap-3"><span className={`grid size-9 place-items-center rounded-lg ${accountCategory === category ? "bg-[#d9eef0] text-[#155968]" : "bg-slate-100 text-slate-500"}`}>{category === "Cloud applications" ? <Cloud size={17}/> : category === "Databases" ? <Database size={17}/> : category === "Servers" ? <Server size={17}/> : <Boxes size={17}/>}</span><span><span className="block text-sm font-semibold">{category}</span><span className="mt-0.5 block text-xs text-slate-500">{accountCategories[category].length} platforms</span></span></span><ChevronRight size={16} className={accountCategory === category ? "text-[#287987]" : "text-slate-300"}/></button>)}</div></div>
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 bg-slate-50/80 px-5 py-4"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-[#e6f2f4] text-[#155968]">{accountCategory === "Cloud applications" ? <Cloud size={19}/> : accountCategory === "Databases" ? <Database size={19}/> : accountCategory === "Servers" ? <Server size={19}/> : <Boxes size={19}/>}</span><div><h2 className="font-semibold text-slate-900">{accountCategory}</h2><p className="mt-0.5 text-xs text-slate-500">{accountCategories[accountCategory].length} available platforms</p></div></div></div><div className="grid gap-3 p-4 sm:grid-cols-2">{accountCategories[accountCategory].map((platform) => <button key={platform} onClick={() => setAccountNotice(`${platform} selected. Configure a connection to begin discovery.`)} className="group flex min-h-[68px] items-center justify-between rounded-xl border border-slate-200 bg-white px-4 text-left text-sm font-medium text-slate-700 transition hover:border-[#83b8c0] hover:bg-[#f5fbfb] hover:text-[#124b59]">{platform}<span className="grid size-8 place-items-center rounded-lg bg-slate-50 text-slate-400 transition group-hover:bg-[#e2f1f3] group-hover:text-[#155968]"><ChevronRight size={17}/></span></button>)}</div>{accountNotice && <p role="status" className="mx-4 mb-4 rounded-xl border border-[#c7e4e7] bg-[#f0f9fa] p-3 text-sm text-[#155968]">{accountNotice}</p>}</div>
              </div>}
              {accountTab === "Add manually" && <form onSubmit={addManualAccount} className="mt-6 grid max-w-3xl gap-4 rounded-xl border border-slate-200 p-5 sm:grid-cols-2">
                <div className="sm:col-span-2"><h2 className="font-semibold">Add an account</h2><p className="mt-1 text-sm text-slate-500">Choose an account category and platform. Required connection fields update for your selection.</p></div>
                <label className="text-sm font-medium">Account title<input name="title" required maxLength={180} placeholder="Production administrator" className="auth-input mt-2"/></label>
                <label className="text-sm font-medium">Category<select name="category" value={manualCategory} onChange={(event) => { const nextCategory = event.target.value; const nextPlatform = manualPlatformOptions[nextCategory][0]; setManualCategory(nextCategory); setManualPlatform(nextPlatform); setServerConnectionProtocol("ssh"); setServerAuthType("password"); setAccountError(""); setAccountNotice(""); if (nextCategory === "server") loadServerAccounts(); if (nextCategory === "api_credential") loadApiCredentials(); if (nextCategory === "web_account") loadWebAccounts(); if (nextCategory === "cloud_application") loadCloudApplicationAccounts(); }} className="auth-input mt-2"><option value="web_account">Web account</option><option value="api_credential">API credential</option><option value="cloud_application">Cloud application</option><option value="server">Server</option><option value="database">Database</option><option value="network_device">Network device</option></select></label>
                <label className="text-sm font-medium">Platform<select name="platform" value={manualPlatform} onChange={(event) => { const nextPlatform = event.target.value; setManualPlatform(nextPlatform); setServerConnectionProtocol(nextPlatform === "Windows Server" ? "winrm_https" : "ssh"); setServerAuthType("password"); setAccountError(""); setAccountNotice(""); }} className="auth-input mt-2">{manualPlatformOptions[manualCategory].map((platform) => <option key={platform} value={platform}>{platform}</option>)}</select></label>
                {manualCategory === "cloud_application" && <>
                  {(manualPlatform === "Microsoft Entra ID" || manualPlatform === "Azure Key Vault") && <><label className="text-sm font-medium">Tenant ID<input name="tenantId" required placeholder="Tenant UUID or verified domain" className="auth-input mt-2"/></label><label className="text-sm font-medium">Application (client) ID<input name="clientId" required type="text" placeholder="Application client ID" className="auth-input mt-2"/></label><label className="text-sm font-medium sm:col-span-2">Client secret<span className="mt-2 flex"><input name="clientSecret" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" className="auth-input rounded-r-none"/><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide client secret" : "Show client secret"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{!showAccountPassword && <path d="m4 4 16 16"/>}</svg></button></span></label></>}
                  {manualPlatform === "Azure Key Vault" && <label className="text-sm font-medium sm:col-span-2">Key Vault URL<input name="vaultUrl" type="url" required placeholder="https://my-vault.vault.azure.net" className="auth-input mt-2"/></label>}
                  {manualPlatform === "Amazon Web Services (AWS)" && <><label className="text-sm font-medium">AWS region (optional)<input name="region" placeholder="us-east-1 (default)" className="auth-input mt-2"/></label><label className="text-sm font-medium">Access key ID<input name="accessKeyId" required autoComplete="off" className="auth-input mt-2"/></label><label className="text-sm font-medium">Secret access key<span className="mt-2 flex"><input name="secretAccessKey" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" className="auth-input rounded-r-none"/><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide AWS secret key" : "Show AWS secret key"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{!showAccountPassword && <path d="m4 4 16 16"/>}</svg></button></span></label><label className="text-sm font-medium">Session token (optional)<input name="sessionToken" autoComplete="off" className="auth-input mt-2"/></label></>}
                  {manualPlatform === "Google Workspace" && <><label className="text-sm font-medium">Service account email<input name="serviceAccountEmail" type="email" required placeholder="pam-service@project.iam.gserviceaccount.com" className="auth-input mt-2"/></label><label className="text-sm font-medium">Delegated Workspace admin email<input name="delegatedAdminEmail" type="email" required placeholder="admin@example.com" className="auth-input mt-2"/></label><label className="text-sm font-medium sm:col-span-2">Service account private key<textarea name="privateKey" required rows={7} placeholder="Paste the private_key value from the service account JSON" className="auth-input mt-2 font-mono text-xs"/></label></>}
                  <p className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm leading-5 text-blue-900 sm:col-span-2">{manualPlatform === "Amazon Web Services (AWS)" ? "Validation calls AWS STS GetCallerIdentity. Temporary access keys also need their session token." : manualPlatform === "Google Workspace" ? "Google Workspace validation requires domain-wide delegation and Admin SDK Directory read-only access for the delegated admin." : manualPlatform === "Azure Key Vault" ? "Validation checks the vault endpoint. The app registration needs permission to list secrets in this vault." : "Validation requests a Microsoft Graph app-only token. Configure the application permissions and grant tenant admin consent."}</p>
                </>}
                {manualCategory === "web_account" && <label className="text-sm font-medium sm:col-span-2">Website URL<input name="websiteUrl" type="url" required maxLength={2048} placeholder="https://portal.example.com/login" className="auth-input mt-2"/></label>}
                {manualCategory !== "api_credential" && manualCategory !== "web_account" && manualCategory !== "cloud_application" && <label className="text-sm font-medium">{manualCategory === "server" ? "Hostname or IP address" : "Host or endpoint"}<input name="host" required maxLength={253} placeholder={manualCategory === "cloud_application" ? "Tenant URL or endpoint" : "Hostname or IP address"} className="auth-input mt-2"/></label>}
                {manualCategory === "api_credential" && <><label className="text-sm font-medium">Client ID / API key<input name="clientId" required maxLength={512} autoComplete="off" className="auth-input mt-2"/></label><label className="text-sm font-medium">Client secret / API secret<span className="mt-2 flex"><input name="secret" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" className="auth-input rounded-r-none"/><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide API secret" : "Show API secret"} title={showAccountPassword ? "Hide API secret" : "Show API secret"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{!showAccountPassword && <path d="m4 4 16 16"/>}</svg></button></span></label><label className="text-sm font-medium sm:col-span-2">Token URL (optional)<input name="tokenUrl" type="url" maxLength={2048} placeholder="https://identity.example.com/oauth2/token" className="auth-input mt-2"/></label><label className="text-sm font-medium">Scopes (optional)<input name="scopes" placeholder="read:users, write:users" className="auth-input mt-2"/></label><label className="text-sm font-medium">Expires at (optional)<input name="expiresAt" type="datetime-local" className="auth-input mt-2"/></label></>}
                {manualCategory === "server" && <><label className="text-sm font-medium">Account purpose<select name="accountType" defaultValue="privileged" className="auth-input mt-2"><option value="privileged">Privileged administrator</option><option value="service">Service account</option><option value="standard">Standard user</option></select></label>{manualPlatform === "Windows Server" && <label className="text-sm font-medium">Connection protocol<select value={serverConnectionProtocol} onChange={(event) => { setServerConnectionProtocol(event.target.value); setServerAuthType("password"); }} className="auth-input mt-2"><option value="winrm_https">WinRM over HTTPS</option><option value="ssh">OpenSSH</option></select></label>}{(manualPlatform !== "Windows Server" || serverConnectionProtocol === "ssh") && <label className="text-sm font-medium">SSH authentication<select name="authType" value={serverAuthType} onChange={(event) => setServerAuthType(event.target.value)} className="auth-input mt-2"><option value="password">Password</option><option value="ssh_key">SSH private key</option></select></label>}{serverConnectionProtocol === "winrm_https" && manualPlatform === "Windows Server" && <p className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm leading-5 text-blue-900 sm:col-span-2">WinRM uses HTTPS with a verified server certificate. The Windows host must have an HTTPS listener and Basic authentication enabled. Keep unencrypted WinRM disabled.</p>}<label className="text-sm font-medium sm:col-span-2">{serverConnectionProtocol === "winrm_https" ? "WinRM password" : serverAuthType === "ssh_key" ? "SSH private key" : "Server password"}{serverConnectionProtocol === "ssh" && serverAuthType === "ssh_key" ? <textarea name="rawSecret" required rows={6} autoComplete="off" placeholder="Paste the private key, including BEGIN/END lines" className="auth-input mt-2 font-mono text-xs"/> : <span className="mt-2 flex"><input name="rawSecret" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" placeholder={serverConnectionProtocol === "winrm_https" ? "Windows password" : "SSH password"} className="auth-input rounded-r-none"/><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide password" : "Show password"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{!showAccountPassword && <path d="m4 4 16 16"/>}</svg></button></span>}</label>{serverConnectionProtocol === "ssh" && serverAuthType === "ssh_key" && <label className="text-sm font-medium sm:col-span-2">Private key passphrase (optional)<input name="passphrase" type="password" autoComplete="new-password" className="auth-input mt-2"/></label>}</>}
                {manualCategory === "database" && manualPlatform === "Oracle" && <><label className="text-sm font-medium">Oracle service name (optional)<input name="serviceName" maxLength={128} placeholder="FREEPDB1" className="auth-input mt-2"/></label><label className="text-sm font-medium">Database name (optional)<input name="database" maxLength={128} placeholder="Database or PDB name" className="auth-input mt-2"/></label></>}
                {manualCategory === "database" && manualPlatform !== "Oracle" && <label className="text-sm font-medium">{manualPlatform === "MongoDB" ? "Authentication database" : "Database name"}<input name="database" required={manualPlatform === "MongoDB"} maxLength={128} placeholder={manualPlatform === "MongoDB" ? "admin" : "Optional"} className="auth-input mt-2"/></label>}
                {manualCategory !== "api_credential" && manualCategory !== "cloud_application" && <label className="text-sm font-medium">Username<input name="username" required maxLength={254} autoComplete="off" placeholder={manualCategory === "cloud_application" ? "Service account or client ID" : manualCategory === "server" && serverConnectionProtocol === "winrm_https" ? "DOMAIN\\username or SERVER\\username" : manualCategory === "server" ? "SSH username" : "Privileged username"} className="auth-input mt-2"/></label>}
                {manualCategory === "web_account" && <label className="text-sm font-medium">Website password<span className="mt-2 flex"><input name="webPassword" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" className="auth-input rounded-r-none"/><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide website password" : "Show website password"} title={showAccountPassword ? "Hide website password" : "Show website password"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{!showAccountPassword && <path d="m4 4 16 16"/>}</svg></button></span></label>}
                {manualCategory !== "server" && manualCategory !== "api_credential" && manualCategory !== "web_account" && manualCategory !== "cloud_application" && <label className="text-sm font-medium">Password / secret<span className="mt-2 flex"><input name="password" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" placeholder="Account password or secret" className="auth-input rounded-r-none"/><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide password" : "Show password"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600" title={showAccountPassword ? "Hide password" : "Show password"}><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{!showAccountPassword && <path d="m4 4 16 16"/>}</svg></button></span></label>}
                {manualCategory !== "api_credential" && manualCategory !== "web_account" && manualCategory !== "cloud_application" && <label className="text-sm font-medium">{manualCategory === "server" ? serverConnectionProtocol === "winrm_https" ? "WinRM HTTPS port" : "SSH port" : "Port"}<input name="port" type="number" min="1" max="65535" placeholder={manualCategory === "server" ? serverConnectionProtocol === "winrm_https" ? "5986" : "22" : manualCategory === "database" && manualPlatform === "MongoDB" ? "27017" : manualCategory === "database" && manualPlatform === "PostgreSQL" ? "5432" : manualCategory === "database" && manualPlatform === "Microsoft SQL Server" ? "1433" : manualCategory === "database" && manualPlatform === "Oracle" ? "1521" : manualCategory === "database" && manualPlatform === "MySQL" ? "3306" : "Optional"} className="auth-input mt-2"/></label>}
                {manualCategory === "database" && manualPlatform === "MongoDB" && <label className="flex items-center gap-2 text-sm font-medium"><input name="useTls" type="checkbox" className="size-4 accent-emerald-700"/>Use TLS for this MongoDB connection</label>}
                <label className="text-sm font-medium">Environment<select name="environment" className="auth-input mt-2"><option>Production</option><option>Staging</option><option>Development</option></select></label>
                <label className="text-sm font-medium sm:col-span-2">Tags<input name="tags" placeholder="production, critical (comma separated)" className="auth-input mt-2"/></label>
                <label className="text-sm font-medium sm:col-span-2">Notes<textarea name="notes" rows="4" placeholder="Add account details or handling instructions" className="mt-2 block w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-emerald-500 focus:bg-white"/></label>
                {!supportsManualAccountSubmit && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 sm:col-span-2">{manualCategory === "server" ? "Server validation supports Linux and macOS over SSH, and Windows over SSH or WinRM HTTPS." : "Credential validation and saving are not available for this platform yet."}</p>}
                <div className="sm:col-span-2"><button disabled={accountBusy || !supportsManualAccountSubmit} className="rounded-lg bg-[#173b37] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{accountBusy ? (manualCategory === "server" ? "Connecting to server…" : ["api_credential", "web_account"].includes(manualCategory) ? "Saving securely…" : "Checking credentials…") : (manualCategory === "server" ? "Validate and add server" : manualCategory === "api_credential" ? "Save API credential" : manualCategory === "web_account" ? "Save web account" : "Validate and add account")}</button></div>
                {accountNotice && <p role="status" className="sm:col-span-2 text-sm text-emerald-700">{accountNotice}</p>}{accountError && <p role="alert" className="sm:col-span-2 text-sm text-rose-700">{accountError}</p>}
              </form>}
              {accountTab === "Add manually" && manualCategory === "api_credential" && <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200"><div className="border-b border-slate-200 px-4 py-3"><h2 className="font-semibold">API credentials</h2><p className="mt-1 text-sm text-slate-500">Client secrets are encrypted at rest and never shown in this list.</p></div><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Title</th><th className="p-3">Type</th><th className="p-3">Client ID</th><th className="p-3">Environment</th><th className="p-3">Expiry</th><th className="p-3">Status</th></tr></thead><tbody>{apiCredentials.map((credential) => <tr key={credential.id} className="border-t border-slate-100"><td className="p-3">{credential.title}<span className="block text-xs text-slate-500">{credential.tags?.join(", ") || "No tags"}</span></td><td className="p-3">{credential.accountType.replaceAll("_", " ")}</td><td className="p-3">{credential.clientId}</td><td className="p-3">{credential.environment || "—"}</td><td className="p-3">{credential.expiresAt ? new Date(credential.expiresAt).toLocaleDateString() : "Never"}</td><td className="p-3 capitalize">{credential.status}</td></tr>)}</tbody></table>{!apiCredentials.length && <p className="p-4 text-sm text-slate-500">No API credentials saved yet.</p>}</div>}
              {accountTab === "Add manually" && manualCategory === "cloud_application" && <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200"><div className="border-b border-slate-200 px-4 py-3"><h2 className="font-semibold">Cloud application accounts</h2><p className="mt-1 text-sm text-slate-500">Credentials are validated with the provider before saving. Secret values are encrypted and never returned.</p></div><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Title</th><th className="p-3">Provider</th><th className="p-3">Account details</th><th className="p-3">Environment</th><th className="p-3">Validated</th><th className="p-3">Status</th></tr></thead><tbody>{cloudApplicationAccounts.map((account) => <tr key={account.id} className="border-t border-slate-100"><td className="p-3">{account.title}<span className="block text-xs text-slate-500">{account.tags?.join(", ") || "No tags"}</span></td><td className="p-3">{{ microsoft_entra: "Microsoft Entra ID", aws: "Amazon Web Services (AWS)", google_workspace: "Google Workspace", azure_key_vault: "Azure Key Vault" }[account.provider] || account.provider}</td><td className="p-3">{account.configuration.clientId || account.configuration.accessKeyId || account.configuration.serviceAccountEmail || account.configuration.vaultUrl}</td><td className="p-3">{account.environment || "—"}</td><td className="p-3">{new Date(account.validatedAt).toLocaleString()}</td><td className="p-3 capitalize">{account.status}</td></tr>)}</tbody></table>{!cloudApplicationAccounts.length && <p className="p-4 text-sm text-slate-500">No cloud application accounts saved yet.</p>}</div>}
              {accountTab === "Add manually" && manualCategory === "web_account" && <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200"><div className="border-b border-slate-200 px-4 py-3"><h2 className="font-semibold">Web accounts</h2><p className="mt-1 text-sm text-slate-500">Website passwords are encrypted and never shown in this list.</p></div><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Title</th><th className="p-3">Website</th><th className="p-3">Username</th><th className="p-3">Environment</th><th className="p-3">Tags</th><th className="p-3">Status</th></tr></thead><tbody>{webAccounts.map((account) => <tr key={account.id} className="border-t border-slate-100"><td className="p-3">{account.title}</td><td className="p-3">{account.websiteUrl}</td><td className="p-3">{account.username}</td><td className="p-3">{account.environment || "—"}</td><td className="p-3">{account.tags?.join(", ") || "—"}</td><td className="p-3 capitalize">{account.status}</td></tr>)}</tbody></table>{!webAccounts.length && <p className="p-4 text-sm text-slate-500">No web accounts saved yet.</p>}</div>}
              {accountTab === "Add manually" && manualCategory === "server" && <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200"><div className="border-b border-slate-200 px-4 py-3"><h2 className="font-semibold">Server accounts</h2><p className="mt-1 text-sm text-slate-500">Validated SSH or WinRM endpoints and account metadata. Credentials are never returned here.</p></div><table className="w-full min-w-[1000px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Server</th><th className="p-3">OS</th><th className="p-3">Protocol</th><th className="p-3">Host / port</th><th className="p-3">Username</th><th className="p-3">Purpose</th><th className="p-3">Auth</th><th className="p-3">Environment</th><th className="p-3">Status</th></tr></thead><tbody>{serverAccounts.map((account) => <tr key={account.id} className="border-t border-slate-100"><td className="p-3">{account.title}<span className="block text-xs text-slate-500">{account.tags?.join(", ") || "No tags"}</span></td><td className="p-3 uppercase">{account.osType}</td><td className="p-3">{account.connectionProtocol === "winrm_https" ? "WinRM HTTPS" : "SSH"}</td><td className="p-3">{account.host}:{account.port}</td><td className="p-3">{account.username}</td><td className="p-3 capitalize">{account.accountType}</td><td className="p-3">{account.authType === "ssh_key" ? "SSH key" : "Password"}</td><td className="p-3">{account.environment || "—"}</td><td className="p-3 capitalize">{account.status}</td></tr>)}</tbody></table>{!serverAccounts.length && <p className="p-4 text-sm text-slate-500">No server accounts saved yet.</p>}</div>}
              {accountTab === "Import from files" && <div className="mt-6 max-w-3xl rounded-xl border border-slate-200 p-5"><h2 className="font-semibold">Import accounts from a file</h2><p className="mt-1 text-sm text-slate-500">Upload a CSV or XLSX file with account names, platform, host and username.</p><label className="mt-5 flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 text-center hover:border-emerald-400"><span className="text-sm font-medium">{accountFile?.name || "Choose a file or drop it here"}</span><span className="mt-1 text-xs text-slate-500">CSV or XLSX · up to 10 MB</span><input type="file" accept=".csv,.xlsx,.xls" className="sr-only" onChange={(event) => { setAccountFile(event.target.files?.[0] || null); setAccountNotice(""); }}/></label><div className="mt-4 flex flex-wrap items-center gap-3"><button disabled={!accountFile} onClick={() => setAccountNotice(`${accountFile?.name} is ready to review. File import will be available when the PAM account service is connected.`)} className="rounded-lg bg-[#173b37] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Review import</button><span className="text-xs text-slate-500">Map columns and review rows before importing.</span></div>{accountNotice && <p role="status" className="mt-4 text-sm text-emerald-800">{accountNotice}</p>}</div>}
              {accountTab === "Import from directory" && <form onSubmit={(event) => { event.preventDefault(); setAccountNotice(`${directoryType} connection details saved. Validate and discover accounts when the directory connector is available.`); }} className="mt-6 max-w-3xl rounded-xl border border-slate-200 p-5"><h2 className="font-semibold">Connect a directory</h2><p className="mt-1 text-sm text-slate-500">Connect an identity directory to discover managed users, service accounts and endpoints.</p><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Directory type<select value={directoryType} onChange={(event) => setDirectoryType(event.target.value)} className="auth-input mt-2"><option>Active Directory</option><option>LDAP</option><option>Microsoft Entra ID</option></select></label><label className="text-sm font-medium">Directory name<input required placeholder="Corporate directory" className="auth-input mt-2"/></label><label className="text-sm font-medium sm:col-span-2">Server or tenant URL<input required placeholder="ldaps://directory.example.com or tenant ID" className="auth-input mt-2"/></label><label className="text-sm font-medium">Bind account / client ID<input required autoComplete="off" className="auth-input mt-2"/></label><label className="text-sm font-medium">Password / client secret<input required type="password" autoComplete="new-password" className="auth-input mt-2"/></label><label className="text-sm font-medium sm:col-span-2">Base DN or directory scope<input placeholder="DC=example,DC=com" className="auth-input mt-2"/></label></div><button className="mt-4 rounded-lg bg-[#173b37] px-4 py-2.5 text-sm font-semibold text-white">Save directory</button>{accountNotice && <p role="status" className="mt-4 text-sm text-emerald-800">{accountNotice}</p>}</form>}
            </> : activePage === "Security settings" ? <>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">Two-factor authentication is required for administrator access. Select your method during first-time enrollment.</p>
              <div className={`mt-6 rounded-xl border p-4 ${adminProfile?.mfaEnabled ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}><p className={`font-semibold ${adminProfile?.mfaEnabled ? "text-emerald-800" : "text-amber-800"}`}>{adminProfile?.mfaEnabled ? "Two-factor authentication enabled" : "Two-factor enrollment required"}</p><p className="mt-1 text-sm text-slate-600">Current method: {adminProfile?.mfaMethod === "email" ? "Email code" : adminProfile?.mfaMethod === "microsoft_authenticator" ? "Microsoft Authenticator" : "Google Authenticator"}.</p></div>
              {mfaAction === "idle" && adminProfile?.totpEnabled && <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <form onSubmit={beginMfaReset} className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Switch authenticator app</h2><p className="mt-1 text-sm text-slate-500">Verify with your currently enrolled authenticator code or a recovery code. Scan the replacement QR into Google Authenticator, Microsoft Authenticator, or both before confirming. Existing sessions will be signed out.</p><label className="mt-4 block text-sm font-medium">Authenticator app<select value={replacementMfaMethod} onChange={(event) => setReplacementMfaMethod(event.target.value)} className="auth-input mt-2"><option value="google_authenticator">Google Authenticator (or both apps)</option><option value="microsoft_authenticator">Microsoft Authenticator (or both apps)</option></select></label><label className="mt-4 block text-sm font-medium">Current authenticator or recovery code<input required value={mfaCode} onChange={(event) => setMfaCode(event.target.value.replace(/[^a-fA-F0-9-]/g, "").slice(0, 35))} className="auth-input mt-2" autoComplete="one-time-code"/></label><button disabled={mfaBusy} className="mt-4 rounded-lg bg-[#173b37] px-4 py-2.5 text-sm font-semibold text-white">{mfaBusy ? "Starting…" : "Show new QR code"}</button></form>
                <form onSubmit={regenerateMfaRecoveryCodes} className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Regenerate recovery codes</h2><p className="mt-1 text-sm text-slate-500">Confirm with a fresh authenticator code. This invalidates every previous recovery code.</p><label className="mt-4 block text-sm font-medium">Current 6-digit code<input required inputMode="numeric" maxLength={6} value={mfaCode} onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6))} className="auth-input mt-2 text-center tracking-[.35em]"/></label><button disabled={mfaBusy} className="mt-4 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">{mfaBusy ? "Regenerating…" : "Regenerate recovery codes"}</button></form>
              </div>}
              {mfaAction === "idle" && adminProfile?.mfaMethod === "email" && <p className="mt-5 text-sm text-slate-500">Email verification codes are sent to your registered email address.</p>}
              {mfaAction === "enroll" && mfaEnrollment && <form onSubmit={confirmMfaReset} className="mt-6 max-w-md rounded-xl border border-slate-200 p-4"><p className="font-semibold">Scan replacement authenticator</p><p className="mt-1 text-sm text-slate-500">Add this QR to each authenticator app you want to use. Then verify using a code from either one.</p><img src={mfaEnrollment.qrCodeDataUrl} alt="Replacement authenticator QR code" className="mx-auto my-4 h-48 w-48 bg-white p-2"/><p className="text-xs text-slate-500">Manual setup key</p><code className="mt-1 block break-all rounded bg-slate-50 p-2 text-xs">{mfaEnrollment.secret}</code><label className="mt-4 block text-sm font-medium">Current 6-digit code<input required inputMode="numeric" maxLength={6} value={mfaCode} onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6))} className="auth-input mt-2 text-center tracking-[.35em]"/></label><button disabled={mfaBusy} className="mt-4 rounded-lg bg-[#173b37] px-4 py-2.5 text-sm font-semibold text-white">{mfaBusy ? "Verifying…" : "Verify replacement"}</button></form>}
              {mfaAction === "recovery" && <div className="mt-6 max-w-lg rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Save these one-time recovery codes</h2><p className="mt-1 text-sm text-amber-700">Shown once only. Previous codes have been invalidated.</p><div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 font-mono text-xs">{freshRecoveryCodes.map((item) => <code key={item} className="rounded bg-white p-2 text-center">{item}</code>)}</div><button type="button" onClick={() => navigator.clipboard?.writeText(freshRecoveryCodes.join("\n")).then(() => setMfaMessage("Recovery codes copied."), () => setMfaError("Could not copy codes. Please copy them manually."))} className="mt-4 flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"><Copy size={15}/>Copy codes</button><button type="button" onClick={finishRecoveryCodes} className="mt-3 rounded-lg bg-[#173b37] px-4 py-2.5 text-sm font-semibold text-white">I saved the codes</button></div>}
              {mfaMessage && <p role="status" className="mt-4 text-sm text-emerald-700">{mfaMessage}</p>}{mfaError && <p role="alert" className="mt-4 text-sm text-rose-700">{mfaError}</p>}
            </> : <>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">This area is under development. PAM records will appear here when the feature is connected to the backend.</p>
              <div className="mt-7 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">No data available.</div>
            </>}
          </div>
          <footer className="mt-6 text-xs text-slate-400">{appConfig.name} · Development</footer>
        </section>
      </main>
    </div>
  );
}
