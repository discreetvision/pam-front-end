import DashboardRows from '../../components/DashboardRows';

import {useEffect,useState} from 'react';
import {Panel,Table,Badge} from './WorkspaceShell';
import {workspaceApi,date} from './workspaceApi';
export default function RecentCommandActivity({token,lead=false,revision=0}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[search,setSearch]=useState(''),[outcome,setOutcome]=useState('all'),[tick,setTick]=useState(0);
 useEffect(()=>{let live=true;workspaceApi('/api/v1/'+(lead?'team-lead':'user')+'/activity',token).then(r=>{if(live){setData(r);setError('');}}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[token,lead,revision,tick]);
 useEffect(()=>{const timer=setInterval(()=>{if(document.visibilityState==='visible')setTick(n=>n+1);},15000);return()=>clearInterval(timer);},[]);
 const rows=(data?.activity||[]).filter(r=>(outcome==='all'||r.outcome===outcome)&&[r.actor,r.asset,r.summary,r.database].join(' ').toLowerCase().includes(search.toLowerCase()));
 return <Panel title={lead?'Team recent activity':'Recent activity'} description={lead?'Commands by members of your teams and owned groups.':'Your latest database commands and outcomes.'} action={<button className="rw-action" onClick={()=>setTick(n=>n+1)}>Refresh</button>}><div className="rw-form"><div className="rw-inline"><input className="rw-search" aria-label="Search recent activity" placeholder="Search activity..." value={search} onChange={e=>setSearch(e.target.value)}/><select className="rw-search" aria-label="Activity outcome" value={outcome} onChange={e=>setOutcome(e.target.value)}>{['all','Succeeded','Failed','Denied','Unknown','Requested'].map(v=><option key={v} value={v}>{v==='all'?'All outcomes':v}</option>)}</select></div>{error&&<p role="alert" className="rw-message rw-error">{error}</p>}</div><DashboardRows rows={rows} label="Recent activity" filterKey={JSON.stringify([search,outcome])}>{pageRows=><Table columns={[...(lead?['User']:[]),'Command','Asset / database','Interface','Outcome','When','Duration']} rows={pageRows.map(r=>[...(lead?[r.actor]:[]),<strong>{r.summary}</strong>,<>{r.asset}<small>{r.database}</small></>,r.mode==='terminal'?'Terminal':'Web',<Badge value={r.outcome}/>,date(r.occurredAt),r.durationMs==null?'-':r.durationMs+' ms'])} empty={!data&&!error?'Loading activity...':'No matching activity'}/>}</DashboardRows></Panel>;
}
