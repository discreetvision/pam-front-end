import { retryAfterSeconds } from './retryAfter.mjs';
const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/$/, '') + '/api/v1/admin/connections';
export async function watchConnectionSession(token, sessionId, reason, signal) {
  const response = await fetch(base + '/sessions/' + encodeURIComponent(sessionId) + '/watch-live', {
    method: 'POST', cache: 'no-store', signal,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ reason }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || 'Live viewing is unavailable.');
  }
  if (!response.body || !response.headers.get('Content-Type')?.startsWith('text/event-stream')) {
    throw new Error('PAM returned an invalid live stream.');
  }
  return response.body;
}
export async function fetchConnectionRecording(token, sessionId, action, reason, signal, onProgress) {
  const response = await fetch(base + '/sessions/' + encodeURIComponent(sessionId) + '/recording', {
    method: 'POST', cache: 'no-store', signal,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: action === 'play-native' ? 'application/octet-stream' : 'video/mp4' },
    body: JSON.stringify({ action, reason }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || 'Unable to prepare this recording.');
  }
  const contentType = action === 'play-native' ? 'application/octet-stream' : 'video/mp4';
  if (!response.headers.get('Content-Type')?.startsWith(contentType)) throw new Error('PAM returned an invalid video response.');
  if (!response.body || !onProgress) return response.blob();
  const total = Number(response.headers.get('Content-Length')) || null;
  let received = 0;
  let reported = 0;
  const interval = total ? Math.max(1, Math.ceil(total / 100)) : 262144;
  const progress = new TransformStream({
    start() { onProgress({ received, total }); },
    transform(chunk, controller) {
      received += chunk.byteLength;
      if (received - reported >= interval) {
        reported = received;
        onProgress({ received, total });
      }
      controller.enqueue(chunk);
    },
    flush() { onProgress({ received, total }); },
  });
  return new Response(response.body.pipeThrough(progress), {
    headers: { 'Content-Type': contentType },
  }).blob();
}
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
