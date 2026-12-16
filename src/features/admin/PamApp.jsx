import { networkDevicePlatforms } from "../accounts/networkDevicePlatforms";
import TrustedCaField from "../accounts/components/TrustedCaField";
import MssqlTlsFields from "../accounts/components/MssqlTlsFields";
import SshHostKeyField from "../accounts/components/SshHostKeyField";
import AccountMetadataDialog from "../accounts/AccountMetadataDialog";
import SshHostKeyEditor from "../accounts/SshHostKeyEditor";
import { Modal } from "../user-management/UserImportDialogs";
import PostgresTlsEditor, { DatabaseCaEditor, PostgresTlsFields, readPostgresTls } from "../accounts/PostgresTlsEditor";
import AgentNavigation from '../agents/AgentNavigation';
import SmartGroupNavigation from '../smart-groups/SmartGroupNavigation';
import { roleLabels } from '../../shared/config/roles';
import { lazy, Suspense, useEffect, useState } from "react";
import { pagePath, userPaths, accountPaths, isPlatformPage, platformRedirect } from "../../app/routing/routes.mjs";
import { useBrowserRoute, navigateBrowser } from "../../app/routing/useBrowserRoute";
import ProductBrand from "../../shared/ui/ProductBrand";
import AccountMenu from "../../shared/ui/AccountMenu";
import SolutionFooter from "../../shared/ui/SolutionFooter";
import { adminAuthApi } from "../auth/adminAuthApi";
import AccountBulkImport from "../accounts/AccountBulkImport";
import DirectoryIntegration from "../identity-providers/DirectoryIntegration";
import AccountDirectoryImport from "../accounts/AccountDirectoryImport";
import AdminUsers from "../user-management/AdminUsers";
import AdminWorkspace from "./AdminWorkspace";
import PlatformNavigation from "../platform-admin/PlatformNavigation";
import { PlatformAudit, PlatformReports } from "../platform-admin/PlatformOversight";
import UserDashboard from "../user-management/UserDashboard";
import AssetActivity from "../connections/AssetActivity";
import CommandActivity from "../sessions/CommandActivity";
const SmartGroupsWorkspace = lazy(() => import('../smart-groups/SmartGroupsWorkspace'));
const PamOverview = lazy(() => import("./PamOverview"));
const PlatformDashboard = lazy(() => import("../platform-admin/PlatformDashboard"));
const TenantDetail = lazy(() => import("../platform-admin/TenantDetail"));
const PlatformTenants = lazy(() => import("../platform-admin/PlatformDashboard").then(module => ({ default: module.PlatformTenants })));
const VaultSecurity = lazy(() => import("../vault/VaultSecurity"));
import DashboardRows from "../../shared/ui/DashboardRows";
import AccountOverview from "../accounts/AccountOverview";
import ConnectionNavigation from "../connections/ConnectionNavigation";
const MongoConsole = lazy(() => import("../connections/consoles/MongoConsole"));
const SqlConsole = lazy(() => import("../connections/consoles/SqlConsole"));
const MysqlConsole = lazy(() => import("../connections/consoles/MysqlConsole"));
import SessionEvidence from "../audit/SessionEvidence";
const ConnectionsWorkspace = lazy(() => import("../connections/ConnectionsWorkspace"));
import { Activity, BarChart3, Boxes, Cable, ChevronRight, Copy, Download, Eye, EyeOff, Grid2X2, KeyRound, LayoutDashboard, Pencil, Plus, RefreshCw, ScrollText, Search, Settings, ShieldAlert, ShieldCheck, Trash2, Upload, UserRoundCog, Users } from "lucide-react";

const Agents = lazy(() => import('../agents/Agents'));
const topNavigation = ["Dashboard", "Account", "Users", "Smart Group", "Agents", "Connections", "Vendors", "Audit", "Report", "Admins"];
const topIcons = { Dashboard: LayoutDashboard, Account: KeyRound, Users, "Smart Group": Boxes, Agents: KeyRound, Connections: Cable,
  Vendors: Users, Audit: ScrollText, Report: BarChart3, Admins: UserRoundCog };
const evidenceIcons = { "Audit logs": ScrollText, Reports: BarChart3 };
const dashboardNavigation = ["Dashboard", "PAM", "Risk Analysis", "EPM"];
const dashboardIcons = {
  Dashboard: LayoutDashboard,
  PAM: ShieldCheck,
  "Risk Analysis": ShieldAlert,
  EPM: Grid2X2,
};

const topPageMap = {
  Account: "Privileged accounts",
  Users: "Users & groups",
  "Smart Group": "Smart Group",
  Connections: "Integrations",
  Vendors: "Organizations",
  Audit: "Audit logs",
  Report: "Reports",
  Admins: "Admin onboarding",
};

