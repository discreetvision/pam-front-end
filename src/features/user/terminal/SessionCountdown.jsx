import { useEffect, useState } from 'react';
import { Clock3 } from 'lucide-react';

export default function SessionCountdown({ deadline }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [deadline]);

  const remaining = new Date(deadline).getTime() - now;
  if (!deadline || !Number.isFinite(remaining)) return null;
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const time = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  return (
    <span className="up-session-countdown" data-ending={remaining < 300000}>
      <Clock3 size={15} aria-hidden="true"/>
      <span>Session time left</span>
      <strong role="timer">{seconds ? time : 'Expired'}</strong>
    </span>
  );
}
