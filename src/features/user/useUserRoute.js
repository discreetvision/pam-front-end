import { useEffect, useSyncExternalStore } from 'react';
import { resolveUserRoute } from './userRoutes.mjs';

const subscribe = callback => {
  window.addEventListener('popstate', callback);
  return () => window.removeEventListener('popstate', callback);
};

export { navigateUser, followUserLink } from './userNavigation.mjs';
import { navigateUser } from './userNavigation.mjs';

export default function useUserRoute({ canonicalize = true, updateTitle = true } = {}) {
  const location = useSyncExternalStore(subscribe, () => window.location.pathname + window.location.search);
  const route = resolveUserRoute(location);
  useEffect(() => {
    if (route.redirect && canonicalize) navigateUser(route.redirect, { replace: true });
  }, [route.redirect, canonicalize]);
  useEffect(() => {
    if (!updateTitle) return;
    const previous = document.title;
    document.title = `${route.found ? route.tab : 'Page not found'} | Kubernesis PAM`;
    return () => { document.title = previous; };
  }, [route.tab, route.found, updateTitle]);
  return route;
}
