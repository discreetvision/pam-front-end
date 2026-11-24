import { useSyncExternalStore } from 'react';
import { resolveRoute } from './routes.mjs';
const subscribe = callback => {
  window.addEventListener('popstate', callback);
  return () => window.removeEventListener('popstate', callback);
};
export function navigateBrowser(path) {
  if (window.location.pathname + window.location.search + window.location.hash === path) return;
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
export function useBrowserRoute() {
  return resolveRoute(useSyncExternalStore(subscribe, () => window.location.pathname));
}
