const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:3000").replace(/\/$/, "");

const ADMIN_AUTH_PATH = "/api/v1/admin/auth";
const ADMIN_API_PATH = "/api/v1/admin";
const ADMIN_ACCOUNT_PATH = "/api/v1/admin/accounts";
const ADMIN_IMPORT_PATH = "/api/v1/admin/admin-import";
const ACCOUNT_IMPORT_PATH = "/api/v1/admin/accounts/imports";

async function request(endpoint, { token, ...options } = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(options.headers || {}),
    },
  });
  const type = response.headers.get("content-type") || "";
  const payload = type.includes("application/json") ? await response.json() : {};
  if (!response.ok) {
    const error = new Error(payload.message || "Request failed. Please try again.");
    error.status = response.status;
    throw error;
  }
  return payload;
}

const post = (path, body, token) => request(path, { method: "POST", body: JSON.stringify(body), token });
async function uploadAdminImport(token, organizationId, file) {
  const form = new FormData(); form.append("organizationId", organizationId); form.append("file", file);
  const response = await fetch(`${API_BASE_URL}${ADMIN_IMPORT_PATH}/uploads`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const payload = await response.json();
  if (!response.ok) { const error = new Error(payload.message || "Unable to upload import file."); error.status = response.status; throw error; }
  return payload;
}
async function uploadAccountImport(token, file) {
  const form = new FormData(); form.append("file", file);
  const response = await fetch(`${API_BASE_URL}${ACCOUNT_IMPORT_PATH}/uploads`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const payload = await response.json();
  if (!response.ok) { const error = new Error(payload.message || "Unable to upload account file."); error.status = response.status; throw error; }
  return payload;
}

export const adminAuthApi = {
  signIn: ({ email, password }) => post(`${ADMIN_AUTH_PATH}/sign-in`, { email, password }),
  login: ({ email, password, role }) => post(role === 'Lead' ? '/api/v1/user/auth/team-lead/login' : `${ADMIN_AUTH_PATH}/login`, { email, password, role }),
  verifyMfa: ({ challengeId, method, code }) => post(`${ADMIN_AUTH_PATH}/mfa/verify`, { challengeId, method, code }),
  sendLoginEmailCode: (challengeId) => post(`${ADMIN_AUTH_PATH}/mfa/email/send`, { challengeId }),
  bootstrap: ({ email, password, displayName }) => post(`${ADMIN_AUTH_PATH}/bootstrap`, { email, password, displayName }),
  me: (token) => request(`${ADMIN_API_PATH}/me`, { token }),
  logout: (token) => post(`${ADMIN_AUTH_PATH}/logout`, {}, token),
  beginTotpEnrollment: (token, method) => post(`${ADMIN_AUTH_PATH}/mfa/totp/enroll`, { method }, token),
  confirmTotpEnrollment: (token, method, code, challengeId) => post(`${ADMIN_AUTH_PATH}/mfa/totp/confirm`, { method, code, challengeId }, token),
  logoutEnrollment: (token) => post(`${ADMIN_AUTH_PATH}/mfa/enrollment/logout`, {}, token),
  resetTotp: (token, code, method) => post(`${ADMIN_AUTH_PATH}/mfa/totp/reset`, { code, method }, token),
  regenerateRecoveryCodes: (token, code) => post(`${ADMIN_AUTH_PATH}/mfa/recovery/regenerate`, { code }, token),
  listAdmins: (token) => request(`${ADMIN_API_PATH}/admins`, { token }),
  listOrganizations: (token) => request(`${ADMIN_API_PATH}/organizations`, { token }),
  createAdmin: (token, details) => post(`${ADMIN_API_PATH}/admins`, details, token),
  getPlatformAudit: (token) => request(`${ADMIN_API_PATH}/platform/audit`, { token }),
  getPlatformReport: (token) => request(`${ADMIN_API_PATH}/platform/report`, { token }),
  uploadAdminImport,
  validateAdminImport: (token, uploadId, mapping) => post(`${ADMIN_IMPORT_PATH}/uploads/${encodeURIComponent(uploadId)}/validate`, { mapping }, token),
  startAdminImport: (token, details) => post(`${ADMIN_IMPORT_PATH}/jobs`, details, token),
  listAdminImports: (token) => request(`${ADMIN_IMPORT_PATH}/jobs`, { token }),
  listAdminImportMappings: (token, organizationId) => request(`${ADMIN_IMPORT_PATH}/mappings?organizationId=${encodeURIComponent(organizationId)}`, { token }),
  saveAdminImportMapping: (token, details) => post(`${ADMIN_IMPORT_PATH}/mappings`, details, token),
  getAdminImport: (token, id) => request(`${ADMIN_IMPORT_PATH}/jobs/${encodeURIComponent(id)}`, { token }),
  retryAdminImport: (token, id) => post(`${ADMIN_IMPORT_PATH}/jobs/${encodeURIComponent(id)}/retry`, {}, token),
  acceptAdminInvitation: (token, password) => post(`${ADMIN_AUTH_PATH}/invitation/accept`, { token, password }),
  async downloadAdminImportTemplate(token) { return downloadImportFile(`${ADMIN_IMPORT_PATH}/template.csv`, token, "administrator-import-template.csv"); },
  async downloadAdminImportErrors(token, id) { return downloadImportFile(`${ADMIN_IMPORT_PATH}/jobs/${encodeURIComponent(id)}/errors.csv`, token, `admin-import-errors-${id}.csv`); },
  addAccountCredentials: (token, details) => post(`${ADMIN_ACCOUNT_PATH}/credentials/mysql`, details, token),
  listDatabaseAccounts: (token) => request(`${ADMIN_ACCOUNT_PATH}/credentials/database`, { token }),
  addMongoAccountCredentials: (token, details) => post(`${ADMIN_ACCOUNT_PATH}/credentials/mongodb`, details, token),
  addPostgresAccountCredentials: (token, details) => post(`${ADMIN_ACCOUNT_PATH}/credentials/postgres`, details, token),
  addMssqlAccountCredentials: (token, details) => post(`${ADMIN_ACCOUNT_PATH}/credentials/mssql`, details, token),
  addOracleAccountCredentials: (token, details) => post(`${ADMIN_ACCOUNT_PATH}/credentials/oracle`, details, token),
  addServerAccount: (token, details) => post(`${ADMIN_ACCOUNT_PATH}/servers/${details.osType === "windows" ? "windows" : "linux-macos"}`, details, token),
  listServerAccounts: (token) => request(`${ADMIN_ACCOUNT_PATH}/servers`, { token }),
  addApiCredential: (token, details) => post(`${ADMIN_ACCOUNT_PATH}/api-credentials`, details, token),
  listApiCredentials: (token) => request(`${ADMIN_ACCOUNT_PATH}/api-credentials`, { token }),
  addWebAccount: (token, details) => post(`${ADMIN_ACCOUNT_PATH}/web-accounts`, details, token),
  listWebAccounts: (token) => request(`${ADMIN_ACCOUNT_PATH}/web-accounts`, { token }),
  addCloudApplicationAccount: (token, details) => post(`${ADMIN_ACCOUNT_PATH}/cloud-applications`, details, token),
  listCloudApplicationAccounts: (token) => request(`${ADMIN_ACCOUNT_PATH}/cloud-applications`, { token }),
  uploadAccountImport,
  validateAccountImport: (token, id) => post(`${ACCOUNT_IMPORT_PATH}/uploads/${encodeURIComponent(id)}/validate`, {}, token),
  startAccountImport: (token, uploadId) => post(ACCOUNT_IMPORT_PATH, { uploadId }, token),
  listAccountImports: (token) => request(ACCOUNT_IMPORT_PATH, { token }),
  getAccountImport: (token, id) => request(`${ACCOUNT_IMPORT_PATH}/${encodeURIComponent(id)}`, { token }),
  retryAccountImport: (token, id) => post(`${ACCOUNT_IMPORT_PATH}/${encodeURIComponent(id)}/retry`, {}, token),
  async downloadAccountImportTemplate(token) { return downloadImportFile(`${ACCOUNT_IMPORT_PATH}/template.csv`, token, "pam-account-import-template.csv"); },
  async downloadAccountImportErrors(token, id) { return downloadImportFile(`${ACCOUNT_IMPORT_PATH}/${encodeURIComponent(id)}/errors.csv`, token, `account-import-report-${id}.csv`); },
};

async function downloadImportFile(path, token, filename) {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) { let payload = {}; try { payload = await response.json(); } catch {} throw new Error(payload.message || "Unable to download file."); }
  const url = URL.createObjectURL(await response.blob()); const link = document.createElement("a"); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url);
}
