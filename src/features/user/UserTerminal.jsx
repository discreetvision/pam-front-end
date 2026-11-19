import { useLayoutEffect, useRef } from 'react';
import { Terminal } from 'lucide-react';
import './user-terminal.css';

export default function UserTerminal({ history, renderOutput }) {
  const viewport = useRef(null);
  useLayoutEffect(() => {
    const log = viewport.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [history]);

  return (
    <div className="user-terminal">
      <div className="user-terminal__title"><Terminal size={15}/> Terminal output</div>
      <div ref={viewport} className="user-terminal__log" tabIndex={0} role="log" aria-label="Terminal output" aria-relevant="additions">
        {!history.length && <p className="user-terminal__empty">Command results will appear here.</p>}
        {history.map((entry, index) => (
          <div className="user-terminal__entry" key={index}>
            <pre className="user-terminal__command"><span aria-hidden="true">› </span>{entry.command}</pre>
            {entry.error
              ? <p className="user-terminal__error"><strong>Error</strong> {entry.error}</p>
              : <div className="user-terminal__result">{renderOutput(entry.result)}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
