import { Cable, ChevronRight, KeyRound, Monitor, Terminal, Users } from 'lucide-react';
import { connectionPaths } from '../routes.mjs';
import { navigateBrowser, useBrowserRoute } from '../useBrowserRoute';
import './connections.css';

const sections = [['connections', 'Connections', Cable], ['assets', 'Assets', Monitor], ['accounts', 'Account assignments', KeyRound], ['users', 'User assignments', Users], ['sessions', 'Sessions', Terminal]];

export default function ConnectionNavigation({ onNavigate }) {
  const route = useBrowserRoute();
  const view = route.consoleSessionId ? 'sessions' : route.connectionView === 'aws' ? 'assets' : route.connectionView;
  return <nav className="connection-nav" aria-label="Connections sections">{sections.map(([key, label, Icon], index) => <a key={key} href={connectionPaths[key]} aria-current={view === key ? 'page' : undefined} style={{ '--nav-tone': ['#38bdf8', '#a78bfa', '#fbbf24', '#34d399', '#fb7185', '#22d3ee'][index] }} onClick={event => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
      event.preventDefault(); navigateBrowser(connectionPaths[key]); onNavigate?.();
    }
  }}><Icon size={18}/><span>{label}</span>{view === key && <ChevronRight size={14}/>}</a>)}</nav>;
}
