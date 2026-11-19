export function navigateUser(path, { replace = false } = {}) {
  if (!path.startsWith('/user/') || path.startsWith('//')) return;
  const target = new URL(path, window.location.origin);
  if (target.origin !== window.location.origin || !target.pathname.startsWith('/user/')) return;
  const destination = target.pathname + target.search;
  if (window.location.pathname + window.location.search === destination) return;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', destination);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function followUserLink(event, path) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigateUser(path);
}

