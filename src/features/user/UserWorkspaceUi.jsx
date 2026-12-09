import { followUserLink } from './routing/userNavigation.mjs';
export function UserLink({ to, children, className = 'rw-action', ...props }) {
  return <a href={to} onClick={event => followUserLink(event, to)} className={className} {...props}>{children}</a>;
}


export function LoadingCards() {
  return <div role="status" aria-label="Loading workspace" className="up-skeleton-grid">{[0, 1, 2].map(key => <div className="up-skeleton" key={key}><span/><span/><span/></div>)}</div>;
}
