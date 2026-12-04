import { useSyncExternalStore } from 'react';
import { resolveRoute } from './routes.mjs';
export { navigateApp as navigateBrowser } from '../../app/appPath.mjs';
const subscribe = callback => {
  window.addEventListener('popstate', callback);
  return () => window.removeEventListener('popstate', callback);
};
export function useBrowserRoute() {
  return resolveRoute(useSyncExternalStore(subscribe, () => window.location.pathname));
}
