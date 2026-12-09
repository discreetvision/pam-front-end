import {Boxes,Users,Link2,ChevronRight} from 'lucide-react';
import {navigateBrowser} from '../../app/routing/useBrowserRoute';
export const smartViews=[['assets','Asset Groups',Boxes],['users','User Groups',Users],['assignments','Assignments',Link2]];
export default function SmartGroupNavigation(){return <nav aria-label="Smart Group sections" className="sg-navigation">{smartViews.map(([key,label,Icon])=><a key={key} href={'/smart-groups/'+key} aria-current={location.pathname.startsWith('/smart-groups/'+key)?'page':undefined} onClick={event=>{if(event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();navigateBrowser('/smart-groups/'+key);}}}><Icon size={18}/><span>{label}</span><ChevronRight size={13}/></a>)}</nav>;}
