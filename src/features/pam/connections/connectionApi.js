import { retryAfterSeconds } from './retryAfter.mjs';
const apiRoot = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/$/, '') + '/api/v1';
const base = apiRoot + '/admin/connections';
export async function watchConnectionSession(token, sessionId, reason, signal, role) {
  const viewer = role === 'team-lead' ? apiRoot + '/team-lead/session-evidence' : base;
  const response = await fetch(viewer + '/sessions/' + encodeURIComponent(sessionId) + '/watch-live', {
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
export async function fetchConnectionRecording(token, sessionId, action, reason, signal, onProgress, role = 'admin') {
  const endpoint = role === 'admin' ? base : apiRoot + '/' + role + '/session-evidence';
  let response;
  try {
    response = await fetch(endpoint + '/sessions/' + encodeURIComponent(sessionId) + '/recording', {
      method: 'POST', cache: 'no-store', signal,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: action === 'play-native' ? 'application/octet-stream' : 'video/mp4' },
      body: JSON.stringify({ action, reason }),
    });
  } catch {
    signal?.throwIfAborted();
    throw new Error('Could not connect to PAM. Check your connection and try again.');
  }
  if (response.status === 401) throw new Error('Your sign-in session expired. Sign in again to access the recording.');
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const retry = response.headers.get('Retry-After');
    throw new Error(response.status === 429
      ? 'Too many requests. Try again in ' + retryAfterSeconds(retry) + ' seconds.'
      : error?.message || 'Unable to prepare this recording. Please try again.');
  }
  const contentType = action === 'play-native' ? 'application/octet-stream' : 'video/mp4';
  if (!response.headers.get('Content-Type')?.startsWith(contentType)) throw new Error('PAM returned an invalid video response.');
  const total = Number(response.headers.get('Content-Length')) || null;
  let received = 0;
  let reported = 0;
  const interval = total ? Math.max(1, Math.ceil(total / 100)) : 262144;
  const progress = new TransformStream({
    start() { onProgress?.({ received, total }); },
    transform(chunk, controller) {
      received += chunk.byteLength;
      if (received - reported >= interval) {
        reported = received;
        onProgress?.({ received, total });
      }
      controller.enqueue(chunk);
    },
    flush() { onProgress?.({ received, total }); },
  });
  try {
    const video = response.body
      ? await new Response(response.body.pipeThrough(progress), { headers: { 'Content-Type': contentType } }).blob()
      : await response.blob();
    if (!video.size || (total && video.size !== total)) throw new Error('Incomplete recording');
    return video;
  } catch {
    signal?.throwIfAborted();
    throw new Error('The recording transfer was interrupted. Try again to download the full video.');
  }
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
