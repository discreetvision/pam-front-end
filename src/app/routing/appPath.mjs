// Check the original path before browser history or URL parsing normalizes it.
export function isSafeAppPath(target) {
  if (typeof target !== 'string') return false;
  const [path] = target.split(/[?#]/, 1);
  if (!path.startsWith('/') || path.startsWith('//') || /[\x00-\x1f\x7f]/.test(target)) return false;
  try {
    return path.split('/').every(segment => {
      const decoded = decodeURIComponent(segment);
      return decoded !== '.' && decoded !== '..' && !/[/%\\\x00-\x1f\x7f]/.test(decoded);
    });
  } catch {
    return false;
  }
}

export function navigateApp(path, { replace = false } = {}) {
  if (!isSafeAppPath(path)) return;
  const { pathname, search, hash } = window.location;
  if (pathname + search + (hash || '') === path) return;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
