const base = `${(import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')}/api/v1/admin/directories`;
export async function directoryApi(token, path = '', method = 'GET', body) {
  let response;
  try { response = await fetch(`${base}${path}`, { method, cache: 'no-store', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }); }
  catch { throw new Error('Cannot reach the directory service. Check your connection and retry.'); }
  let payload;
  try { payload = await response.json(); }
  catch { throw new Error(`Unexpected directory service response (${response.status}). Refresh the connection list before retrying.`); }
  if (!response.ok) {
    const explanations = {
      DIRECTORY_TARGET_NOT_ALLOWED: 'Ask your operator to allow this directory hostname and port in DIRECTORY_ALLOWED_TARGETS.',
      DIRECTORY_ADDRESS_NOT_ALLOWED: 'The directory IP is blocked or is missing from DIRECTORY_ALLOWED_IPS. Ask your operator to verify its DNS and egress policy.',
      DIRECTORY_INDEPENDENT_APPROVER_REQUIRED: 'A different organization administrator must approve this request.',
      DIRECTORY_APPROVED_GROUP_MAPPING_REQUIRED: 'Approve a matching group mapping for the selected role first. The user must currently belong to that group.',
      DIRECTORY_CONNECTION_OR_SEARCH_FAILED: 'Unable to bind or search. Check the endpoint, trusted CA, bind credentials and directory read permissions.',
      DIRECTORY_JOB_ALREADY_PENDING: 'A job is already queued or running for this connection. Check synchronization history.',
      DIRECTORY_SMTP_REQUIRED: 'Configure application email delivery before approving invitations.',
      DIRECTORY_KEY_NOT_CONFIGURED: 'The directory encryption key is not configured on the API.',
      DIRECTORY_SOURCE_IN_USE: 'This connection has imported identities. Create a separate connection to use a different directory source.',
    };
    throw Object.assign(new Error(explanations[payload.message] || payload.message || 'Directory request failed'), { status: response.status, errors: payload.errors });
  }
  return payload;
}
