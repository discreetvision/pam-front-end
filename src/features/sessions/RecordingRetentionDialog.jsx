import { useEffect, useState } from 'react';
import { Modal } from '../user-management/UserImportDialogs';
import { Field, primary } from '../user-management/UserUi';
import { connectionApi } from '../connections/connectionApi';

const path = '/sessions/recording-retention';

export default function RecordingRetentionDialog({ token, onClose, onSaved }) {
  const [days, setDays] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    connectionApi(token, path)
      .then(result => { if (active) setDays(String(result.days)); })
      .catch(cause => { if (active) setError(cause.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  async function submit(event) {
    event.preventDefault();
    if (loading || saving || !days) return;
    setSaving(true);
    setError('');
    try {
      const result = await connectionApi(token, path, 'PUT', { days: Number(days) });
      onSaved(result.days);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setSaving(false);
    }
  }

  return <Modal title="Recording retention" onClose={() => { if (!saving) onClose(); }}>
    <form className="space-y-4" onSubmit={submit}>
      <p className="text-sm text-slate-600">Applies to new archives. Existing recordings keep their expiration dates.</p>
      <Field label="Retention days">
        <input className="auth-input mt-1" type="number" min={1} max={36500} step={1} required
          value={days} onChange={event => setDays(event.target.value)} disabled={loading || saving} />
      </Field>
      {loading && <p role="status" className="text-sm text-slate-600">Loading retention…</p>}
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      <button className={primary} disabled={loading || saving || !days}>{saving ? 'Saving…' : 'Save retention'}</button>
    </form>
  </Modal>;
}
