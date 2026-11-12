const base = `${(import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')}/api/v1/admin/users`;
export async function userApi(token, path = '', method = 'GET', body) {
  const multipart = body instanceof FormData;
  let response;
  try { response = await fetch(`${base}${path}`, { method, cache: 'no-store', headers: { Authorization: `Bearer ${token}`, ...(!multipart ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: multipart ? body : JSON.stringify(body) } : {}) }); }
  catch { throw new Error('Cannot reach the server. Check your connection and import history before retrying.'); }
  let payload;
  try { payload = await response.json(); }
  catch { throw new Error(`The server returned an unexpected response (${response.status}). Check import history before retrying.`); }
  if (!response.ok) {
    const details = payload.errors?.map(item => `${item.field}: ${item.message}`).join('; ');
    throw Object.assign(new Error([payload.message || 'Unable to complete the user request.', details].filter(Boolean).join(' ')), { status: response.status, code: payload.code, errors: payload.errors, details: payload.details, requestId: payload.requestId });
  }
  return payload;
}
