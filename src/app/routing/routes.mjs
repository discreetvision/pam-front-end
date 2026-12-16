import { isSafeAppPath } from './appPath.mjs';

export const connectionPaths = { connections: "/connections", aws: "/connections/aws", assets: "/connections/assets", sessions: "/connections/sessions" };
export const awsConnectionPath = accountId => accountId ? connectionPaths.aws + '/' + encodeURIComponent(accountId) : connectionPaths.aws;
export const userPaths = { 'All users': '/users', 'Add manually': '/users/new', 'Import from file': '/users/files', 'From directory': '/users/active-directory', 'Login monitoring': '/users/login-activity', 'Import history': '/users/files/history' };
export const accountPaths = { 'Discover accounts': '/accounts', 'Add manually': '/accounts/new', 'Import from files': '/accounts/files', 'Import from directory': '/accounts/directory' };
const pages = [
  ['Dashboard', '/dashboard', 'Dashboard'], ['Privileged accounts', '/accounts', 'Account'],
  ['Users & groups', '/users', 'Users'], ['Agents', '/agents', 'Agents'], ...['new','files','directory','activity'].map(tab=>['Agents','/agents/'+tab,'Agents']), ['Smart Group', '/smart-groups/assets', 'Smart Group'], ['Integrations', '/connections', 'Connections'],
  ['Organizations', '/vendors', 'Vendors'], ['Audit logs', '/audit', 'Audit'],
  ['Reports', '/reports', 'Report'],
  ['Admin onboarding', '/admins', 'Admins'], ['Bulk admin import', '/admins/import', 'Bulk import'],
  ['PAM', '/pam', 'Dashboard'], ['Cloud Asset', '/cloud-assets', 'Dashboard'],
  ['Risk Analysis', '/risk-analysis', 'Dashboard'], ['Vendor Access', '/vendor-access', 'Dashboard'],
  ['EPM', '/epm', 'Dashboard'], ['Customer organizations', '/organizations', 'Admins'],
  ['Admin audit', '/admins/audit', 'Audit'], ['Security settings', '/settings/security', 'Dashboard'],
  ['Vault Security', '/settings/vault-security', 'Dashboard'],
  ...['Departments', 'Identity providers', 'Access requests', 'Roles & policies', 'Approval workflows', 'Access reviews', 'Assets', 'Credential vault', 'Password rotation', 'Session recordings', 'MFA policies', 'System settings'].map(page => [page, '/' + page.toLowerCase().replaceAll(' & ', '-').replaceAll(' ', '-'), 'Dashboard']),
];
export function pagePath(page) { return page === 'Active sessions' ? connectionPaths.sessions : pages.find(row => row[0] === page)?.[1] || '/dashboard'; }

export const platformNavigation = [
  { page: 'Dashboard', label: 'Dashboard' },
  { page: 'Customer organizations', label: 'Tenants' },
  { page: 'Admin onboarding', label: 'Tenant administrators' },
  { page: 'Admin audit', label: 'Platform audit' },
  { page: 'Reports', label: 'Platform reports' },
  { page: 'Security settings', label: 'My security' },
];

export function isPlatformPage(page) {
  return platformNavigation.some(item => item.page === page);
}

export function platformRedirect(route) {
  return route.found && isPlatformPage(route.page) ? null : pagePath('Dashboard');
}

export const tenantDetailPath = id => `${pagePath('Customer organizations')}/${encodeURIComponent(id)}`;

export function resolveRoute(pathname) {
  const valid = isSafeAppPath(pathname);
  let path = valid ? pathname.replace(/\/+$/, '') || '/' : '';
  const tenantId = path.match(/^\/organizations\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i)?.[1];
  if (tenantId) return { ...resolveRoute(pagePath('Customer organizations')), tenantId };
  if (path === "/sessions") path = connectionPaths.sessions;
  if (path === "/connections/groups") path = "/connections/assets";
  if (["/connections/account-assignments", "/connections/user-assignments"].includes(path)) path = "/smart-groups/assignments";
  const smartRoute = path.match(/^\/smart-groups(?:\/(assets|users|assignments))?(?:\/(new|[a-f0-9-]{36}))?(?:\/(edit))?$/i);
  const awsRoute = path.match(/^\/connections\/aws\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i);
  const connectionView = awsRoute ? 'aws' : Object.keys(connectionPaths).find(key => connectionPaths[key] === path);
  const mongoRoute = path.match(/^\/connections\/mongodb\/([a-f0-9-]{36})$/i);
  const sqlRoute = path.match(/^\/connections\/sql\/([a-f0-9-]{36})$/i);
  const mysqlRoute = path.match(/^\/connections\/mysql\/([a-f0-9-]{36})$/i);
  const userTab = Object.keys(userPaths).find(key => userPaths[key] === path);
  const accountTab = Object.keys(accountPaths).find(key => accountPaths[key] === path);
  const match = smartRoute ? ['Smart Group', path, 'Smart Group'] : mongoRoute ? ['MongoDB console', path, 'Connections'] : sqlRoute ? ['SQL console', path, 'Connections'] : mysqlRoute ? ['MySQL console', path, 'Connections'] : connectionView ? ['Integrations', path, 'Connections'] : userTab ? ['Users & groups', path, 'Users'] : accountTab ? ['Privileged accounts', path, 'Account'] : pages.find(row => row[1] === path);
  return { smartView: smartRoute?.[1] || 'assets', smartId: smartRoute?.[2] !== 'new' ? smartRoute?.[2] : null, smartAction: smartRoute?.[3] || (smartRoute?.[2] === 'new' ? 'new' : null), consoleSessionId: mongoRoute?.[1] || mysqlRoute?.[1] || sqlRoute?.[1], awsAccountId: awsRoute?.[1], connectionView: connectionView || 'connections', page: match?.[0] || 'Dashboard', top: match?.[2] || 'Dashboard', userTab: userTab || 'All users', accountTab: accountTab || 'Discover accounts', found: Boolean(match) || path === '/' };
}
