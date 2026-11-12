export const userPaths = { 'All users': '/users', 'Add manually': '/users/new', 'Import from file': '/users/files', 'From directory': '/users/active-directory', 'Login monitoring': '/users/login-activity', 'Import history': '/users/files/history' };
export const accountPaths = { 'Discover accounts': '/accounts', 'Add manually': '/accounts/new', 'Import from files': '/accounts/files', 'Import from directory': '/accounts/directory' };
const pages = [
  ['Dashboard', '/dashboard', 'Dashboard'], ['Privileged accounts', '/accounts', 'Account'],
  ['Users & groups', '/users', 'Users'], ['Integrations', '/connections', 'Connections'],
  ['Organizations', '/vendors', 'Vendors'], ['Audit logs', '/audit', 'Audit'],
  ['Active sessions', '/sessions', 'Sessions'], ['Reports', '/reports', 'Report'],
  ['Admin onboarding', '/admins', 'Admins'], ['Bulk admin import', '/admins/import', 'Bulk import'],
  ['PAM', '/pam', 'Dashboard'], ['Cloud Asset', '/cloud-assets', 'Dashboard'],
  ['Risk Analysis', '/risk-analysis', 'Dashboard'], ['Vendor Access', '/vendor-access', 'Dashboard'],
  ['EPM', '/epm', 'Dashboard'], ['Customer organizations', '/organizations', 'Admins'],
  ['Admin audit', '/admins/audit', 'Audit'], ['Security settings', '/settings/security', 'Dashboard'],
  ...['Departments', 'Identity providers', 'Access requests', 'Roles & policies', 'Approval workflows', 'Access reviews', 'Assets', 'Credential vault', 'Password rotation', 'Session recordings', 'MFA policies', 'System settings'].map(page => [page, '/' + page.toLowerCase().replaceAll(' & ', '-').replaceAll(' ', '-'), 'Dashboard']),
];
export function pagePath(page) { return pages.find(row => row[0] === page)?.[1] || '/dashboard'; }
export function resolveRoute(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  const userTab = Object.keys(userPaths).find(key => userPaths[key] === path);
  const accountTab = Object.keys(accountPaths).find(key => accountPaths[key] === path);
  const match = userTab ? ['Users & groups', path, 'Users'] : accountTab ? ['Privileged accounts', path, 'Account'] : pages.find(row => row[1] === path);
  return { page: match?.[0] || 'Dashboard', top: match?.[2] || 'Dashboard', userTab: userTab || 'All users', accountTab: accountTab || 'Discover accounts', found: Boolean(match) || path === '/' };
}
