import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRoute, pagePath, userPaths, accountPaths } from '../src/features/pam/routes.mjs';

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
  const pages = ['Dashboard', 'Privileged accounts', 'Users & groups', 'Integrations', 'Organizations', 'Audit logs', 'Active sessions', 'Reports', 'Admin onboarding', 'Bulk admin import', 'PAM', 'Cloud Asset', 'Risk Analysis', 'Vendor Access', 'EPM', 'Customer organizations', 'Admin audit', 'Security settings', 'Identity providers', 'Roles & policies'];
  assert.equal(new Set(pages.map(pagePath)).size, pages.length);
  for (const page of pages) assert.equal(resolveRoute(pagePath(page)).page, page);
  assert.equal(resolveRoute('/').page, 'Dashboard');
  assert.equal(resolveRoute('/missing').found, false);
});
