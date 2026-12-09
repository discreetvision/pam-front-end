import { Cable, ChevronRight, Monitor, Terminal } from 'lucide-react';
import { connectionPaths } from '../../app/routing/routes.mjs';
import { navigateBrowser, useBrowserRoute } from '../../app/routing/useBrowserRoute';
import './connections.css';

const sections = [
  ['assets', 'All Asset', Monitor, '#a78bfa'],
  ['connections', 'Make Connection', Cable, '#38bdf8'],
  ['sessions', 'Sessions', Terminal, '#fb7185'],
];

export default function ConnectionNavigation({ onNavigate }) {
  const route = useBrowserRoute();
  const view = route.consoleSessionId ? 'sessions' : route.connectionView === 'aws' ? 'assets' : route.connectionView;
  return <nav className="connection-nav" aria-label="Connections sections">{sections.map(([key, label, Icon, tone]) => <a key={key} href={connectionPaths[key]} aria-current={view === key ? 'page' : undefined} style={{ '--nav-tone': tone }} onClick={event => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
      event.preventDefault(); navigateBrowser(connectionPaths[key]); onNavigate?.();
    }
  }}><Icon size={18}/><span>{label}</span>{view === key && <ChevronRight size={14}/>}</a>)}</nav>;
}
