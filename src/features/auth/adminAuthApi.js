const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:3000").replace(/\/$/, "");

const ADMIN_AUTH_PATH = "/api/v1/admin/auth";
const ADMIN_API_PATH = "/api/v1/admin";
const ADMIN_ACCOUNT_PATH = "/api/v1/admin/accounts";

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

export const adminAuthApi = {
  login: ({ email, password }) => post(`${ADMIN_AUTH_PATH}/login`, { email, password }),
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
  addAccountCredentials: (token, details) => post(`${ADMIN_ACCOUNT_PATH}/credentials/mysql`, details, token),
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
};
