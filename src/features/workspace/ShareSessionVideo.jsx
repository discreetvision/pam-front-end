import { useEffect, useRef, useState } from 'react';
import { MonitorUp, Square } from 'lucide-react';

const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const framePeriod = 2500;

export default function ShareSessionVideo({ token, sessionId, lead = false }) {
  const media = navigator.mediaDevices;
  const supported = Boolean(media?.getDisplayMedia && media.setCaptureHandleConfig);
  const endpoint = base + (lead ? '/api/v1/admin/smart-groups/runtime' : '/api/v1/user') +
    '/sessions/' + encodeURIComponent(sessionId) + '/live-video';
  const [sharing, setSharing] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const state = useRef(null);

  function stop() {
    const capture = state.current;
    if (!capture) return;
    state.current = null;
    clearTimeout(capture.timer);
    capture.request.abort();
    capture.stream?.getTracks().forEach(track => track.stop());
    if (capture.video) capture.video.srcObject = null;
    media.setCaptureHandleConfig({ handle: '', permittedOrigins: [] });
    if (capture.published) void fetch(endpoint, {
      method: 'DELETE', headers: { Authorization: 'Bearer ' + token },
      keepalive: true,
    }).catch(() => {});
  }

  useEffect(() => () => stop(), [endpoint, token]);

  async function start() {
    if (!supported || state.current) return;
    setError('');
    setStarting(true);
    const capture = { request: new AbortController() };
    state.current = capture;
    const failed = message => {
      if (state.current !== capture) return;
      stop();
      setSharing(false);
      setStarting(false);
      if (message) setError(message);
    };
    try {
      const handle = crypto.randomUUID();
      media.setCaptureHandleConfig({ handle, permittedOrigins: [location.origin] });
      capture.stream = await media.getDisplayMedia({
        video: { frameRate: { ideal: 2, max: 5 } }, audio: false,
        preferCurrentTab: true, selfBrowserSurface: 'include',
        surfaceSwitching: 'exclude', monitorTypeSurfaces: 'exclude',
      });
      if (state.current !== capture) {
        capture.stream.getTracks().forEach(track => track.stop());
        return;
      }
      const track = capture.stream.getVideoTracks()[0];
      const matches = () => track?.getCaptureHandle?.()?.handle === handle;
      if (!matches()) return failed('Select this PAM tab to share the console.');
      track.addEventListener('ended', () => failed());
      track.addEventListener('capturehandlechange', () => { if (!matches()) failed('Tab sharing stopped.'); });
      const video = document.createElement('video');
      capture.video = video;
      video.srcObject = capture.stream;
      video.muted = true;
      video.playsInline = true;
      await video.play();
      if (state.current !== capture) return;

      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      setSharing(true);
      setStarting(false);
      async function upload() {
        if (state.current !== capture || !matches()) return failed();
        try {
          if (video.videoWidth && video.videoHeight) {
            const scale = Math.min(1, 960 / video.videoWidth, 540 / video.videoHeight);
            canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
            canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const frame = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .72));
            if (state.current !== capture || !matches()) return;
            if (!frame || frame.size > 220 * 1024) throw new Error('The shared frame is too large.');
            const response = await fetch(endpoint, {
              method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'image/jpeg' },
              body: frame, signal: AbortSignal.any([capture.request.signal, AbortSignal.timeout(5000)]),
            });
            if (!response.ok) throw new Error(response.status === 404 ? 'The console session ended or was paused.' : 'Live sharing is unavailable.');
            capture.published = true;
          }
          if (state.current === capture) capture.timer = setTimeout(upload, framePeriod);
        } catch (failure) { failed(failure.message); }
      }
      void upload();
    } catch (failure) {
      failed(failure.name === 'NotAllowedError' ? 'Tab sharing was canceled.' : 'Unable to share this PAM tab.');
    }
  }

  return <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
    <button type="button" className="rw-action" disabled={starting || !supported}
      onClick={sharing ? () => { stop(); setSharing(false); } : start}>
      {sharing ? <Square size={14} aria-hidden="true"/> : <MonitorUp size={14} aria-hidden="true"/>}
      {sharing ? 'Stop sharing' : starting ? 'Select this tab…' : 'Share this tab with Admin'}
    </button>
    {sharing && <span role="status">Sharing live</span>}
    {!supported && <span>Live sharing requires Chrome or Edge.</span>}
    {error && <span role="alert">{error}</span>}
  </div>;
}
