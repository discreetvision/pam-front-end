import TeamLeadDashboard from './TeamLeadDashboard';
import LeadAssets from './LeadAssets';
import { LeadReports, LeadRequests, LeadSessions } from './TeamLeadTabs';
import RecentCommandActivity from './RecentCommandActivity';
import SmartGroupsWorkspace from '../pam/smart-groups/SmartGroupsWorkspace';
import useModalFocus from './useModalFocus';
import {useEffect,useState} from 'react';
import {LayoutDashboard,Database,FolderLock,ClipboardCheck,Monitor,BarChart3,ScrollText,Download,LogOut} from 'lucide-react';
import WorkspaceShell,{Panel,Table,Badge,Empty} from './WorkspaceShell';
import {workspaceApi,date,downloadReport} from './workspaceApi';
const tabs=[{label:'Dashboard',icon:LayoutDashboard},{label:'My asset',icon:FolderLock},{label:'Smart Groups',icon:Database},{label:'Requests & Approvals',icon:ClipboardCheck},{label:'Sessions',icon:Monitor},{label:'Reports',icon:BarChart3},{label:'Audit Logs',icon:ScrollText}];
const descriptions={'Smart Groups':'Browse asset groups, user groups and group access.','Requests & Approvals':'Review access requests from members of your team.',Sessions:'Monitor and review your team’s connections.',Reports:'Team activity, access readiness and request outcomes.','Audit Logs':'Review command activity within your team’s scope.'};
export default function TeamLeadWorkspace({token,profile,onLogout}){
 const [assetView,setAssetView]=useState('assets');
 const [requestView,setRequestView]=useState('smart');
 const [period,setPeriod]=useState('30');
 const [tab,setTab]=useState('Dashboard'),[teams,setTeams]=useState(null),[teamId,setTeamId]=useState(''),[data,setData]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0),[search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[modal,setModal]=useState(null),[text,setText]=useState('');
 const usesTeamData=tab==='Sessions'||tab==='Reports'||(tab==='Requests & Approvals'&&requestView==='team');
 const needsTeams=usesTeamData||tab==='Requests & Approvals'||tab==='Audit Logs';
 useModalFocus(!!modal,()=>setModal(null),busy);
 useEffect(()=>{if(!needsTeams)return;let live=true;workspaceApi('/api/v1/team-lead/teams',token).then(r=>{if(live){setTeams(r.teams);setTeamId(id=>r.teams.some(t=>t.id===id)?id:r.teams[0]?.id||'');}}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[token,revision,needsTeams]);
 useEffect(()=>{if(!teamId||(!usesTeamData&&tab!=='Audit Logs')){setBusy(false);return;}let live=true;setBusy(true);workspaceApi('/api/v1/team-lead/teams/'+teamId,token).then(r=>{if(live){setData(r);setError('');}}).catch(e=>{if(live){setError(e.message);if([401,403,404].includes(e.status))setData(null);}}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};},[token,teamId,revision,usesTeamData,tab]);
 useEffect(()=>{const timer=setInterval(()=>{if(document.visibilityState==='visible'&&!modal)setRevision(n=>n+1);},30000);return()=>clearInterval(timer);},[modal]);
 async function act(path,method,body){setBusy(true);setError('');setNotice('');try{const r=await workspaceApi('/api/v1/team-lead/teams/'+teamId+path,token,method,body);setNotice(r.message);setModal(null);setRevision(n=>n+1);}catch(e){setError(e.message);}finally{setBusy(false);}}
 const members=data?.members||[],assets=data?.assets||[],requests=data?.requests||[],events=data?.events||[];
 const filters={query:search,setQuery:setSearch,filter,setFilter};
 const person=id=>members.find(m=>m.id===id)?.displayName||'Team member',asset=id=>assets.find(a=>a.id===id)?.name||'Team asset';
 const pending=requests.filter(r=>r.status==='pending');
 const review=(r,decision)=>{setModal({request:r,decision});setText('');};
 const requestRows=rows=>rows.map(r=>[<strong>{person(r.userId)}</strong>,asset(r.assetId),<span className="lead-request-reason" title={r.reason}>{r.reason}</span>,r.durationHours+'h',<Badge value={r.status}/>,r.status==='pending'&&r.requestedByLeadId!==profile?.id?<div className="rw-inline"><button className="rw-action rw-primary" disabled={busy} onClick={()=>review(r,'lead_approved')}>Approve</button><button className="rw-action" disabled={busy} onClick={()=>review(r,'rejected')}>Reject</button></div>:r.status==='pending'&&r.requestedByLeadId===profile?.id?'Independent review required':date(r.reviewedAt)]);
 const resetFilters=()=>{setSearch('');setFilter('all');};
 const navigateTab=value=>{
  const groupShortcut=value==='Team Assets'||value==='Team Members';
  setTab(groupShortcut?'Smart Groups':value);
  resetFilters();
  if(groupShortcut)setAssetView(value==='Team Members'?'users':'assets');
  if(value==='Requests & Approvals')setRequestView('smart');
 };
 return <WorkspaceShell className="lead-workspace" role="Team Lead" name={profile?.displayName} email={profile?.email} tabs={tabs} tab={tab} setTab={navigateTab} title={tab==='Dashboard'?'Group overview':tab} description={descriptions[tab]} pending={usesTeamData?pending.length:undefined} busy={usesTeamData&&busy} error={usesTeamData?error:undefined} notice={notice} onRefresh={()=>setRevision(n=>n+1)} onLogout={onLogout} sidebarContent={<button className="rw-action lead-signout" disabled={busy} onClick={onLogout}><LogOut size={16}/> Sign out</button>} toolbar={usesTeamData&&teams?.length?<select className="rw-search lead-team-picker" aria-label="Select your team" disabled={!!modal} value={teamId} onChange={e=>{setTeamId(e.target.value);setData(null);setNotice('');setError('');resetFilters();}}>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select>:null}>
 {tab==='Audit Logs'&&<RecentCommandActivity token={token} lead revision={revision}/>}
 {usesTeamData&&teams===null&&!error&&<p role="status" className="rw-loading">Loading activity...</p>}
 {tab==='My asset'&&<LeadAssets token={token} revision={revision}/>}
 {tab==='Smart Groups'&&<SmartGroupsWorkspace key={assetView} token={token} profile={profile} embedded initialView={assetView} onMyAssets={()=>navigateTab('My asset')}/>}
 {tab==='Requests & Approvals'&&<>
   <div className="lead-section-nav" role="group" aria-label="Request workflows">
     
     <button className="rw-action" aria-pressed={requestView==='smart'} onClick={()=>setRequestView('smart')}>Smart Group approvals</button>
     {!!teams?.length&&<button className="rw-action" aria-pressed={requestView==='team'} onClick={()=>setRequestView('team')}>Team requests</button>}
   </div>
   {requestView==='smart'&&<SmartGroupsWorkspace token={token} profile={profile} embedded approvalsOnly/>}
 </>}
 {tab==='Dashboard'&&<TeamLeadDashboard token={token} revision={revision}
   onGroups={()=>{setAssetView('assets');navigateTab('Smart Groups');}}/>}
 {usesTeamData&&teams?.length===0&&<Panel title={tab}><Empty title="No activity in scope"/></Panel>}
 {data?.team?.id===teamId&&<>
 {tab==='Requests & Approvals'&&requestView==='team'&&<LeadRequests {...{data,person,asset}} {...filters} renderRows={requestRows}/>}
 {tab==='Sessions'&&<LeadSessions {...{data,person,asset}} {...filters}/>}
 {tab==='Reports'&&<LeadReports {...{data,person,asset,period,setPeriod}}/>}
 {tab==='Audit Logs'&&<Panel title="Team command activity" description="Up to 200 recent events. Command values and credentials are excluded." action={<button className="rw-action" onClick={()=>downloadReport('team-audit.csv',['Time','Member','Asset','Operation','Outcome'],events.map(e=>[e.occurredAt,person(e.userId),asset(e.assetId),e.summary,e.outcome]))}><Download size={14}/>Export CSV</button>}><Table columns={['Time','Member','Asset','Operation','Outcome']} rows={events.map(e=>[date(e.occurredAt),person(e.userId),asset(e.assetId),e.summary,<Badge value={e.outcome}/>])} empty="No team audit activity"/></Panel>}
 </>}
 {modal&&<div className="rw-modal-backdrop" onKeyDown={e=>{if(e.key==='Escape'&&!busy)setModal(null);}}><section className="rw-modal" role="dialog" aria-modal="true" aria-labelledby="lead-dialog-title"><div className="rw-panel-head"><h2 id="lead-dialog-title">{modal.decision==='lead_approved'?'Approve first-level request':'Reject request'}</h2><button className="rw-action" disabled={busy} onClick={()=>setModal(null)}>Close</button></div><form className="rw-form" onSubmit={e=>{e.preventDefault();act('/requests/'+modal.request.id+'/review','POST',{decision:modal.decision,note:text});}}>
 <p className="text-xs leading-6">{person(modal.request.userId)} requested {asset(modal.request.assetId)} for {modal.request.durationHours} hours.<br/>{modal.request.reason}</p>
 <label>Review note<textarea autoFocus maxLength={1000} value={text} onChange={e=>setText(e.target.value)}/></label>{error&&<p role="alert" className="text-xs">{error}</p>}<button className="rw-action rw-primary" disabled={busy}>{busy?'Saving...':'Confirm review'}</button></form></section></div>}
 {tab==='Dashboard'&&<RecentCommandActivity token={token} lead revision={revision}/>}
 </WorkspaceShell>;
}
