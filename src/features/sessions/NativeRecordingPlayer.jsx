import { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, Pause, Play } from 'lucide-react';

const timecode = ms => {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
};

export default function NativeRecordingPlayer({ video, onIndex, onReady, onError }) {
  const box = useRef(null);
  const screen = useRef(null);
  const player = useRef(null);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let observer;
    async function setup() {
      const { default: Guacamole } = await import('guacamole-common-js');
      if (cancelled) return;
      const recording = new Guacamole.SessionRecording(video);
      player.current = recording;
      const display = recording.getDisplay();
      const container = screen.current;
      container.replaceChildren(display.getElement());
      function fit() {
        const width = display.getWidth();
        const height = display.getHeight();
        if (width && height && container.clientWidth && container.clientHeight) {
          const maxScale = document.fullscreenElement === box.current ? Infinity : 1;
          display.scale(Math.min(container.clientWidth / width, container.clientHeight / height, maxScale));
        }
      }
      observer = new ResizeObserver(fit);
      observer.observe(container);
      display.onresize = fit;
      recording.onerror = () => { if (!cancelled) onError('PAM could not open the archived recording.'); };
      recording.onprogress = (_duration, bytes) => { if (!cancelled) onIndex(bytes); };
      recording.onseek = value => { if (!cancelled) setPosition(value); };
      recording.onplay = () => { if (!cancelled) setPlaying(true); };
      recording.onpause = () => { if (!cancelled) setPlaying(false); };
      recording.onload = () => {
        if (cancelled) return;
        setDuration(recording.getDuration());
        onReady();
        recording.play();
      };
    }
    setup().catch(() => { if (!cancelled) onError('PAM could not start the recording player.'); });
    return () => {
      cancelled = true;
      observer?.disconnect();
      player.current?.pause();
      player.current?.abort();
      player.current = null;
    };
  }, [video, onIndex, onReady, onError]);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === box.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  async function toggleFullscreen() {
    setFullscreenError('');
    try {
      if (document.fullscreenElement === box.current) await document.exitFullscreen();
      else await box.current.requestFullscreen();
    } catch {
      setFullscreenError('Full screen is unavailable in this browser.');
    }
  }

  return <section ref={box} className="connection-native-player overflow-hidden rounded-xl border border-slate-700 bg-slate-950 text-white" aria-label="Session recording player">
    <div ref={screen} className="connection-native-screen grid place-items-center overflow-hidden" aria-label="Recorded session screen" />
    <div className="connection-native-controls flex items-center gap-2 bg-slate-900 px-3 py-2 sm:gap-3">
      <button type="button" className="rounded p-2 hover:bg-slate-700" aria-label={playing ? 'Pause' : 'Play'}
        onClick={() => playing ? player.current?.pause() : player.current?.play()}>
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </button>
      <span className="text-xs tabular-nums">{timecode(position)}</span>
      <input type="range" min={0} max={duration || 1} step={1} value={Math.min(position, duration)} disabled={!duration}
        aria-label="Recording position" className="min-w-0 flex-1 accent-teal-400"
        onChange={event => player.current?.seek(Number(event.target.value))} />
      <span className="text-xs tabular-nums">{timecode(duration)}</span>
      {document.fullscreenEnabled && <button type="button" className="rounded p-2 hover:bg-slate-700" aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
        title={fullscreen ? 'Exit full screen' : 'Full screen'} onClick={toggleFullscreen}>
        {fullscreen ? <Minimize size={17} /> : <Maximize size={17} />}
      </button>}
    </div>
    {fullscreenError && <p role="status" className="bg-slate-900 px-3 pb-2 text-xs text-amber-200">{fullscreenError}</p>}
  </section>;
}