export default function PamApp({ onSignOut, adminProfile, accessToken }) {
  const initialAdminForm = { displayName: "", email: "", password: "", jobTitle: "", adminPhone: "", organization: { name: "", legalName: "", domain: "", industry: "", employeeRange: "", website: "", phone: "", addressLine1: "", city: "", region: "", postalCode: "", country: "", timeZone: "", compliance: [], identityProvider: "", deploymentModel: "cloud", subscriptionPlan: "trial", licenseSeats: 10 } };
  const route = useBrowserRoute();
  const isSuperAdmin = adminProfile?.role === "super_admin";
  const restrictedPath = isSuperAdmin ? platformRedirect(route) : null;
  const activePage = restrictedPath ? "Dashboard" : route.page;
  const setActivePage = page => navigateBrowser(pagePath(page));
  const activeTop = restrictedPath ? "Dashboard" : route.top;
  const [mfaAction, setMfaAction] = useState("idle");
  const [replacementMfaMethod, setReplacementMfaMethod] = useState(null);
  const selectedMfaMethod = replacementMfaMethod ?? (
    adminProfile?.mfaMethod === "microsoft_authenticator" ? "microsoft_authenticator" : "google_authenticator"
  );
  const [mfaCode, setMfaCode] = useState("");
  const [recoveryVerificationCode, setRecoveryVerificationCode] = useState("");
  const [mfaEnrollment, setMfaEnrollment] = useState(null);
  const [freshRecoveryCodes, setFreshRecoveryCodes] = useState([]);
  const [resetInProgress, setResetInProgress] = useState(false);
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaError, setMfaError] = useState("");
  const [mfaMessage, setMfaMessage] = useState("");
  const [admins, setAdmins] = useState(null);
  const [organizations, setOrganizations] = useState([]);
  const [adminForm, setAdminForm] = useState(initialAdminForm);
  const [showTemporaryPassword, setShowTemporaryPassword] = useState(false);
  const [onboardingError, setOnboardingError] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminNotice, setAdminNotice] = useState("");
  const [adminError, setAdminError] = useState("");
  const [auditEvents, setAuditEvents] = useState([]);
  const [platformReport, setPlatformReport] = useState(null);
  const [oversightBusy, setOversightBusy] = useState(false);
  const [oversightError, setOversightError] = useState("");
  const [importOrganizationId, setImportOrganizationId] = useState("");
  const [importFile, setImportFile] = useState(null);
  const [importDraft, setImportDraft] = useState(null);
  const [importJobs, setImportJobs] = useState([]);
  const [importMappingTemplates, setImportMappingTemplates] = useState([]);
  const [importTemplateName, setImportTemplateName] = useState("");
  const [importValidation, setImportValidation] = useState(null);
  const [importJob, setImportJob] = useState(null);
  const [importStrategy, setImportStrategy] = useState("skip");
  const [importConfirmed, setImportConfirmed] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState("");
  const [importNotice, setImportNotice] = useState("");
  const accountTab = route.accountTab;
  const setAccountTab = tab => navigateBrowser(accountPaths[tab] || accountPaths["Discover accounts"]);
  const [accountCategoryFilter, setAccountCategoryFilter] = useState("All accounts");
  const [accountUserFilter, setAccountUserFilter] = useState("All users");
  const [accountSearch, setAccountSearch] = useState("");
  const [accountCategory, setAccountCategory] = useState("Cloud applications");
  const [editingAccount, setEditingAccount] = useState(null);
  const [deletingAccount, setDeletingAccount] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [accountNotice, setAccountNotice] = useState("");
  const [accountError, setAccountError] = useState("");
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountInventoryLoading, setAccountInventoryLoading] = useState(true);
  const [serverAccounts, setServerAccounts] = useState([]);
  const [databaseAccounts, setDatabaseAccounts] = useState([]);
  const editingServer = editingAccount?.kind === "server" ? serverAccounts.find(account => account.id === editingAccount.accountId) : null;
  const editingDatabase = editingAccount?.kind === "database" ? databaseAccounts.find(account => account.id === editingAccount.accountId) : null;
  const [apiCredentials, setApiCredentials] = useState([]);
  const [webAccounts, setWebAccounts] = useState([]);
  const [cloudApplicationAccounts, setCloudApplicationAccounts] = useState([]);
  const [serverAuthType, setServerAuthType] = useState("password");
  const [serverConnectionProtocol, setServerConnectionProtocol] = useState("ssh");
  const [manualCategory, setManualCategory] = useState("database");
  const [manualPlatform, setManualPlatform] = useState("MySQL");
  const [showAccountPassword, setShowAccountPassword] = useState(false);
  const accountCategories = {
    "Cloud applications": ["Microsoft Azure", "Amazon Web Services (AWS)", "Google Cloud Platform", "Microsoft 365", "Salesforce"],
    Servers: ["Windows", "Linux", "macOS", "Workgroup"],
    Databases: ["PostgreSQL", "Microsoft SQL Server", "Oracle", "MySQL", "MongoDB"],
    "Network devices": Object.values(networkDevicePlatforms),
  };
  const manualPlatformOptions = {
    web_account: ["Website login"],
    api_credential: ["OAuth client", "API key", "Service account", "Other API credential"],
    cloud_application: ["Microsoft Entra ID", "Amazon Web Services (AWS)", "Google Workspace", "Azure Key Vault"],
    server: ["Linux", "macOS", "Windows Server"],
    database: ["PostgreSQL", "Microsoft SQL Server", "Oracle", "MySQL", "MongoDB"],
    network_device: Object.values(networkDevicePlatforms),
  };
  const isNetworkDevice = manualCategory === "network_device";
  const isSshAccountForm = manualCategory === "server" || isNetworkDevice;
  const supportsManualAccountSubmit = ["api_credential", "web_account", "cloud_application", "network_device"].includes(manualCategory) || (manualCategory === "database" && ["MySQL", "MongoDB", "PostgreSQL", "Microsoft SQL Server", "Oracle"].includes(manualPlatform)) || (manualCategory === "server" && ["Linux", "macOS", "Windows Server"].includes(manualPlatform));
  const accountTabs = ["Discover accounts", "Add manually", "Import from files", "Import from directory"];
  const displayName = adminProfile?.displayName || adminProfile?.email || "Administrator";
  const companyName = isSuperAdmin ? "Kubernesis Technologies" : adminProfile?.organization?.name;
  const PageIcon = evidenceIcons[activePage] || Settings;
  useEffect(() => {
    if (restrictedPath) navigateBrowser(restrictedPath, { replace: true });
  }, [restrictedPath, route.page]);

  const navigateTo = (page, top = "Dashboard", usersTab = "All users", anchor) => {
    if (isSuperAdmin && !isPlatformPage(page)) return;
    navigateBrowser(page === "Users & groups" ? userPaths[usersTab] || "/users" : page === "Privileged accounts" && window.location.pathname.startsWith("/accounts") ? window.location.pathname : pagePath(page) + (anchor ? "#" + anchor : ""));

  };
  useEffect(() => {
    const page = activePage;
    if (page === "Admin onboarding" && isSuperAdmin) loadAdmins();
    if (page === "Bulk admin import" && isSuperAdmin) { loadOrganizations(); loadImports(); }
    if (page === "Organizations" && !isSuperAdmin) loadOrganizations();
    if (page === "Admin audit" && isSuperAdmin) loadPlatformAudit();
    if (page === "Reports" && isSuperAdmin) loadPlatformReport();
    if (page === "Privileged accounts") refreshAccountLists();
  }, [activePage, accessToken, isSuperAdmin]);
  async function loadServerAccounts() {
    try {
      const result = await adminAuthApi.listServerAccounts(accessToken);
      setServerAccounts(result.accounts || []);
    } catch (cause) {
      setAccountError(cause.message || "Unable to load server accounts.");
    }
  }
  async function loadDatabaseAccounts() {
    try {
      const result = await adminAuthApi.listDatabaseAccounts(accessToken);
      setDatabaseAccounts(result.accounts || []);
    } catch (cause) {
      setAccountError(cause.message || "Unable to load database accounts.");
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
  function refreshAccountLists() {
    setAccountInventoryLoading(true); setAccountError("");
    return Promise.all([loadDatabaseAccounts(), loadServerAccounts(), loadApiCredentials(), loadWebAccounts(), loadCloudApplicationAccounts()]).finally(() => setAccountInventoryLoading(false));
  }
  async function deleteSavedAccount() {
    if (!deletingAccount || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      const result = await adminAuthApi.deleteAccount(accessToken, deletingAccount.kind, deletingAccount.accountId);
      const updateAccounts = {
        database: setDatabaseAccounts, server: setServerAccounts, api: setApiCredentials,
        web: setWebAccounts, cloud: setCloudApplicationAccounts,
      }[deletingAccount.kind];
      updateAccounts(accounts => accounts.filter(account => account.id !== deletingAccount.accountId));
      setDeletingAccount(null);
      await refreshAccountLists();
      setAccountNotice(result.sessionCleanupPending ? "Account deleted. Some sessions are still closing." : "Account deleted.");
    } catch (cause) {
      setDeleteError(cause.message || "Unable to delete the account.");
    } finally {
      setDeleteBusy(false);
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
      if (isSshAccountForm) {
        const connectionProtocol = manualPlatform === "Windows Server" ? serverConnectionProtocol : "ssh";
        const authType = connectionProtocol === "winrm_https" ? "password" : String(values.get("authType") || "password");
        const osType = isNetworkDevice
          ? Object.keys(networkDevicePlatforms).find(code => networkDevicePlatforms[code] === manualPlatform)
          : manualPlatform === "Windows Server" ? "windows" : manualPlatform.toLowerCase();
        const saveAccount = isNetworkDevice ? adminAuthApi.addNetworkDeviceAccount : adminAuthApi.addServerAccount;
        const result = await saveAccount(accessToken, {
          title: values.get("title"),
          osType,
          connectionProtocol,
          host: values.get("host"),
          port: values.get("port") || (connectionProtocol === "winrm_https" ? 5986 : 22),
          username: values.get("username"),
          accountType: values.get("accountType"),
          authType,
          rawSecret: values.get("rawSecret"),
          sshHostPublicKey: (osType === "linux" || isNetworkDevice) ? values.get("sshHostPublicKey") : undefined,
          passphrase: authType === "ssh_key" ? values.get("passphrase") || "" : undefined,
          environment: values.get("environment"),
          tags,
          notes: values.get("notes"),
        });
        if (result.account) setServerAccounts((current) => [result.account, ...current]);
        form.reset();
        setServerAuthType("password");
        setServerConnectionProtocol("ssh");
        setAccountNotice(`${manualPlatform} credentials validated, disconnected, and saved.`);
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
        environment: values.get("environment"),
        tags,
        notes: values.get("notes"),
      };
      if (["MySQL", "MongoDB", "Microsoft SQL Server"].includes(manualPlatform)) {
        details.trustedCa = values.get("trustedCa")?.trim() || undefined;
      }
      if (manualPlatform === "Microsoft SQL Server") {
        details.tlsVerificationMode = values.get("tlsVerificationMode");
      }
      if (manualPlatform === "MongoDB") {
        details.useTls = values.get("useTls") === "on";
        await adminAuthApi.addMongoAccountCredentials(accessToken, details);
      } else if (manualPlatform === "PostgreSQL") {
        await adminAuthApi.addPostgresAccountCredentials(accessToken, {
          ...details,
          postgresTls: readPostgresTls(values),
          postgresPlaintextReason: values.get("postgresPlaintextReason")?.trim() || undefined,
        });
      } else if (manualPlatform === "Microsoft SQL Server") {
        await adminAuthApi.addMssqlAccountCredentials(accessToken, details);
      } else if (manualPlatform === "Oracle") {
        await adminAuthApi.addOracleAccountCredentials(accessToken, details);
      } else {
        await adminAuthApi.addAccountCredentials(accessToken, details);
      }
      await loadDatabaseAccounts();
      form.reset();
      setAccountNotice(`${manualPlatform} account validated and added.`);
    } catch (cause) {
      setAccountError(cause.message || "Unable to add the account.");
    } finally {
      setAccountBusy(false);
    }
  }

  async function beginMfaReset(event) {
    event.preventDefault(); setMfaBusy(true); setMfaError(""); setMfaMessage("");
    try {
      const result = await adminAuthApi.resetTotp(accessToken, mfaCode, selectedMfaMethod);
      setMfaEnrollment({ ...result, token: result.enrollmentToken }); setResetInProgress(true); setMfaCode(""); setMfaAction("enroll");
      setMfaMessage("Scan the new QR code, then verify a code from the replacement authenticator.");
    } catch (cause) { setMfaError(cause.message || "Unable to start authenticator reset."); }
    finally { setMfaBusy(false); }
  }

  async function confirmMfaReset(event) {
    event.preventDefault(); setMfaBusy(true); setMfaError("");
    try {
      const result = await adminAuthApi.confirmTotpEnrollment(mfaEnrollment.token, mfaEnrollment.method, mfaCode);
      setFreshRecoveryCodes(result.recoveryCodes || []); setRecoveryVerificationCode(""); setMfaAction("recovery");
      setMfaMessage("Authenticator replaced. Save these new recovery codes; previous codes are invalid.");
    } catch (cause) { setMfaError(cause.message || "Unable to verify the replacement authenticator."); }
    finally { setMfaBusy(false); }
  }

  async function regenerateMfaRecoveryCodes(event) {
    event.preventDefault(); setMfaBusy(true); setMfaError(""); setMfaMessage("");
    try {
      const result = await adminAuthApi.regenerateRecoveryCodes(accessToken, recoveryVerificationCode);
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

  async function loadImports() {
    try { const result = await adminAuthApi.listAdminImports(accessToken); setImportJobs(result.jobs || []); }
    catch (cause) { setImportError(cause.message || "Could not load import history."); }
  }

  useEffect(() => {
    if (!isSuperAdmin || activePage !== "Bulk admin import" || !importOrganizationId) return;
    const request = new AbortController();
    adminAuthApi.listAdminImportMappings(accessToken, importOrganizationId, request.signal)
      .then(result => { if (!request.signal.aborted) setImportMappingTemplates(result.templates || []); })
      .catch(error => { if (!request.signal.aborted) setImportError(error.message || "Could not load mapping templates."); });
    return () => request.abort();
  }, [accessToken, activePage, importOrganizationId, isSuperAdmin]);

  function applyImportTemplate(template) {
    if (!importDraft || !template) return;
    const normalize = (value) => String(value || "").trim().toLowerCase().replace(/[\s_-]+/g, "").replace(/[^a-z0-9]/g, "");
    const mapping = {};
    for (const field of ["email", "displayName", "jobTitle", "phone", "role"]) {
      const header = template.mapping[field];
      mapping[field] = header == null ? null : importDraft.headers.findIndex((value) => normalize(value) === normalize(header));
      if (mapping[field] < 0) mapping[field] = null;
    }
    setImportDraft((current) => ({ ...current, suggestions: { ...current.suggestions, mapping }, preview: [] }));
    setImportValidation(null);
    setImportConfirmed(false);
  }

  useEffect(() => {
    if (!importJob?.id || !["queued", "running"].includes(importJob.status)) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const result = await adminAuthApi.getAdminImport(accessToken, importJob.id);
        if (active) { setImportJob(result.job); loadImports(); }
      } catch (error) { if (active) setImportError(error.message); }
    };
    const timer = window.setInterval(refresh, 2500);
    refresh();
    return () => { active = false; window.clearInterval(timer); };
  }, [accessToken, importJob?.id, importJob?.status]);

  async function createAdmin(event) {
    event.preventDefault(); setAdminBusy(true); setOnboardingError(""); setAdminNotice(""); setShowTemporaryPassword(false);
    try {
      const result = await adminAuthApi.createAdmin(accessToken, adminForm);
      setAdmins((current) => [result.admin, ...(current ?? [])]);
      if (result.organization) setOrganizations((current) => [{ ...result.organization, admins: [result.admin] }, ...current]);
      setAdminForm(initialAdminForm);
      setAdminNotice("Organization onboarded. Share the adminâ€™s temporary password securely; they must enroll an authenticator at first sign-in.");
    } catch (cause) { setOnboardingError(cause.message || "Could not submit tenant onboarding."); }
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

  const accountRows = [
    ...databaseAccounts.map((account) => ({ id: `database-${account.id}`, kind: "database", accountId: account.id, notes: account.notes, category: "Database", title: account.title, user: account.username, platform: account.platform, endpoint: `${account.host}${account.port ? `:${account.port}` : ""}`, environment: account.environment, status: account.status, createdAt: account.createdAt, tags: account.tags || [] })),
    ...serverAccounts.map((account) => ({ id: `server-${account.id}`, kind: "server", accountId: account.id, notes: account.notes, category: Object.hasOwn(networkDevicePlatforms, account.osType) ? "Network device" : "Server", title: account.title, user: account.username, platform: networkDevicePlatforms[account.osType] || account.osType, endpoint: `${account.host}${account.port ? `:${account.port}` : ""}`, environment: account.environment, status: account.status, createdAt: account.createdAt, tags: account.tags || [] })),
    ...apiCredentials.map((account) => ({ id: `api-${account.id}`, kind: "api", accountId: account.id, notes: account.notes, category: "API credential", title: account.title, user: account.clientId, platform: account.accountType?.replaceAll("_", " "), endpoint: account.tokenUrl || "—", environment: account.environment, status: account.status, createdAt: account.createdAt, tags: account.tags || [] })),
    ...webAccounts.map((account) => ({ id: `web-${account.id}`, kind: "web", accountId: account.id, notes: account.notes, category: "Web account", title: account.title, user: account.username, platform: "Website login", endpoint: account.websiteUrl, environment: account.environment, status: account.status, createdAt: account.createdAt, tags: account.tags || [] })),
    ...cloudApplicationAccounts.map((account) => ({ id: `cloud-${account.id}`, kind: "cloud", accountId: account.id, notes: account.notes, category: "Cloud application", title: account.title, user: account.configuration?.serviceAccountEmail || account.configuration?.clientId || account.configuration?.delegatedAdminEmail || "—", platform: account.provider?.replaceAll("_", " "), endpoint: account.configuration?.vaultUrl || account.provider?.replaceAll("_", " "), environment: account.environment, status: account.status, createdAt: account.createdAt, tags: account.tags || [] })),
  ];
  function openAccountInventory(category) {
    setAccountCategoryFilter(category); setAccountUserFilter("All users"); setAccountSearch("");
    setAccountTab("Discover accounts");
    window.requestAnimationFrame(() => document.getElementById("account-inventory")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  }
  const accountCategoryOptions = ["All accounts", "Database", "Server", "Network device", "API credential", "Web account", "Cloud application"];
  const countByCategory = Object.fromEntries(accountCategoryOptions.slice(1).map((category) => [category, accountRows.filter((account) => account.category === category).length]));
  const accountUsers = [...new Set(accountRows.map((account) => account.user).filter((user) => user && user !== "—"))].sort((a, b) => a.localeCompare(b));
  const normalizedAccountSearch = accountSearch.trim().toLowerCase();
  const visibleAccounts = accountRows.filter((account) => {
    const matchesCategory = accountCategoryFilter === "All accounts" || account.category === accountCategoryFilter;
    const matchesUser = accountUserFilter === "All users" || account.user === accountUserFilter;
    const searchContent = [account.title, account.user, account.platform, account.endpoint, account.environment, ...account.tags].join(" ").toLowerCase();
    return matchesCategory && matchesUser && (!normalizedAccountSearch || searchContent.includes(normalizedAccountSearch));
  });
  const accountTotal = accountRows.length;
  const activeAccountCount = accountRows.filter((account) => account.status === "active").length;
  const attentionAccountCount = accountRows.filter((account) => account.status !== "active").length;
  const recentAccounts = [...accountRows].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()).slice(0, 5);

  useEffect(() => {
    if (activePage !== "Dashboard") return;
    if (!isSuperAdmin) refreshAccountLists();
  }, [activePage, isSuperAdmin]);


  return (
    <div className={`pam-workspace min-h-screen bg-slate-100 text-slate-800 ${isSuperAdmin ? "platform-workspace" : ""}`}>
      <a className="rw-skip-link" href="#admin-content">Skip to content</a>
      <header className="pam-topbar fixed inset-x-0 top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-800 bg-slate-950 px-3 text-white shadow-lg shadow-slate-950/10 sm:px-5">
        <div className="pam-topbar-brand flex min-w-0 items-center"><ProductBrand /></div>
        {!isSuperAdmin && <nav aria-label="Tenant admin navigation" className="pam-primary-nav hidden min-w-0 items-center gap-1 md:flex">
          {topNavigation.map(item => {
            const Icon = topIcons[item];
            return <button type="button" key={item} aria-current={activeTop === item ? "page" : undefined}
              onClick={() => navigateTo(topPageMap[item] || item, item)} className="pam-primary-link">
              <Icon size={15} aria-hidden="true"/><span>{item}</span>
            </button>;
          })}
        </nav>}
        <div className="pam-topbar-profile ml-auto flex min-w-0 items-center justify-end">
          <AccountMenu name={displayName} email={adminProfile?.email} role={roleLabels[adminProfile?.role] || "Admin"} companyName={companyName} onSignOut={onSignOut}
            actions={[
              { label: "Security settings", icon: ShieldCheck, onSelect: () => navigateTo("Security settings") },
            ]} />
        </div>
      </header>
      <aside className={(activeTop === "Connections" ? "connection-sidebar " : "") + "pam-sidebar fixed bottom-0 left-0 top-16 z-10 hidden flex-col border-r border-slate-800 bg-slate-900 shadow-xl md:flex" + (isSuperAdmin ? " w-52" : " w-64")}>
        {isSuperAdmin ? <PlatformNavigation activePage={activePage} /> : activeTop === "Agents" ? <AgentNavigation/> : activeTop === "Smart Group" ? <SmartGroupNavigation/> : activeTop === "Connections" ? <ConnectionNavigation/> : <nav aria-label="Dashboard sections" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-3">
          {dashboardNavigation.map((page) => { const Icon = dashboardIcons[page]; const selected = activeTop === "Dashboard" && activePage === page; return <button key={page} aria-current={selected ? "page" : undefined} onClick={() => navigateTo(page)} className={`flex min-h-11 w-full shrink-0 items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition ${selected ? "bg-[#155968] text-white shadow-md shadow-blue-950/30" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}><Icon size={18} strokeWidth={1.8} /><span>{page}</span>{selected && <span className="ml-auto size-1.5 rounded-full bg-blue-200" />}</button>; })}
        </nav>}
        <div className="mt-auto shrink-0 px-3 pb-3">
          <SolutionFooter sidebar />
        </div>
      </aside>
      <main id="admin-content" tabIndex={-1} className={"flex min-h-screen flex-col pt-16" + (isSuperAdmin ? " md:pl-52" : " md:pl-64")}>
        <section className={`mx-auto flex w-full max-w-[1600px] flex-1 flex-col p-4 ${isSuperAdmin ? "sm:p-5 xl:p-6" : "sm:p-7 xl:p-9"}`}>
          {isSuperAdmin ? <PlatformNavigation activePage={activePage} mobile /> : <select aria-label="Choose workspace section" value={activeTop === "Dashboard" ? activePage : activeTop} onChange={(event) => { const page = event.target.value; navigateTo(topPageMap[page] || page, topNavigation.includes(page) ? page : "Dashboard"); }} className="mb-4 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm md:hidden">
            {[...topNavigation, ...dashboardNavigation.filter((page) => page !== "Dashboard")].map((page) => <option key={page} value={page}>{page}</option>)}
          </select>}
          <div className={activePage === "Audit logs" ? "pam-audit-page min-w-0 flex-1" : activePage === "Reports" ? "min-w-0 flex-1" : (activePage === "Dashboard" && !isSuperAdmin ? "pam-dashboard " : "") + "pam-content-panel flex-1 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" + (isSuperAdmin ? " sm:p-6" : " sm:p-8")}>
            {!(isSuperAdmin && ["Customer organizations", "Admin audit", "Bulk admin import", "Security settings"].includes(activePage)) && !["Dashboard", "PAM", "Privileged accounts", "Users & groups", "Smart Group", "Cloud Asset", "Integrations", "MongoDB console", "MySQL console", "SQL console", "Admin onboarding", "Audit logs", "Reports"].includes(activePage) && <div className="workspace-page-title flex items-center gap-3 border-b border-slate-100 pb-5"><span className="workspace-page-icon"><PageIcon size={20} aria-hidden="true" /></span><h1 className="text-2xl font-semibold tracking-tight text-slate-900">{activePage}</h1></div>}
            {activePage === "Dashboard" ? <>
              {isSuperAdmin ? <Suspense fallback={<p role="status">Loading platform dashboard...</p>}><PlatformDashboard token={accessToken} navigate={navigateTo} /></Suspense> : <>
                <header className="dashboard-hero"><div><h1>Workspace overview</h1></div><div className="dashboard-shortcuts"><button onClick={() => navigateTo("PAM")}><ShieldCheck size={16}/> PAM analytics <ChevronRight size={14}/></button><button onClick={() => navigateTo("Users & groups", "Users")}><Users size={16}/> Users <ChevronRight size={14}/></button><button onClick={() => openAccountInventory("All accounts")}><Boxes size={16}/> Accounts <ChevronRight size={14}/></button><button onClick={() => navigateTo("Users & groups", "Users", "Login monitoring")}><Activity size={16}/> Login activity <ChevronRight size={14}/></button></div></header>
                <UserDashboard accessToken={accessToken} onOpenUsers={() => navigateTo("Users & groups", "Users")} onOpenLogins={() => navigateTo("Users & groups", "Users", "Login monitoring")}/>
                <AssetActivity accessToken={accessToken}/>
                <CommandActivity accessToken={accessToken}/>
                <AccountOverview rows={accountRows} loading={accountInventoryLoading} error={accountError} onRefresh={refreshAccountLists} onOpen={openAccountInventory}/>
              </>}            </> : activePage === "Admin onboarding" ? <AdminWorkspace profile={adminProfile} platform={isSuperAdmin} showOnboarding={isSuperAdmin && window.location.hash === "#tenant-onboarding"} admins={admins} busy={adminBusy} error={adminError} notice={adminNotice} onRefresh={loadAdmins} navigate={navigateTo}>
                <p className="mt-3 text-sm">The first administrator sets up MFA at sign-in.</p>
                <form onSubmit={createAdmin} className="mt-6 grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
                  <h2 className="font-semibold sm:col-span-2">Organization profile</h2>
                  <label className="text-sm font-medium">Organization name<input required maxLength={180} value={adminForm.organization.name} onChange={(e) => updateOrganizationField("name", e.target.value)} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">Legal name<input maxLength={200} value={adminForm.organization.legalName} onChange={(e) => updateOrganizationField("legalName", e.target.value)} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">Company domain <span className="font-normal text-slate-500">(optional)</span><input placeholder="example.com" maxLength={253} value={adminForm.organization.domain} onChange={(event) => updateOrganizationField("domain", event.target.value)} className="auth-input mt-2" /><span className="mt-1 block text-xs font-normal text-slate-500">Enter the domain only, without https://.</span></label>
                  <label className="text-sm font-medium">Industry<input required maxLength={100} value={adminForm.organization.industry} onChange={(e) => updateOrganizationField("industry", e.target.value)} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">Organization size<input required maxLength={40} value={adminForm.organization.employeeRange} onChange={(event) => updateOrganizationField("employeeRange", event.target.value)} className="auth-input mt-2" placeholder="e.g. 125 or 100?150" /></label>
                  <label className="text-sm font-medium">Website<input type="url" value={adminForm.organization.website} onChange={(e) => updateOrganizationField("website", e.target.value)} className="auth-input mt-2" placeholder="https://example.com" /></label>
                  <label className="text-sm font-medium">Organization phone<input type="tel" value={adminForm.organization.phone} onChange={(e) => updateOrganizationField("phone", e.target.value)} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">Address<input value={adminForm.organization.addressLine1} onChange={(e) => updateOrganizationField("addressLine1", e.target.value)} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">City<input value={adminForm.organization.city} onChange={(e) => updateOrganizationField("city", e.target.value)} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">State / region<input value={adminForm.organization.region} onChange={(e) => updateOrganizationField("region", e.target.value)} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">Postal code<input value={adminForm.organization.postalCode} onChange={(e) => updateOrganizationField("postalCode", e.target.value)} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">Country<input required value={adminForm.organization.country} onChange={(e) => updateOrganizationField("country", e.target.value)} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">Time zone<input value={adminForm.organization.timeZone} onChange={(e) => updateOrganizationField("timeZone", e.target.value)} className="auth-input mt-2" placeholder="Asia/Kolkata" /></label>
                  <label className="text-sm font-medium">Identity provider<select value={adminForm.organization.identityProvider} onChange={(e) => updateOrganizationField("identityProvider", e.target.value)} className="auth-input mt-2"><option value="">Not selected yet</option><option>Microsoft Entra ID</option><option>Okta</option><option>Google Workspace</option><option>Ping Identity</option><option>Other</option></select></label>
                  <label className="text-sm font-medium">Deployment model<select value={adminForm.organization.deploymentModel} onChange={(e) => updateOrganizationField("deploymentModel", e.target.value)} className="auth-input mt-2"><option value="cloud">Cloud</option><option value="self_hosted">Self-hosted</option><option value="hybrid">Hybrid</option></select></label>
                  <label className="text-sm font-medium">Plan<select value={adminForm.organization.subscriptionPlan} onChange={(e) => updateOrganizationField("subscriptionPlan", e.target.value)} className="auth-input mt-2"><option value="trial">Trial</option><option value="starter">Starter</option><option value="professional">Professional</option><option value="enterprise">Enterprise</option></select></label>
                  <label className="text-sm font-medium">Initial licensed seats<input required type="number" min="1" max="100000" value={adminForm.organization.licenseSeats} onChange={(e) => updateOrganizationField("licenseSeats", Number(e.target.value))} className="auth-input mt-2" /></label>
                  <div className="sm:col-span-2"><p className="text-sm font-medium">Compliance requirements</p><div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">{["ISO 27001", "SOC 2", "PCI DSS", "HIPAA", "GDPR", "NIST CSF", "CIS Controls"].map((item) => <label key={item} className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={adminForm.organization.compliance.includes(item)} onChange={(e) => updateOrganizationField("compliance", e.target.checked ? [...adminForm.organization.compliance, item] : adminForm.organization.compliance.filter((value) => value !== item))} />{item}</label>)}</div></div>
                  <h2 className="font-semibold sm:col-span-2">First company administrator</h2>
                  <label className="text-sm font-medium">Full name<input required maxLength={120} value={adminForm.displayName} onChange={(event) => setAdminForm({ ...adminForm, displayName: event.target.value })} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">Work email<input required type="email" value={adminForm.email} onChange={(event) => setAdminForm({ ...adminForm, email: event.target.value })} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">Job title<input value={adminForm.jobTitle} onChange={(e) => updateAdminField("jobTitle", e.target.value)} className="auth-input mt-2" /></label>
                  <label className="text-sm font-medium">Phone<input type="tel" value={adminForm.adminPhone} onChange={(e) => updateAdminField("adminPhone", e.target.value)} className="auth-input mt-2" /></label>
                  <div className="sm:col-span-2">
                    <label htmlFor="tenant-admin-password" className="text-sm font-medium">Temporary password (at least 12 characters)</label>
                    <div className="relative mt-2">
                      <input id="tenant-admin-password" required minLength={12} maxLength={128} type={showTemporaryPassword ? "text" : "password"} autoComplete="new-password" value={adminForm.password} onChange={event => setAdminForm(current => ({ ...current, password: event.target.value }))} className="auth-input !pr-12" />
                      <button type="button" onClick={() => setShowTemporaryPassword(visible => !visible)} aria-label={showTemporaryPassword ? "Hide temporary password" : "Show temporary password"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#155968]">
                        {showTemporaryPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                  {onboardingError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 sm:col-span-2">{onboardingError}</p>}
                  <button disabled={adminBusy} className="rounded-lg bg-[#173b37] px-4 py-2.5 text-sm font-semibold text-white sm:col-span-2">{adminBusy ? "Workingâ€¦" : "Create organization and admin"}</button>
                </form>
              </AdminWorkspace> : activePage === "Bulk admin import" && isSuperAdmin ? <>
                <header className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="text-2xl font-semibold text-slate-900">Admin imports</h1>
                  <button type="button" onClick={() => adminAuthApi.downloadAdminImportTemplate(accessToken).catch(error => setImportError(error.message))} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"><Download size={16} /> Download template</button>
                </header>
                {adminError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{adminError}</p>}
                <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,.85fr)]">
                  <section className="rounded-2xl border border-slate-200 p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-slate-900">Prepare an import</h3><p className="mt-1 text-sm text-slate-500">Uploads are limited to 5 MiB and expire if not submitted within one hour.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">CSV Â· XLSX Â· JSON</span></div>
                    <label className="mt-5 block text-sm font-medium">Tenant<select value={importOrganizationId} disabled={adminBusy || importBusy} onChange={(event) => { setImportOrganizationId(event.target.value); setImportDraft(null); setImportValidation(null); setImportConfirmed(false); setImportMappingTemplates([]); setImportError(""); }} className="auth-input mt-2"><option value="">{adminBusy ? "Loading tenants..." : "Choose an active tenant"}</option>{organizations.filter((org) => org.status === "active").map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}</select></label>
                    <div className="mt-4 flex flex-wrap items-center gap-3"><label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:border-[#287987]"><Upload size={16} />{importFile?.name || "Choose import file"}<input className="sr-only" type="file" accept=".csv,.xlsx,.json" disabled={importBusy} onChange={(event) => { setImportFile(event.target.files?.[0] || null); setImportDraft(null); setImportValidation(null); setImportConfirmed(false); }} /></label><button disabled={!importOrganizationId || !importFile || importBusy} onClick={async () => { setImportBusy(true); setImportError(""); setImportNotice(""); setImportConfirmed(false); setImportValidation(null); try { const result = await adminAuthApi.uploadAdminImport(accessToken, importOrganizationId, importFile); setImportDraft(result.upload); setImportNotice("File checked. Review the mappings and sample rows below."); } catch (error) { setImportError(error.message); } finally { setImportBusy(false); } }} className="min-h-11 rounded-lg bg-[#155968] px-4 text-sm font-semibold text-white hover:bg-[#124b59] disabled:cursor-not-allowed disabled:opacity-50">{importBusy ? "Checking fileâ€¦" : "Upload & preview"}</button></div>
                    {importDraft && <div className="mt-6 border-t border-slate-100 pt-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="font-semibold">Map columns</h4><p className="mt-1 text-xs text-slate-500">{importDraft.filename} Â· {importDraft.totalRecords.toLocaleString()} records Â· first {importDraft.preview.length} rows shown</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Private preview</span></div>
                      <div className="mt-4 flex flex-col gap-3 rounded-xl bg-slate-50 p-3 sm:flex-row sm:items-end"><label className="flex-1 text-xs font-semibold text-slate-600">Saved mappings<select defaultValue="" onChange={(event) => { const selected = importMappingTemplates.find((template) => template.id === event.target.value); if (selected) applyImportTemplate(selected); }} className="auth-input mt-1.5 text-sm"><option value="">Choose a saved template</option>{importMappingTemplates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select></label><div className="flex flex-1 gap-2"><input aria-label="Mapping template name" maxLength={100} value={importTemplateName} onChange={(event) => setImportTemplateName(event.target.value)} placeholder="Save this mapping asâ€¦" className="auth-input text-sm" /><button disabled={!importTemplateName.trim()} onClick={async () => { try { const result = await adminAuthApi.saveAdminImportMapping(accessToken, { organizationId: importOrganizationId, name: importTemplateName.trim(), headers: importDraft.headers, mapping: importDraft.suggestions.mapping }); setImportMappingTemplates((current) => [...current.filter((item) => item.id !== result.template.id), result.template].sort((a, b) => a.name.localeCompare(b.name))); setImportNotice("Column mapping template saved for this organization."); } catch (error) { setImportError(error.message); } }} className="shrink-0 rounded-lg border border-[#b9dce1] px-3 py-2 text-xs font-semibold text-[#155968] hover:bg-white disabled:opacity-50">Save mapping</button></div></div>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">{Object.entries({ email: "Email address *", displayName: "Full name *", jobTitle: "Job title", phone: "Phone", role: "Admin role (admin only)" }).map(([field, label]) => <label key={field} className="text-xs font-semibold text-slate-600">{label}<select value={importDraft.suggestions.mapping[field] ?? ""} onChange={(event) => { const index = event.target.value === "" ? null : Number(event.target.value); setImportDraft((current) => { const mapping = { ...current.suggestions.mapping, [field]: index }; return { ...current, suggestions: { ...current.suggestions, mapping }, preview: [] }; }); setImportValidation(null); setImportConfirmed(false); }} className="auth-input mt-1.5 text-sm"><option value="">Not mapped</option>{importDraft.headers.map((header, index) => <option key={`${index}-${header}`} value={index}>{header}</option>)}</select></label>)}</div>
                      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200"><table className="min-w-full text-left text-xs"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-2.5">Row</th><th className="p-2.5">Email</th><th className="p-2.5">Name</th><th className="p-2.5">Validation</th></tr></thead><tbody>{importDraft.preview.map((row) => <tr key={row.rowNumber} className="border-t border-slate-100"><td className="p-2.5">{row.rowNumber}</td><td className="p-2.5">{row.email || "â€”"}</td><td className="p-2.5">{row.displayName || "â€”"}</td><td className={`p-2.5 ${row.errors.length ? "text-rose-700" : "text-emerald-700"}`}>{row.errors.length ? row.errors.join(" ") : "Ready"}</td></tr>)}</tbody></table></div>
                      <button disabled={importBusy} onClick={async () => { setImportBusy(true); setImportError(""); setImportValidation(null); try { const result = await adminAuthApi.validateAdminImport(accessToken, importDraft.id, importDraft.suggestions.mapping); setImportValidation(result.validation); setImportDraft((current) => ({ ...current, preview: result.validation.preview })); } catch (error) { setImportError(error.message); } finally { setImportBusy(false); } }} className="mt-4 min-h-10 rounded-lg border border-[#b9dce1] px-4 text-sm font-semibold text-[#155968] hover:bg-[#f2fafb] disabled:opacity-50">{importBusy ? "Validating all rowsâ€¦" : "Validate all rows"}</button>
                      {importValidation && <div role="status" className={`mt-3 rounded-xl border p-3 text-sm ${importValidation.invalid ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}><strong>{importValidation.valid} ready</strong> Â· {importValidation.invalid} with issues out of {importValidation.total}{importValidation.errorSamples.length > 0 && <ul className="mt-2 list-inside list-disc text-xs">{importValidation.errorSamples.map((message) => <li key={message}>{message}</li>)}</ul>}</div>}
                      <label className="mt-4 block text-sm font-medium">When an email already exists<select value={importStrategy} onChange={(event) => { setImportStrategy(event.target.value); setImportConfirmed(false); }} className="auth-input mt-2"><option value="skip">Skip it (recommended)</option><option value="update">Update name, job title and phone for same-organization admins</option><option value="reject">Report it as an error</option></select></label>
                      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">Imported users are created as organization admins in a suspended state. They become active only after accepting an emailed, one-time invitation and setting a password. Existing roles, MFA, organization and passwords are never changed by this import.</div>
                      <label className="mt-4 flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" checked={importConfirmed} onChange={(event) => setImportConfirmed(event.target.checked)} className="mt-1" /><span>I reviewed the file and confirm it contains administrators for <strong>{importDraft.organization.name}</strong>.</span></label>
                      <button disabled={!importConfirmed || !importValidation || importBusy} onClick={async () => { setImportBusy(true); setImportError(""); try { const result = await adminAuthApi.startAdminImport(accessToken, { uploadId: importDraft.id, organizationId: importOrganizationId, mapping: importDraft.suggestions.mapping, duplicateStrategy: importStrategy }); setImportJob(result.job); setImportDraft(null); setImportFile(null); setImportValidation(null); setImportConfirmed(false); setImportNotice("Import queued. You can follow progress in Import history."); await loadImports(); } catch (error) { setImportError(error.message); } finally { setImportBusy(false); } }} className="mt-4 min-h-11 rounded-lg bg-[#155968] px-5 text-sm font-semibold text-white hover:bg-[#124b59] disabled:cursor-not-allowed disabled:opacity-50">{importBusy ? "Starting importâ€¦" : `Start import Â· ${importDraft.totalRecords} rows`}</button>
                    </div>}
                  </section>
                  <section className="rounded-2xl border border-slate-200 p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><h3 className="font-semibold">Import history</h3><p className="mt-1 text-sm text-slate-500">Recent administrator imports and processing results.</p></div><button onClick={loadImports} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50" aria-label="Refresh import history"><RefreshCw size={16} /></button></div>
                    {importJob && <div className="mt-4 rounded-xl border border-[#c7e4e7] bg-[#f2fafb] p-4"><div className="flex items-center justify-between text-sm"><span className="font-semibold">Current import</span><span className="capitalize text-[#155968]">{importJob.status}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-[#287987] transition-all" style={{ width: `${importJob.progress || 0}%` }} /></div><p className="mt-2 text-xs text-slate-600">{importJob.progress || 0}% Â· {importJob.successfulRecords || 0} invited Â· {importJob.updatedRecords || 0} updated Â· {importJob.skippedRecords || 0} skipped Â· {importJob.failedRecords || 0} failed</p>{importJob.errorMessage && <p className="mt-2 text-xs text-amber-800">{importJob.errorMessage}</p>}</div>}
                    <div className="mt-4 space-y-2">{importJobs.map((job) => <div key={job.id} className="rounded-xl border border-slate-100 p-3"><div className="flex items-center justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-medium">{job.organization?.name || "Organization"}</p><p className="mt-1 text-xs text-slate-500">{new Date(job.createdAt).toLocaleString()} Â· {job.totalRecords} rows</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${job.status === "completed" ? "bg-emerald-50 text-emerald-700" : job.status === "failed" ? "bg-rose-50 text-rose-700" : "bg-sky-50 text-sky-700"}`}>{job.status}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-[#287987]" style={{ width: `${job.progress}%` }} /></div><p className="mt-2 text-xs text-slate-500">Invited {job.successfulRecords} Â· Updated {job.updatedRecords} Â· Skipped {job.skippedRecords} Â· Failed {job.failedRecords}</p><div className="mt-2 flex gap-3">{job.failedRecords > 0 && <button onClick={() => adminAuthApi.downloadAdminImportErrors(accessToken, job.id).catch((error) => setImportError(error.message))} className="text-xs font-semibold text-[#155968] underline">Download error report</button>}{job.status === "failed" && <button onClick={async () => { try { const result = await adminAuthApi.retryAdminImport(accessToken, job.id); setImportJob(result.job); setImportNotice("Import retry queued."); await loadImports(); } catch (error) { setImportError(error.message); } }} className="text-xs font-semibold text-[#155968] underline">Retry pending rows</button>}</div></div>)}{!importJobs.length && <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">No imports yet. Start with a CSV, XLSX or JSON file.</div>}</div>
                  </section>
                </div>
                {importNotice && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{importNotice}</p>}{importError && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{importError}</p>}
              </> : activePage === "Customer organizations" && isSuperAdmin ?
                <Suspense fallback={<p role="status">Loading tenants...</p>}>{route.tenantId ? <TenantDetail key={route.tenantId} id={route.tenantId} token={accessToken} /> : <PlatformTenants token={accessToken} navigate={navigateTo} />}</Suspense>
              : activePage === "Admin audit" && isSuperAdmin ?
                <PlatformAudit events={auditEvents} busy={oversightBusy} error={oversightError} onRefresh={loadPlatformAudit} />
              : activePage === "Reports" && isSuperAdmin ?
                <PlatformReports report={platformReport} busy={oversightBusy} error={oversightError} onRefresh={loadPlatformReport}>
                  <SessionEvidence token={accessToken} role="admin" mode="platform" />
                </PlatformReports>
              : !isSuperAdmin && ["Audit logs", "Reports"].includes(activePage) ?
                <SessionEvidence key={activePage} token={accessToken} role="admin" mode={{ "Audit logs": "audit", Reports: "report" }[activePage]} />
              : activePage === "Privileged accounts" ? <>
                <div className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-[#103d49] via-[#145766] to-[#1d7080] px-6 py-7 text-white shadow-lg shadow-[#123e49]/15 sm:px-8 sm:py-8">
                  <div className="pointer-events-none absolute -right-12 -top-28 -z-10 size-80 rounded-full border-[36px] border-white/[0.06]" /><div className="pointer-events-none absolute right-28 top-10 -z-10 size-36 rounded-full bg-cyan-200/10 blur-3xl" />
                  <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between"><div><div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.16em] text-cyan-100"><ShieldCheck size={14} /> Secure account vault</div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Privileged accounts</h1><p className="mt-2 text-sm text-cyan-50/80">Manage saved database, server and application accounts.</p></div><button onClick={() => { setAccountTab("Add manually"); setAccountNotice(""); setAccountError(""); }} className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#124b59] shadow-sm transition hover:bg-cyan-50 sm:self-center"><Plus size={17} /> Add account</button></div>
                </div>
                <div role="tablist" aria-label="Account views" className="mt-5 flex gap-2 overflow-x-auto pb-1">{accountTabs.map((tab) => { const label = { "Discover accounts": "Accounts", "Add manually": "Add account", "Import from files": "Import file", "Import from directory": "Directory" }[tab]; return <button key={tab} role="tab" aria-selected={accountTab === tab} onClick={() => { setAccountTab(tab); setAccountNotice(""); if (tab === "Discover accounts") refreshAccountLists(); }} className={`shrink-0 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${accountTab === tab ? "border-[#155968] bg-[#155968] text-white shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"}`}>{label}</button>; })}</div>              {accountTab === "Discover accounts" && <section className="mt-6 space-y-5">
                  <AccountOverview rows={accountRows} loading={accountInventoryLoading} error={accountError} onRefresh={refreshAccountLists} onOpen={openAccountInventory} showRecent={false}/>
                  <div id="account-inventory" className="scroll-mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="border-b border-slate-100 p-4"><div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter accounts by category">{accountCategoryOptions.map((category) => { const count = category === "All accounts" ? accountTotal : countByCategory[category]; return <button key={category} role="tab" aria-selected={accountCategoryFilter === category} onClick={() => setAccountCategoryFilter(category)} className={`rounded-full px-3.5 py-2 text-sm font-medium transition ${accountCategoryFilter === category ? "bg-[#155968] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{category}<span className={`ml-2 text-xs ${accountCategoryFilter === category ? "text-cyan-100" : "text-slate-400"}`}>{count}</span></button>; })}</div><div className="mt-4 grid gap-3 sm:grid-cols-[minmax(220px,1fr)_220px]"><label className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} /><input value={accountSearch} onChange={(event) => setAccountSearch(event.target.value)} placeholder="Search accounts" aria-label="Search accounts" className="auth-input pl-9" /></label><select value={accountUserFilter} onChange={(event) => setAccountUserFilter(event.target.value)} aria-label="Filter by account user" className="auth-input"><option>All users</option>{accountUsers.map((user) => <option key={user} value={user}>{user}</option>)}</select></div></div>{editingAccount && <AccountMetadataDialog account={editingAccount} token={accessToken} securityLabel={editingServer ? "Trusted SSH host key" : undefined} onClose={() => setEditingAccount(null)} onSaved={() => { setEditingAccount(null); refreshAccountLists(); setAccountNotice("Account details saved."); }}>
                    {editingServer?.status === "active" && editingServer.connectionProtocol === "ssh" &&
                      <SshHostKeyEditor key={editingServer.id} account={editingServer} token={accessToken} onUpdated={loadServerAccounts} />}
                    {editingDatabase?.status === "active" && (editingDatabase.platform === "postgresql"
                      ? <PostgresTlsEditor account={editingDatabase} token={accessToken} onUpdated={loadDatabaseAccounts} />
                      : ["mysql", "mongodb", "mssql"].includes(editingDatabase.platform) && <DatabaseCaEditor key={editingDatabase.id} account={editingDatabase} token={accessToken} onUpdated={loadDatabaseAccounts} />)}
                  </AccountMetadataDialog>}{accountNotice && <p role="status" className="px-4 py-2 text-sm text-teal-800">{accountNotice}</p>}
                  <DashboardRows rows={visibleAccounts} label="Accounts" fixedPageSize={5}
                    filterKey={JSON.stringify([accountCategoryFilter, accountSearch, accountUserFilter])}>
                    {pageRows => <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-4 py-3 font-medium">Account</th><th className="px-4 py-3 font-medium">Category</th><th className="px-4 py-3 font-medium">Account user</th><th className="px-4 py-3 font-medium">Platform</th><th className="px-4 py-3 font-medium">Host / URL</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Actions</th></tr></thead><tbody>{pageRows.map((account) => <tr key={account.id} className="border-t border-slate-100 hover:bg-slate-50/70"><td className="px-4 py-3 font-medium text-slate-800">{account.title}<span className="mt-0.5 block text-xs font-normal text-slate-500">{account.environment || "No environment"}{account.tags.length ? ` · ${account.tags.join(", ")}` : ""}</span></td><td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{account.category}</span></td><td className="px-4 py-3 text-slate-600">{account.user || "—"}</td><td className="px-4 py-3 capitalize text-slate-600">{account.platform || "—"}</td><td className="max-w-[240px] truncate px-4 py-3 text-slate-500" title={account.endpoint}>{account.endpoint || "—"}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${account.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{account.status || "unknown"}</span></td><td className="px-4 py-3">
                    <div className="inline-flex items-center gap-2">
                      <button type="button" title="Edit account" aria-label={`Edit ${account.title}`} onClick={() => setEditingAccount(account)} className="inline-grid size-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-[#155968] hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-[#155968]">
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button type="button" title="Delete account" aria-label={`Delete ${account.title}`} onClick={() => { setDeleteError(""); setDeletingAccount(account); }} className="inline-grid size-9 shrink-0 place-items-center rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 focus-visible:ring-2 focus-visible:ring-rose-700">
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </td></tr>)}</tbody></table>{!visibleAccounts.length && <div className="px-5 py-12 text-center"><div className="mx-auto grid size-11 place-items-center rounded-xl bg-slate-100 text-slate-400"><Search size={19} /></div><p className="mt-3 text-sm font-medium text-slate-700">No accounts match these filters</p><p className="mt-1 text-xs text-slate-500">Try another category or account user.</p></div>}</div>}
                  </DashboardRows></div>
                </section>}
                {deletingAccount && (
                  <Modal title="Delete account?" subtitle={deletingAccount.title} onClose={() => { if (!deleteBusy) setDeletingAccount(null); }} footer={
                    <>
                      <button type="button" disabled={deleteBusy} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700" onClick={() => setDeletingAccount(null)}>Cancel</button>
                      <button type="button" disabled={deleteBusy} className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800" onClick={deleteSavedAccount}>
                        {deleteBusy ? "Deleting…" : "Delete account"}
                      </button>
                    </>
                  }>
                    <p className="text-sm text-slate-700">This removes the account from tenant inventories and revokes its assignments and PAM sessions.</p>
                    {deleteError && <p role="alert" className="mt-3 text-sm text-rose-800">{deleteError}</p>}
                  </Modal>
                )}
                {accountTab === "Add manually" && <form onSubmit={addManualAccount} aria-labelledby="add-account-heading" aria-busy={accountBusy} className="mt-6 grid max-w-4xl gap-x-5 gap-y-4 rounded-2xl border border-[#155968]/20 bg-gradient-to-b from-white/95 to-[#eef8f7]/70 p-5 shadow-lg shadow-[#155968]/10 backdrop-blur-sm sm:grid-cols-2 sm:p-7">
                  <div className="mb-1 flex items-center gap-3 rounded-xl border border-white/70 bg-[#155968]/[.07] px-4 py-3 sm:col-span-2">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/85 text-[#155968] shadow-sm"><KeyRound size={19} aria-hidden="true" /></span>
                    <h2 id="add-account-heading" className="text-lg font-semibold tracking-tight text-[#153b44]">Add an account</h2>
                  </div>
                  <label className="text-sm font-medium">Category<select name="category" value={manualCategory} onChange={(event) => { const nextCategory = event.target.value; const nextPlatform = manualPlatformOptions[nextCategory][0]; setManualCategory(nextCategory); setManualPlatform(nextPlatform); setServerConnectionProtocol("ssh"); setServerAuthType("password"); setAccountError(""); setAccountNotice(""); }} className="auth-input mt-2"><option value="web_account">Web account</option><option value="api_credential">API credential</option><option value="cloud_application">Cloud application</option><option value="server">Server</option><option value="database">Database</option><option value="network_device">Network device</option></select></label>
                  <label className="text-sm font-medium">Platform<select name="platform" value={manualPlatform} onChange={(event) => { const nextPlatform = event.target.value; setManualPlatform(nextPlatform); setServerConnectionProtocol(nextPlatform === "Windows Server" ? "winrm_https" : "ssh"); setServerAuthType("password"); setAccountError(""); setAccountNotice(""); }} className="auth-input mt-2">{manualPlatformOptions[manualCategory].map((platform) => <option key={platform} value={platform}>{platform}</option>)}</select></label>
                  <h3 className="mt-1 border-t border-slate-200 pt-4 text-sm font-semibold text-[#154a55] sm:col-span-2">Account details</h3>
                  <label className="text-sm font-medium">Account title<input name="title" required maxLength={180} placeholder="Production administrator" className="auth-input mt-2" /></label>
                  {manualCategory === "cloud_application" && <>
                    {(manualPlatform === "Microsoft Entra ID" || manualPlatform === "Azure Key Vault") && <><label className="text-sm font-medium">Tenant ID<input name="tenantId" required placeholder="Tenant UUID or verified domain" className="auth-input mt-2" /></label><label className="text-sm font-medium">Application (client) ID<input name="clientId" required type="text" placeholder="Application client ID" className="auth-input mt-2" /></label><label className="text-sm font-medium sm:col-span-2">Client secret<span className="mt-2 flex"><input name="clientSecret" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" className="auth-input rounded-r-none" /><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide client secret" : "Show client secret"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />{!showAccountPassword && <path d="m4 4 16 16" />}</svg></button></span></label></>}
                    {manualPlatform === "Azure Key Vault" && <label className="text-sm font-medium sm:col-span-2">Key Vault URL<input name="vaultUrl" type="url" required placeholder="https://my-vault.vault.azure.net" className="auth-input mt-2" /></label>}
                    {manualPlatform === "Amazon Web Services (AWS)" && <><label className="text-sm font-medium">AWS region (optional)<input name="region" placeholder="us-east-1 (default)" className="auth-input mt-2" /></label><label className="text-sm font-medium">Access key ID<input name="accessKeyId" required autoComplete="off" className="auth-input mt-2" /></label><label className="text-sm font-medium">Secret access key<span className="mt-2 flex"><input name="secretAccessKey" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" className="auth-input rounded-r-none" /><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide AWS secret key" : "Show AWS secret key"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />{!showAccountPassword && <path d="m4 4 16 16" />}</svg></button></span></label><label className="text-sm font-medium">Session token (optional)<input name="sessionToken" autoComplete="off" className="auth-input mt-2" /></label></>}
                    {manualPlatform === "Google Workspace" && <><label className="text-sm font-medium">Service account email<input name="serviceAccountEmail" type="email" required placeholder="pam-service@project.iam.gserviceaccount.com" className="auth-input mt-2" /></label><label className="text-sm font-medium">Delegated Workspace admin email<input name="delegatedAdminEmail" type="email" required placeholder="admin@example.com" className="auth-input mt-2" /></label><label className="text-sm font-medium sm:col-span-2">Service account private key<textarea name="privateKey" required rows={7} placeholder="Paste the private_key value from the service account JSON" className="auth-input mt-2 font-mono text-xs" /></label></>}
                    <p className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm leading-5 text-blue-900 sm:col-span-2">{manualPlatform === "Amazon Web Services (AWS)" ? "Validation calls AWS STS GetCallerIdentity. Temporary access keys also need their session token." : manualPlatform === "Google Workspace" ? "Google Workspace validation requires domain-wide delegation and Admin SDK Directory read-only access for the delegated admin." : manualPlatform === "Azure Key Vault" ? "Validation checks the vault endpoint. The app registration needs permission to list secrets in this vault." : "Validation requests a Microsoft Graph app-only token. Configure the application permissions and grant tenant admin consent."}</p>
                  </>}
                  {manualCategory === "web_account" && <label className="text-sm font-medium sm:col-span-2">Website URL<input name="websiteUrl" type="url" required maxLength={2048} placeholder="https://portal.example.com/login" className="auth-input mt-2" /></label>}
                  {manualCategory !== "api_credential" && manualCategory !== "web_account" && manualCategory !== "cloud_application" && <label className="text-sm font-medium">{manualCategory === "server" ? "Hostname or IP address" : "Host or endpoint"}<input name="host" required maxLength={253} placeholder={manualCategory === "cloud_application" ? "Tenant URL or endpoint" : "Hostname or IP address"} className="auth-input mt-2" /></label>}
                  {manualCategory !== "api_credential" && manualCategory !== "web_account" && manualCategory !== "cloud_application" && <label className="text-sm font-medium">{isSshAccountForm ? serverConnectionProtocol === "winrm_https" ? "WinRM HTTPS port" : "SSH port" : "Port"}<input name="port" type="number" min="1" max="65535" placeholder={isSshAccountForm ? serverConnectionProtocol === "winrm_https" ? "5986" : "22" : manualCategory === "database" && manualPlatform === "MongoDB" ? "27017" : manualCategory === "database" && manualPlatform === "PostgreSQL" ? "5432" : manualCategory === "database" && manualPlatform === "Microsoft SQL Server" ? "1433" : manualCategory === "database" && manualPlatform === "Oracle" ? "1521" : manualCategory === "database" && manualPlatform === "MySQL" ? "3306" : "Optional"} className="auth-input mt-2" /></label>}
                  {manualCategory !== "api_credential" && manualCategory !== "cloud_application" && <label className="text-sm font-medium">Username<input name="username" required maxLength={254} autoComplete="off" placeholder={manualCategory === "cloud_application" ? "Service account or client ID" : manualCategory === "server" && serverConnectionProtocol === "winrm_https" ? "DOMAIN\\username or SERVER\\username" : manualCategory === "server" ? "SSH username" : "Privileged username"} className="auth-input mt-2" /></label>}
                  {manualCategory === "api_credential" && <><label className="text-sm font-medium">Client ID / API key<input name="clientId" required maxLength={512} autoComplete="off" className="auth-input mt-2" /></label><label className="text-sm font-medium">Client secret / API secret<span className="mt-2 flex"><input name="secret" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" className="auth-input rounded-r-none" /><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide API secret" : "Show API secret"} title={showAccountPassword ? "Hide API secret" : "Show API secret"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />{!showAccountPassword && <path d="m4 4 16 16" />}</svg></button></span></label><label className="text-sm font-medium sm:col-span-2">Token URL (optional)<input name="tokenUrl" type="url" maxLength={2048} placeholder="https://identity.example.com/oauth2/token" className="auth-input mt-2" /></label><label className="text-sm font-medium">Scopes (optional)<input name="scopes" placeholder="read:users, write:users" className="auth-input mt-2" /></label><label className="text-sm font-medium">Expires at (optional)<input name="expiresAt" type="datetime-local" className="auth-input mt-2" /></label></>}
                  {isSshAccountForm && <><label className="text-sm font-medium">Account purpose<select name="accountType" defaultValue="privileged" className="auth-input mt-2"><option value="privileged">Privileged administrator</option><option value="service">Service account</option><option value="standard">Standard user</option></select></label>{manualPlatform === "Windows Server" && <label className="text-sm font-medium">Connection protocol<select value={serverConnectionProtocol} onChange={(event) => { setServerConnectionProtocol(event.target.value); setServerAuthType("password"); }} className="auth-input mt-2"><option value="winrm_https">WinRM over HTTPS</option><option value="ssh">OpenSSH</option></select></label>}{(manualPlatform !== "Windows Server" || serverConnectionProtocol === "ssh") && <label className="text-sm font-medium">SSH authentication<select name="authType" value={serverAuthType} onChange={(event) => setServerAuthType(event.target.value)} className="auth-input mt-2"><option value="password">Password</option><option value="ssh_key">SSH private key</option></select></label>}{serverConnectionProtocol === "winrm_https" && manualPlatform === "Windows Server" && <p className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm leading-5 text-blue-900 sm:col-span-2">WinRM uses HTTPS with a verified server certificate. The Windows host must have an HTTPS listener and Basic authentication enabled. Keep unencrypted WinRM disabled.</p>}<label className="text-sm font-medium sm:col-span-2">{serverConnectionProtocol === "winrm_https" ? "WinRM password" : serverAuthType === "ssh_key" ? "SSH private key" : "SSH password"}{serverConnectionProtocol === "ssh" && serverAuthType === "ssh_key" ? <textarea name="rawSecret" required rows={6} autoComplete="off" placeholder="Paste the private key, including BEGIN/END lines" className="auth-input mt-2 font-mono text-xs" /> : <span className="mt-2 flex"><input name="rawSecret" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" placeholder={serverConnectionProtocol === "winrm_https" ? "Windows password" : "SSH password"} className="auth-input rounded-r-none" /><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide password" : "Show password"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />{!showAccountPassword && <path d="m4 4 16 16" />}</svg></button></span>}</label>{serverConnectionProtocol === "ssh" && serverAuthType === "ssh_key" && <label className="text-sm font-medium sm:col-span-2">Private key passphrase (optional)<input name="passphrase" type="password" autoComplete="new-password" className="auth-input mt-2" /></label>}</>}
                  {manualCategory === "server" && manualPlatform === "Windows Server" && serverConnectionProtocol === "ssh" &&
                    <div className="rounded-lg border border-[#155968]/20 px-3 py-2.5 text-sm leading-5 sm:col-span-2">
                      <p className="font-semibold">OpenSSH connection</p>
                      <p className="mt-1 text-slate-600">Use the Windows Server address and its OpenSSH port (default 22). The OpenSSH Server service must be running and reachable from the PAM backend.</p>
                    </div>}
                  {((manualCategory === "server" && manualPlatform === "Linux") || isNetworkDevice) && <SshHostKeyField />}
                  {isNetworkDevice && <p className="rounded-lg border border-[#155968]/20 px-3 py-2.5 text-sm text-slate-600 sm:col-span-2">Use the device?s SSH management address. PAM verifies the public host key, tests sign-in, then disconnects before saving the credential in Vault.</p>}
                  {manualCategory === "database" && manualPlatform === "Oracle" && <><label className="text-sm font-medium">Oracle service name<input name="serviceName" required maxLength={128} placeholder="FREEPDB1" className="auth-input mt-2" /></label><label className="text-sm font-medium">Database name (optional)<input name="database" maxLength={128} placeholder="Database or PDB name" className="auth-input mt-2" /></label></>}
                  {manualCategory === "database" && manualPlatform !== "Oracle" && <label className="text-sm font-medium">{manualPlatform === "MongoDB" ? "Authentication database" : "Database name"}<input name="database" required={manualPlatform === "MongoDB"} maxLength={128} placeholder={manualPlatform === "MongoDB" ? "admin" : "Optional"} className="auth-input mt-2" /></label>}
                  {manualCategory === "web_account" && <label className="text-sm font-medium">Website password<span className="mt-2 flex"><input name="webPassword" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" className="auth-input rounded-r-none" /><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide website password" : "Show website password"} title={showAccountPassword ? "Hide website password" : "Show website password"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />{!showAccountPassword && <path d="m4 4 16 16" />}</svg></button></span></label>}
                  {manualCategory === "database" && <label className="text-sm font-medium">Password / secret<span className="mt-2 flex"><input name="password" required type={showAccountPassword ? "text" : "password"} autoComplete="new-password" placeholder="Account password or secret" className="auth-input rounded-r-none" /><button type="button" onClick={() => setShowAccountPassword((visible) => !visible)} aria-label={showAccountPassword ? "Hide password" : "Show password"} className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600" title={showAccountPassword ? "Hide password" : "Show password"}><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />{!showAccountPassword && <path d="m4 4 16 16" />}</svg></button></span></label>}
                  {manualCategory === "database" && manualPlatform === "MongoDB" && <label className="flex items-center gap-2 text-sm font-medium"><input name="useTls" type="checkbox" className="size-4 accent-emerald-700" />Use TLS for this MongoDB connection</label>}
                  <label className="text-sm font-medium">Environment<select name="environment" className="auth-input mt-2"><option>Production</option><option>Staging</option><option>Development</option></select></label>
                  <details className="self-start rounded-lg border border-[#155968]/15 bg-white/60 px-3 py-2.5 sm:col-span-2">
                    <summary className="cursor-pointer text-sm font-medium text-[#154a55]">Tags and notes <span className="ml-1 text-xs font-normal text-slate-500">Optional</span></summary>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <label className="text-sm font-medium">Tags<input name="tags" placeholder="production, critical" className="auth-input mt-2" /></label>
                      <label className="text-sm font-medium">Notes<textarea name="notes" rows={2} placeholder="Account details or handling instructions" className="auth-input mt-2" /></label>
                    </div>
                  </details>
                  {!supportsManualAccountSubmit && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 sm:col-span-2">{manualCategory === "server" ? "Server validation supports Linux and macOS over SSH, and Windows over SSH or WinRM HTTPS." : "Credential validation and saving are not available for this platform yet."}</p>}
                  {manualCategory === "database" && manualPlatform === "PostgreSQL" && <PostgresTlsFields defaultOpen allowPlaintext />}
                  {manualCategory === "database" && manualPlatform === "Microsoft SQL Server" && <MssqlTlsFields />}
                  {manualCategory === "database" && ["MySQL", "MongoDB"].includes(manualPlatform) && (
                    <TrustedCaField key={manualPlatform} />
                  )}
                  <div className="mt-1 grid gap-3 rounded-xl border border-white/80 bg-white/70 px-4 py-3 sm:col-span-2 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div className="min-w-0">
                      {accountError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm leading-5 text-rose-800">{accountError}</p>}
                      {accountNotice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{accountNotice}</p>}
                    </div>
                    <button type="submit" disabled={accountBusy || !supportsManualAccountSubmit} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#155968] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#104955] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#155968] disabled:cursor-not-allowed disabled:opacity-50">
                      {accountBusy ? <RefreshCw size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <ShieldCheck size={16} aria-hidden="true" />}
                      {accountBusy ? (manualCategory === "server" ? "Checking server…" : "Saving account…") : (manualCategory === "server" ? "Verify and add server" : manualCategory === "api_credential" ? "Save API credential" : manualCategory === "web_account" ? "Save web account" : "Verify and add account")}
                    </button>
                  </div>
                </form>}
                {accountTab === "Import from files" && <AccountBulkImport accessToken={accessToken} onImportComplete={refreshAccountLists} />}
                {accountTab === "Import from directory" && <AccountDirectoryImport key={adminProfile?.id} accessToken={accessToken} adminProfile={adminProfile} />}
              </> : activePage === "Cloud Asset" && !isSuperAdmin ? <div className="space-y-3"><h1 className="text-xl font-semibold">AWS Cloud Accounts</h1><p className="text-sm">Manage AWS broker accounts, role profiles, and temporary grants in Connections.</p><button type="button" className="rw-action rw-primary" onClick={() => navigateBrowser("/connections/aws")}>Open AWS role profiles</button></div> : activePage === "PAM" ? <Suspense fallback={<p role="status">Loading PAM overview?</p>}><PamOverview accessToken={accessToken}/></Suspense> : activePage === "Agents" && !isSuperAdmin ? <Suspense fallback={<p>Loading agents?</p>}><Agents token={accessToken}/></Suspense> : activePage === "Smart Group" && !isSuperAdmin ? <Suspense fallback={<p role="status">Loading Smart Groups...</p>}><SmartGroupsWorkspace token={accessToken} profile={adminProfile} route={route}/></Suspense> : activePage === "Users & groups" ? <AdminUsers accessToken={accessToken} adminProfile={adminProfile} /> : activePage === "MongoDB console" ? <Suspense fallback={<p role="status">Opening MongoDB console...</p>}><MongoConsole key={route.consoleSessionId} accessToken={accessToken} sessionId={route.consoleSessionId}/></Suspense> : activePage === "SQL console" ? <Suspense fallback={<p role="status">Opening SQL console...</p>}><SqlConsole key={route.consoleSessionId} accessToken={accessToken} sessionId={route.consoleSessionId}/></Suspense> : activePage === "MySQL console" ? <Suspense fallback={<p role="status">Opening MySQL console...</p>}><MysqlConsole accessToken={accessToken} sessionId={route.consoleSessionId}/></Suspense> : activePage === "Integrations" ? <Suspense fallback={<p role="status" className="p-8 text-center text-sm text-slate-500">Loading Connections...</p>}><ConnectionsWorkspace accessToken={accessToken}/></Suspense> : activePage === "Identity providers" ? <DirectoryIntegration accessToken={accessToken} adminProfile={adminProfile} /> : activePage === "Vault Security" && adminProfile?.role === "admin" ? <Suspense fallback={<p role="status">Loading Vault Security?</p>}><VaultSecurity token={accessToken}/></Suspense> : activePage === "Security settings" ? <>
                {isSuperAdmin && <h1 className="text-2xl font-semibold text-slate-900">My security</h1>}
                <div className={`mt-6 rounded-xl border p-4 ${adminProfile?.mfaEnabled ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}><p className={`font-semibold ${adminProfile?.mfaEnabled ? "text-emerald-800" : "text-amber-800"}`}>{adminProfile?.mfaEnabled ? "Two-factor authentication enabled" : "Two-factor enrollment required"}</p><p className="mt-1 text-sm text-slate-600">Current method: {adminProfile?.mfaMethod === "email" ? "Email code" : adminProfile?.mfaMethod === "microsoft_authenticator" ? "Microsoft Authenticator" : "Google Authenticator"}.</p></div>
                {mfaAction === "idle" && adminProfile?.totpEnabled && <div className="mt-6 grid gap-6 lg:grid-cols-2">
                  <form onSubmit={beginMfaReset} className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Switch authenticator app</h2><p className="mt-1 text-sm text-slate-500">Verify with your currently enrolled authenticator code or a recovery code. Scan the replacement QR into Google Authenticator, Microsoft Authenticator, or both before confirming. Existing sessions will be signed out.</p><label className="mt-4 block text-sm font-medium">Authenticator app<select value={selectedMfaMethod} onChange={(event) => setReplacementMfaMethod(event.target.value)} className="auth-input mt-2"><option value="google_authenticator">Google Authenticator (or both apps)</option><option value="microsoft_authenticator">Microsoft Authenticator (or both apps)</option></select></label><label className="mt-4 block text-sm font-medium">Current authenticator or recovery code<input required value={mfaCode} onChange={(event) => setMfaCode(event.target.value.replace(/[^a-fA-F0-9-]/g, "").slice(0, 35))} className="auth-input mt-2" autoComplete="one-time-code" /></label><button disabled={mfaBusy} className="mt-4 rounded-lg bg-[#173b37] px-4 py-2.5 text-sm font-semibold text-white">{mfaBusy ? "Startingâ€¦" : "Show new QR code"}</button></form>
                  <form onSubmit={regenerateMfaRecoveryCodes} className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Regenerate recovery codes</h2><p className="mt-1 text-sm text-slate-500">Confirm with a fresh authenticator code. This invalidates every previous recovery code.</p><label className="mt-4 block text-sm font-medium">Current 6-digit code<input required inputMode="numeric" maxLength={6} value={recoveryVerificationCode} onChange={(event) => setRecoveryVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 6))} className="auth-input mt-2 text-center tracking-[.35em]" /></label><button disabled={mfaBusy} className="mt-4 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">{mfaBusy ? "Regeneratingâ€¦" : "Regenerate recovery codes"}</button></form>
                </div>}
                {mfaAction === "idle" && adminProfile?.mfaMethod === "email" && <p className="mt-5 text-sm text-slate-500">Email verification codes are sent to your registered email address.</p>}
                {mfaAction === "enroll" && mfaEnrollment && <form onSubmit={confirmMfaReset} className="mt-6 max-w-md rounded-xl border border-slate-200 p-4"><p className="font-semibold">Scan replacement authenticator</p><p className="mt-1 text-sm text-slate-500">Add this QR to each authenticator app you want to use. Then verify using a code from either one.</p><img src={mfaEnrollment.qrCodeDataUrl} alt="Replacement authenticator QR code" className="mx-auto my-4 h-48 w-48 bg-white p-2" /><p className="text-xs text-slate-500">Manual setup key</p><code className="mt-1 block break-all rounded bg-slate-50 p-2 text-xs">{mfaEnrollment.secret}</code><label className="mt-4 block text-sm font-medium">Current 6-digit code<input required inputMode="numeric" maxLength={6} value={mfaCode} onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6))} className="auth-input mt-2 text-center tracking-[.35em]" /></label><button disabled={mfaBusy} className="mt-4 rounded-lg bg-[#173b37] px-4 py-2.5 text-sm font-semibold text-white">{mfaBusy ? "Verifyingâ€¦" : "Verify replacement"}</button></form>}
                {mfaAction === "recovery" && <div className="mt-6 max-w-lg rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Save these one-time recovery codes</h2><p className="mt-1 text-sm text-amber-700">Shown once only. Previous codes have been invalidated.</p><div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 font-mono text-xs">{freshRecoveryCodes.map((item) => <code key={item} className="rounded bg-white p-2 text-center">{item}</code>)}</div><button type="button" onClick={() => navigator.clipboard?.writeText(freshRecoveryCodes.join("\n")).then(() => setMfaMessage("Recovery codes copied."), () => setMfaError("Could not copy codes. Please copy them manually."))} className="mt-4 flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"><Copy size={15} />Copy codes</button><button type="button" onClick={finishRecoveryCodes} className="mt-3 rounded-lg bg-[#173b37] px-4 py-2.5 text-sm font-semibold text-white">I saved the codes</button></div>}
                {mfaMessage && <p role="status" className="mt-4 text-sm text-emerald-700">{mfaMessage}</p>}{mfaError && <p role="alert" className="mt-4 text-sm text-rose-700">{mfaError}</p>}
              </> : <>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">This area is under development. PAM records will appear here when the feature is connected to the backend.</p>
              <div className="mt-7 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">No data available.</div>
            </>}
          </div>
        </section>
        <div className="w-full max-w-xs px-4 pb-4 md:hidden">
          <SolutionFooter sidebar />
        </div>
      </main>
    </div>
  );
}
