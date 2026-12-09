export function retryAfterSeconds(value, now = Date.now()) {
  if (value == null || !String(value).trim()) return 60;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds >= 0 ? Math.max(1, Math.ceil(seconds)) : 60;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(1, Math.ceil((date - now) / 1000)) : 60;
}
