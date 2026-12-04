import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRoute, pagePath, userPaths, accountPaths, connectionPaths, platformNavigation, platformRedirect, tenantDetailPath } from '../src/features/pam/routes.mjs';

test('tenant details have a stable platform URL and invalid IDs fall back', () => {
  const id = '01234567-89ab-4cde-8fab-0123456789ab';
  const route = resolveRoute(tenantDetailPath(id));
  assert.equal(route.tenantId, id);
  assert.equal(route.page, 'Customer organizations');
  assert.equal(platformRedirect(route), null);
  assert.equal(platformRedirect(resolveRoute('/organizations/invalid')), '/dashboard');
});

test('platform navigation opens only the supported super-admin pages', () => {
  for (const { page } of platformNavigation) {
    const route = resolveRoute(pagePath(page));
    assert.equal(route.page, page);
    assert.equal(platformRedirect(route), null);
  }
  for (const path of ['/accounts', '/users', '/admins/import', '/smart-groups/assets', '/connections', '/settings/vault-security', '/unknown']) {
    assert.equal(platformRedirect(resolveRoute(path)), '/dashboard');
  }
});
test('Connections views have refreshable browser URLs', () => {
  for (const [view, path] of Object.entries(connectionPaths)) { assert.equal(resolveRoute(path).connectionView, view); assert.equal(resolveRoute(path).top, 'Connections'); }
});

test('removed Asset groups URLs open Assets and are absent from section navigation', () => {
  assert.equal(connectionPaths.groups, undefined);
  assert.equal(resolveRoute('/connections/groups').connectionView, 'assets');
  assert.equal(resolveRoute('/connections/groups/').top, 'Connections');
});
test('MySQL console URLs restore the session and Connections navigation', () => {
  const id = '01234567-89ab-4cde-8fab-0123456789ab';
  assert.equal(resolveRoute('/connections/mysql/'+id).page, 'MySQL console');
  assert.equal(resolveRoute('/connections/mysql/'+id).consoleSessionId, id);
  assert.equal(resolveRoute('/connections/mysql/'+id).top, 'Connections');
});
test('MongoDB console URLs restore the session and Connections navigation', () => {
  const id = '01234567-89ab-4cde-8fab-0123456789ab';
  const route = resolveRoute('/connections/mongodb/'+id);
  assert.equal(route.page, 'MongoDB console');
  assert.equal(route.consoleSessionId, id);
  assert.equal(route.top, 'Connections');
});

test('all user URLs resolve to their own tab and Users navigation', () => {
  for (const [tab, path] of Object.entries(userPaths)) {
    const route = resolveRoute(path);
    assert.equal(route.page, 'Users & groups');
    assert.equal(route.top, 'Users');
    assert.equal(route.userTab, tab);
    assert.equal(resolveRoute(path + '/').userTab, tab);
  }
});
test('account URLs restore the selected account tab', () => {
  for (const [tab, path] of Object.entries(accountPaths)) {
    assert.equal(resolveRoute(path).accountTab, tab);
    assert.equal(resolveRoute(path).top, 'Account');
  }
});
test('main navigation pages round-trip through their browser URLs', () => {
  const pages = ['Dashboard', 'Privileged accounts', 'Users & groups', 'Integrations', 'Organizations', 'Audit logs', 'Reports', 'Admin onboarding', 'Bulk admin import', 'PAM', 'Cloud Asset', 'Risk Analysis', 'Vendor Access', 'EPM', 'Customer organizations', 'Admin audit', 'Security settings', 'Identity providers', 'Roles & policies'];
  assert.equal(new Set(pages.map(pagePath)).size, pages.length);
  for (const page of pages) assert.equal(resolveRoute(pagePath(page)).page, page);
  assert.equal(resolveRoute('/').page, 'Dashboard');
  assert.equal(resolveRoute('/missing').found, false);
});

test('shared SQL console URLs restore Connections navigation and the session ID', () => {
  const id = 'ebc8e30a-31d7-4298-a5d6-4aa8683f99d0';
  const route = resolveRoute('/connections/sql/' + id);
  assert.equal(route.page, 'SQL console');
  assert.equal(route.top, 'Connections');
  assert.equal(route.consoleSessionId, id);
});

test('a saved AWS asset deep link opens Connections for that broker account', () => {
  const id = '01234567-89ab-4cde-8fab-0123456789ab';
  const route = resolveRoute(connectionPaths.aws + '/' + id);
  assert.equal(route.connectionView, 'aws');
  assert.equal(route.awsAccountId, id);
  assert.equal(route.top, 'Connections');
  assert.equal(resolveRoute(connectionPaths.aws + '/invalid').found, false);
});


test('legacy sessions opens the Connections Sessions view', () => {
  assert.deepEqual(resolveRoute('/sessions'), resolveRoute('/connections/sessions'));
  assert.equal(pagePath('Active sessions'), '/connections/sessions');
});
