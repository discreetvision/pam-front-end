import { useId } from 'react';
import { Clock3 } from 'lucide-react';
import './smart-groups.css';

export default function ApprovalDuration({ maxMinutes, minutes, setMinutes, busy }) {
  const guidanceId = useId();
  return <div className="sg-request-duration">
    <label>Requested minutes
      <input type="number" inputMode="numeric" min={5} max={maxMinutes} step={1} required
        placeholder="5" value={minutes} disabled={busy}
        onChange={event => setMinutes(event.target.value)} aria-describedby={guidanceId}/>
    </label>
    <div id={guidanceId} className="sg-duration-guidance">
      <strong className="sg-duration-limit"><Clock3 size={14} aria-hidden="true"/>Admin limit {maxMinutes} minutes</strong>
      <small>{maxMinutes === 5 ? 'Enter 5 minutes.' : `Enter 5 to ${maxMinutes} minutes.`}</small>
    </div>
  </div>;
}
