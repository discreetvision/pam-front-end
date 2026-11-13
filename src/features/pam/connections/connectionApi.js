import { retryAfterSeconds } from './retryAfter.mjs';
const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/$/, '') + '/api/v1/admin/connections';
export async function connectionApi(token, path = '', method = 'GET', body) {
  let response;
  try { response = await fetch(base + path, { method, cache: 'no-store', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }); }
  catch { throw new Error('Cannot reach the server. Check your connection and refresh before retrying.'); }
  let result;
  try { result = await response.json(); } catch { result = null; }
  if (!response.ok) throw Object.assign(new Error(response.status === 429 ? 'Rate limit reached. Wait for the countdown.' : [result?.message, ...(result?.errors || []).map(error => `${error.field}: ${error.message}`)].filter(Boolean).join(' ') || 'Connection request failed.'), { status: response.status, code: result?.code, ...(response.status === 429 ? { retryAfterSeconds: retryAfterSeconds(response.headers.get('Retry-After')) } : {}) });
  if (!result) throw new Error(`Unexpected server response (${response.status}).`);
  return result;
}
