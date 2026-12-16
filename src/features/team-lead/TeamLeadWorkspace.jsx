import Agents from '../agents/Agents';
import RequestLocation from '../session-access/RequestLocation';
import TeamLeadDashboard from './TeamLeadDashboard';
import LeadAssets from './assets/LeadAssets';
import { LeadRequests } from './TeamLeadTabs';
import SessionEvidence from '../audit/SessionEvidence';
import SmartGroupsWorkspace from '../smart-groups/SmartGroupsWorkspace';
import useModalFocus from '../../shared/hooks/useModalFocus';
import {useEffect,useState} from 'react';
import {LayoutDashboard,Database,FolderLock,ClipboardCheck,Monitor,BarChart3,ScrollText} from 'lucide-react';
import WorkspaceShell,{Panel,Badge,Empty} from '../../shared/ui/workspace/WorkspaceShell';
import {workspaceApi,date} from '../../shared/api/workspaceApi';
const tabs=[{label:'Dashboard',icon:LayoutDashboard},{label:'My Assets',icon:FolderLock},{label:'Smart Groups',icon:Database},{label:'Requests & Approvals',icon:ClipboardCheck},{label:'Agents',icon:Database},{label:'Sessions',icon:Monitor},{label:'Reports',icon:BarChart3},{label:'Audit Logs',icon:ScrollText}];
const descriptions={'My Assets':'Find assigned assets, access rules, and connection history.','Smart Groups':'Browse asset groups, user groups, and assignments.','Requests & Approvals':'Review access requests and track your submissions.',Sessions:'Monitor connections and sign-ins.'};
export default function TeamLeadWorkspace({token,profile,onLogout}){
 const [assetView,setAssetView]=useState('assets');
 const [requestView,setRequestView]=useState('smart');
 const [requestQuery,setRequestQuery]=useState('');
 const [tab,setTab]=useState(()=>new URLSearchParams(window.location.search).has('auditEvent')?'Audit Logs':'Dashboard'),[teams,setTeams]=useState(null),[teamId,setTeamId]=useState(''),[data,setData]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0),[search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[modal,setModal]=useState(null),[text,setText]=useState('');
 const usesTeamData=tab==='Requests & Approvals'&&requestView==='team';
 const needsTeams=usesTeamData||tab==='Requests & Approvals';
 useModalFocus(!!modal,()=>setModal(null),busy);
 useEffect(()=>{if(!needsTeams)return;let live=true;workspaceApi('/api/v1/team-lead/teams',token).then(r=>{if(live){setTeams(r.teams);setTeamId(id=>r.teams.some(t=>t.id===id)?id:r.teams[0]?.id||'');}}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[token,revision,needsTeams]);
 useEffect(()=>{if(!teamId||!usesTeamData){setBusy(false);return;}let live=true;setBusy(true);workspaceApi('/api/v1/team-lead/teams/'+teamId,token).then(r=>{if(live){setData(r);setError('');}}).catch(e=>{if(live){setError(e.message);if([401,403,404].includes(e.status))setData(null);}}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};},[token,teamId,revision,usesTeamData,tab]);
 useEffect(()=>{const timer=setInterval(()=>{if(document.visibilityState==='visible'&&!modal)setRevision(n=>n+1);},30000);return()=>clearInterval(timer);},[modal]);
 async function act(path,method,body){setBusy(true);setError('');setNotice('');try{const r=await workspaceApi('/api/v1/team-lead/teams/'+teamId+path,token,method,body);setNotice(r.message);setModal(null);setRevision(n=>n+1);}catch(e){setError(e.message);}finally{setBusy(false);}}
 const members=data?.members||[],assets=data?.assets||[],requests=data?.requests||[];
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
  setError('');setNotice('');
  if(value==='Requests & Approvals'){setRequestView('smart');setRequestQuery('');}
 };
 const openAssetRequests=name=>{navigateTab('Requests & Approvals');setRequestQuery(name);};
 return <WorkspaceShell className="lead-workspace" role="Team Lead" name={profile?.displayName} email={profile?.email} companyName={profile?.organization?.name} tabs={tabs} tab={tab} setTab={navigateTab} title={tab} description={descriptions[tab]} pending={usesTeamData?pending.length:undefined} busy={usesTeamData&&busy} error={usesTeamData?error:undefined} notice={notice} onRefresh={()=>setRevision(n=>n+1)} onLogout={onLogout} toolbar={usesTeamData&&teams?.length?<label className="lead-team-scope"><span>Team</span><select className="rw-search lead-team-picker" aria-label="Select your team" disabled={!!modal} value={teamId} onChange={e=>{setTeamId(e.target.value);setData(null);setNotice('');setError('');resetFilters();}}>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>:null}>
 {['Sessions','Reports','Audit Logs'].includes(tab)&&<SessionEvidence key={tab} token={token} role="team-lead" mode={{Sessions:'sessions',Reports:'report','Audit Logs':'audit'}[tab]} revision={revision}/>}
 {usesTeamData&&teams===null&&!error&&<p role="status" className="rw-loading">Loading activity...</p>}
 {tab==='My Assets'&&<LeadAssets token={token} revision={revision} onOpenRequests={openAssetRequests}/>}
 {tab==='Agents'&&<Agents token={token}/>}
 {tab==='Smart Groups'&&<SmartGroupsWorkspace key={assetView} token={token} profile={profile} embedded initialView={assetView} workspaceRevision={revision} onMyAssets={()=>navigateTab('My Assets')}/>}
 {tab==='Requests & Approvals'&&<>
   {!!teams?.length&&<div className="lead-workflow-switch" role="group" aria-label="Request workflows">
     <button className="rw-action" aria-pressed={requestView==='smart'} onClick={()=>{setRequestView('smart');setError('');setNotice('');}}><ClipboardCheck size={16}/> Smart Group requests</button>
     <button className="rw-action" aria-pressed={requestView==='team'} onClick={()=>{setRequestView('team');setError('');setNotice('');resetFilters();}}>Team requests</button>
   </div>}
   {requestView==='smart'&&<SmartGroupsWorkspace token={token} profile={profile} embedded approvalsOnly initialQuery={requestQuery} workspaceRevision={revision}/>}
 </>}
 {tab==='Dashboard'&&<TeamLeadDashboard token={token} revision={revision}
   onGroups={()=>{setAssetView('assets');navigateTab('Smart Groups');}}/>}
 {usesTeamData&&teams?.length===0&&<Panel title={tab}><Empty title="No teams assigned"/></Panel>}
 {data?.team?.id===teamId&&<>
 {tab==='Requests & Approvals'&&requestView==='team'&&<LeadRequests {...{data,person,asset}} {...filters} renderRows={requestRows}/>}
 </>}
 {modal&&<div className="rw-modal-backdrop" onKeyDown={e=>{if(e.key==='Escape'&&!busy)setModal(null);}}><section className="rw-modal rw-review-modal" role="dialog" aria-modal="true" aria-labelledby="lead-dialog-title"><div className="rw-panel-head"><h2 id="lead-dialog-title">{modal.decision==='lead_approved'?'Approve first-level request':'Reject request'}</h2><button className="rw-action" disabled={busy} onClick={()=>setModal(null)}>Close</button></div><form className="rw-form" onSubmit={e=>{e.preventDefault();act('/requests/'+modal.request.id+'/review','POST',{decision:modal.decision,note:text.trim()});}}>
 <p className="text-xs leading-6">{person(modal.request.userId)} requested {asset(modal.request.assetId)} for {modal.request.durationHours} hours.<br/>{modal.request.reason}</p>
 <RequestLocation location={modal.request.browserLocation}/>
 <label>Reason<textarea autoFocus rows={5} required minLength={3} maxLength={1000} value={text} onChange={e=>setText(e.target.value)}/></label>{error&&<p role="alert" className="text-xs">{error}</p>}<button className="rw-action rw-primary" disabled={busy||text.trim().length<3}>{busy?'Saving...':modal.decision==='lead_approved'?'Approve request':'Reject request'}</button></form></section></div>}
 </WorkspaceShell>;
}
