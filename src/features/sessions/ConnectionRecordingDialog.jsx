import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Clock3, Download, LoaderCircle, Play } from 'lucide-react';
import { Modal } from '../user-management/UserImportDialogs';
import { primary, secondary } from '../user-management/UserUi';
import { downloadFile } from '../../shared/api/workspaceApi';
import { fetchConnectionRecording } from '../connections/connectionApi';
import NativeRecordingPlayer from './NativeRecordingPlayer';

export default function ConnectionRecordingDialog({ token, recording, onClose, role = 'admin' }) {
  const formId = useId();
  const reasonId = useId();
  const reasonHelpId = useId();
  const { id, action, asset, format } = recording;
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [recordingBlob, setRecordingBlob] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [indexedBytes, setIndexedBytes] = useState(0);
  const [startedAt, setStartedAt] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [transfer, setTransfer] = useState(null);
  const [playerReady, setPlayerReady] = useState(false);
  const pending = useRef(null);
  const loading = busy || Boolean(recordingBlob && !playerReady && !error);

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (recordingBlob?.type !== 'video/mp4') return;
    const url = URL.createObjectURL(recordingBlob);
    setVideoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recordingBlob]);
  useEffect(() => {
    if (!loading || startedAt === null) return;
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [loading, startedAt]);

  const elapsed = [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
  const total = recordingBlob?.size || transfer?.total;
  const received = recordingBlob ? indexedBytes : transfer?.received;
  const percent = total ? Math.min(100, Math.floor((received || 0) / total * 100)) : null;
  const stage = recordingBlob ? 'Opening player' : transfer ? (action === 'download' ? 'Downloading video' : 'Loading recording')
    : action === 'download' && format === 'guac' ? 'Converting session recording to MP4' : 'Opening secure archive';
  const ready = useCallback(() => setPlayerReady(true), []);
  const fail = useCallback(message => { setError(message); setRecordingBlob(null); }, []);
  const play = action === 'play';
  const title = play ? 'Play session recording' : 'Download session video';
  const Icon = play ? Play : Download;

  async function submit(event) {
    event.preventDefault();
    if (pending.current || reason.trim().length < 10) return;
    const request = new AbortController();
    pending.current = request;
    setSeconds(0);
    setStartedAt(Date.now());
    setTransfer(null);
    setIndexedBytes(0);
    setPlayerReady(false);
    setBusy(true);
    setError('');
    try {
      const video = await fetchConnectionRecording(token, id, play && format !== 'mp4' ? 'play-native' : action, reason, request.signal, progress => {
        if (!request.signal.aborted) setTransfer(progress);
      }, role);
      if (request.signal.aborted) return;
      if (play) setRecordingBlob(video);
      else {
        downloadFile('pam-session-' + id + '.mp4', video);
        onClose();
      }
    } catch (err) {
      if (!request.signal.aborted) setError(err.message);
    } finally {
      pending.current = null;
      if (!request.signal.aborted) setBusy(false);
    }
  }

  return <Modal title={title} subtitle={asset} onClose={onClose}
    className={playerReady ? 'connection-playback-dialog connection-playback-dialog--player' : 'connection-playback-dialog'}
    footer={<>
      <button type="button" className={secondary} onClick={onClose}>{recordingBlob ? 'Close' : 'Cancel'}</button>
      {!recordingBlob && <button type="submit" form={formId} className={primary} disabled={busy || reason.trim().length < 10}>
        <Icon size={16} aria-hidden="true"/>{busy ? 'Preparing…' : play ? 'Open player' : 'Download MP4'}
      </button>}
    </>}>
    {loading && <div className="mb-4 space-y-4 rounded-2xl border border-teal-100 bg-gradient-to-br from-white to-teal-50 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="flex items-center gap-2 text-sm font-medium text-slate-800">
          <LoaderCircle size={16} aria-hidden="true" className="text-teal-700 motion-safe:animate-spin"/>{stage}
        </p>
        <strong className="text-xl tabular-nums text-teal-900">{percent === null ? '' : percent + '%'}</strong>
      </div>
      <progress className="block h-2 w-full accent-teal-700" aria-label={stage} max={100} value={percent ?? undefined}/>
      <div className="flex justify-between gap-2 text-xs tabular-nums text-slate-600">
        <span className="inline-flex items-center gap-1.5"><Clock3 size={14} aria-hidden="true"/>{elapsed} elapsed</span>
        {transfer && !recordingBlob && <span>{(transfer.received / 1048576).toFixed(1)} MB received</span>}
      </div>
    </div>}
    {recordingBlob ? <div className={playerReady ? 'connection-native-recording' : 'sr-only'}>
      {recordingBlob.type === 'video/mp4' ?
        <video aria-label="Session recording" className="w-full" controls src={videoUrl || undefined}
          onLoadedData={ready} onError={() => fail('PAM could not play this MP4 recording.')}/> :
        <NativeRecordingPlayer video={recordingBlob} onIndex={setIndexedBytes} onReady={ready} onError={fail}/>}
    </div> :
      <form id={formId} className="grid gap-2" onSubmit={submit} aria-busy={busy}>
        <label htmlFor={reasonId} className="text-sm font-semibold">{play ? 'Reason for playback' : 'Reason for download'}</label>
        <textarea id={reasonId} aria-describedby={reasonHelpId}
          className="auth-input !h-auto min-h-28 resize-y py-3 leading-6" rows={4} value={reason}
          onChange={event => setReason(event.target.value)} minLength={10} maxLength={500} required disabled={busy}
          placeholder="Example: Review the database change for incident INC-2041." />
        <div className="flex flex-wrap justify-between gap-2 text-xs">
          <p id={reasonHelpId}>Enter at least 10 characters. Your reason is saved in the audit log.</p>
          <span className="ml-auto tabular-nums" aria-label={reason.length + ' of 500 characters'}>{reason.length}/500</span>
        </div>
      </form>}
    {error && <p className="mt-3 text-sm text-rose-800" role="alert">{error}</p>}
  </Modal>;
}
