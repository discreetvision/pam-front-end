import { isSafeAppPath, navigateApp } from '../../../app/routing/appPath.mjs';

export function navigateUser(path, { replace = false } = {}) {
  if (!isSafeAppPath(path) || !path.startsWith('/user/')) return;
  navigateApp(path.split('#', 1)[0], { replace });
}

export function followUserLink(event, path) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigateUser(path);
}

