import { useEffect, useState } from 'react';
import { Cloud, Copy, ExternalLink } from 'lucide-react';
import { workspaceApi } from '../../shared/api/workspaceApi';
import { Modal } from '../user-management/UserImportDialogs';
import { connectionLocation } from '../session-access/browserLocation';

export default function AwsRoleConnect({ resource, token, root, endpoint, onIssued }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const { awsRole: role, smart } = resource;
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), Math.max(0, Date.parse(result.expiresAt) - Date.now()));
    return () => clearTimeout(timer);
  }, [result]);
  if (!role || !['connect', 'manage'].includes(smart.level)) return null;

  function close() {
    if (busy) return;
    setOpen(false); setResult(null); setReason(''); setError(''); setCopied(false);
  }
  async function connect(event) {
    event.preventDefault();
    const mode = event.nativeEvent.submitter?.value || 'console';
    setBusy(true); setError(''); setResult(null); setCopied(false);
    try {
      setResult(await workspaceApi(endpoint || root + '/aws/' + resource.id + '/connect', token, 'POST',
        { reason, mode, ...await connectionLocation(resource) }));
      onIssued?.();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  }
  const exports = result?.credentials && [
    ['AWS_ACCESS_KEY_ID', result.credentials.accessKeyId],
    ['AWS_SECRET_ACCESS_KEY', result.credentials.secretAccessKey],
    ['AWS_SESSION_TOKEN', result.credentials.sessionToken],
    ['AWS_DEFAULT_REGION', role.region],
  ].map(([name, value]) => "export " + name + "='" + value.replaceAll("'", "'\"'\"'") + "'").join('\n');

  return <>
    <button type="button" className="rw-action rw-primary" disabled={!smart.eligible} onClick={() => setOpen(true)}><Cloud size={15}/> Connect to AWS</button>
    {open && <Modal title={role.name + ' access'} subtitle={'AWS account ' + role.accountId} onClose={close}>
      <form className="rw-form" onSubmit={connect}>
        <p>Session duration up to {role.minutes} minutes.</p>
        {smart.locationRequired && <p>Connecting requires your current location.</p>}
        <label>Business reason or ticket<textarea minLength={10} maxLength={1000} required value={reason}
          onChange={event => setReason(event.target.value)} disabled={busy}/></label>
        {error && <p className="rw-message rw-error" role="alert">{error}</p>}
        <div className="rw-inline">
          <button className="rw-action rw-primary" value="console" disabled={busy}>Prepare console link</button>
          <button className="rw-action" value="cli" disabled={busy}>Get CLI credentials</button>
        </div>
        {busy && <p role="status">Requesting AWS access…</p>}
        {result && <div className="space-y-3 rounded-lg border p-3">
          <p className="text-sm">Expires {new Date(result.expiresAt).toLocaleString()}</p>
          {result.url && <a className="rw-action rw-primary" href={result.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/> Open AWS Console</a>}
          {exports && <><textarea aria-label="Temporary AWS CLI exports" rows={5} readOnly className="w-full font-mono text-xs" value={exports}/><button type="button"
            className="rw-action" onClick={() => navigator.clipboard.writeText(exports).then(() => setCopied(true), () => setError('Copy the exports from the text box.'))}><Copy size={14}/>{copied ? 'Copied' : 'Copy exports'}</button></>}
        </div>}
      </form>
    </Modal>}
  </>;
}
