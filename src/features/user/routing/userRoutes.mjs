import { isSafeAppPath } from '../../../app/routing/appPath.mjs';

export const userPaths = {
  Dashboard: '/user/dashboard',
  'My Assets': '/user/assets',
  'My Requests': '/user/requests',
  'My Sessions': '/user/sessions',
  Profile: '/user/profile',
};

const idPattern = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';

export function resolveUserRoute(location) {
  const raw = typeof location === 'string' ? location.replace(/^https?:\/\/[^/\\?#\s]+(?=\/|$)/i, '') : '';
  const valid = isSafeAppPath(raw);
  const url = new URL(valid ? raw : '/', 'http://localhost');
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const connection = path.match(new RegExp(`^/user/assets/(${idPattern})/connect$`, 'i'));
  const session = path.match(new RegExp(`^/user/sessions/(${idPattern})$`, 'i'));
  const request = path.match(new RegExp(`^/user/requests/(${idPattern})$`, 'i'));
  const entry = Object.entries(userPaths).find(([, value]) => value === path);
  const newRequest = path === '/user/requests/new';
  const defaultRoute = path === '/user' || path === '/user/login';
  return {
    path,
    tab: connection ? 'My Assets' : session ? 'My Sessions' : newRequest || request ? 'My Requests' : entry?.[0] || 'Dashboard',
    found: Boolean(connection || session || request || entry || newRequest || defaultRoute),
    redirect: defaultRoute ? userPaths.Dashboard : null,
    assetId: connection?.[1] || null,
    sessionId: session?.[1] || (connection ? url.searchParams.get('session') : null) || null,
    mode: url.searchParams.get('interface')==='terminal'?'terminal':'web',
    newRequest,
    requestId: request?.[1] || null,
    page: Math.max(1, Math.min(10000, Number.parseInt(url.searchParams.get('page'), 10) || 1)),
    search: url.searchParams.get('q') || '',
    status: url.searchParams.get('status') || 'all',
    view: url.searchParams.get('view') === 'list' ? 'list' : 'grid',
  };
}

export function withQuery(path, fields) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value && value !== 'all' && !(key === 'view' && value === 'grid')) params.set(key, value);
  }
  return path + (params.size ? `?${params}` : '');
}

export function connectionPath(assignmentId, sessionId, mode) {
  return withQuery(`${userPaths['My Assets']}/${assignmentId}/connect`, { session: sessionId, interface:mode });
}
