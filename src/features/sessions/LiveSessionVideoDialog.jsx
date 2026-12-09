import { useEffect, useRef, useState } from 'react';
import { MonitorPlay } from 'lucide-react';
import { Modal } from '../user-management/UserImportDialogs';
import { Field, primary, secondary } from '../user-management/UserUi';
import { watchConnectionSession } from '../connections/connectionApi';

export default function LiveSessionVideoDialog({ token, session, onClose, role }) {
  const [reason, setReason] = useState('');
  const [watching, setWatching] = useState(false);
  const [frame, setFrame] = useState('');
  const [error, setError] = useState('');
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function watch(event) {
    event.preventDefault();
    if (pending.current || reason.trim().length < 10) return;
    const request = new AbortController();
    pending.current = request;
    setWatching(true);
    setError('');
    try {
      const stream = await watchConnectionSession(token, session.id, reason, request.signal, role);
      let buffer = '';
      for await (const piece of stream.pipeThrough(new TextDecoderStream())) {
        buffer += piece;
        let end;
        while ((end = buffer.indexOf('\n\n')) !== -1) {
          const event = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          if (event.startsWith('data: ')) setFrame(event.slice(6));
        }
      }
      if (!request.signal.aborted) setError('The live view ended.');
    } catch (failure) {
      if (!request.signal.aborted) setError(failure.message);
    } finally {
      pending.current = null;
      if (!request.signal.aborted) {
        setFrame('');
        setWatching(false);
      }
    }
  }

  return <Modal title="Live session" subtitle={session.asset} onClose={onClose}
    footer={<button type="button" className={secondary} onClick={onClose}>Close</button>}>
    {watching ? <div className="connection-recording-player grid place-items-center text-white" aria-live="off">
      {frame ? <img className="h-full w-full object-contain" src={'data:image/jpeg;base64,' + frame} alt="Live PAM console"/> :
        <p role="status">Waiting for a live recording frame…</p>}
    </div> : <form className="space-y-4" onSubmit={watch}>
      <Field label="Reason for viewing">
        <textarea className="auth-input" value={reason} onChange={event => setReason(event.target.value)}
          minLength={10} maxLength={500} required placeholder="At least 10 characters"/>
      </Field>
      <button className={primary} disabled={reason.trim().length < 10}>
        <MonitorPlay size={15} aria-hidden="true"/> Watch live
      </button>
    </form>}
    {error && <p className="mt-3 text-sm text-rose-800" role="alert">{error}</p>}
  </Modal>;
}
