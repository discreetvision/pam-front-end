import {getCurrentLocation} from '../session-access/browserLocation';
import RequestLocation from '../session-access/RequestLocation';
import DashboardRows from '../../shared/ui/DashboardRows';
import {useEffect,useState,useSyncExternalStore} from 'react';
import {Plus,Search,Boxes,Users,Link2,ArrowLeft,ArrowUpRight,Copy,Trash2,Pencil,Eye,RefreshCw,Pause,Play,ShieldCheck,Clock3,FolderKanban} from 'lucide-react';
import {Panel,Stats,Table,Badge,Empty} from '../../shared/ui/workspace/WorkspaceShell';
import {workspaceApi,date} from '../../shared/api/workspaceApi';
import useModalFocus from '../../shared/hooks/useModalFocus';
import {UserRequestForm} from '../user/UserWorkspaceViews';
import {navigateBrowser} from '../../app/routing/useBrowserRoute';
import {providerLabels,GroupForm,AssignmentForm,blankGroup,groupDraft,blankAssignment,assignmentDraft,Field,Picker} from './SmartGroupForms';
import {smartViews} from './SmartGroupNavigation';
import LeadTaskGroups from './LeadTaskGroups';
import './smart-groups.css';
const base='/api/v1/admin/smart-groups';
const subscribe=fn=>{window.addEventListener('popstate',fn);return()=>window.removeEventListener('popstate',fn);};
const readable=value=>String(value||'').replaceAll('_',' ');
const assignmentRecipientLabels={user:'User',user_group:'User group',team:'Team',lead:'Team Lead'};
const assignmentAccessLabels={view:'View only',connect:'Connect',manage:'Manage metadata'};
const assignmentApprovalLabels={none:'No approval',admin:'Admin approval',lead:'Team Lead approval',both:'Admin and Team Lead approval'};
function rulesSummary(a){const r=a.rules;return [a.deny?'Explicit Deny':r.approval==='none'?'No approval':readable(r.approval)+' approval',r.startHourUtc+'-'+r.endHourUtc+' UTC',r.officeOnly?'Office network':'Any network',r.geolocation?'Location within '+r.geolocation.radiusKm+' km':'',r.requireRecording?'Screen recording required':'Command audit',r.reasonRequired?'Reason required':''].filter(Boolean).join(' / ');}
import AgentAssignments,{AssignmentTabs} from '../agents/AgentAssignments'
export default function SmartGroupsWorkspace(props){
 const path=useSyncExternalStore(subscribe,()=>window.location.pathname+window.location.search)
 if(!props.embedded&&props.route?.smartView==='assignments'&&props.profile?.role==='admin'&&new URLSearchParams(window.location.search).get('recipient')==='agent')return <AgentAssignments key={path} token={props.token}/>
 return <PeopleAndGroups {...props}/>
}
function PeopleAndGroups({token,profile,route,embedded=false,approvalsOnly=false,initialView='assets',initialQuery='',workspaceRevision,onMyAssets}){
 const location=useSyncExternalStore(subscribe,()=>window.location.pathname+window.location.search);
 const [local,setLocal]=useState({smartView:initialView,smartId:null,smartAction:null});
 const current=embedded?local:route||{smartView:'assets'};
 const {smartView:view='assets',smartId:id,smartAction:action}=current;
 const [data,setData]=useState(null),[detail,setDetail]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[mutationConflict,setMutationConflict]=useState(false),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0),[query,setQuery]=useState(''),[status,setStatus]=useState('all'),[modal,setModal]=useState(null),[note,setNote]=useState(''),[expiry,setExpiry]=useState(''),[terminate,setTerminate]=useState(true),[confirmed,setConfirmed]=useState(false),[detailTab,setDetailTab]=useState('members'),[trace,setTrace]=useState(null),[traceKey,setTraceKey]=useState(''),[tracePerson,setTracePerson]=useState(''),[memberIds,setMemberIds]=useState([]);
 const [scopeFilter,setScopeFilter]=useState('all');
 const [requestFilter,setRequestFilter]=useState('all');
 const [requestQuery,setRequestQuery]=useState(initialQuery);
 const [requestResources,setRequestResources]=useState(null);
 const lead=profile?.role==='Lead';
 const requestingAccess=modal?.type==='request-access';
 useModalFocus(!!modal,()=>setModal(null),busy);
 function go(nextView=view,nextId=null,nextAction=null,search=''){setError('');setNotice('');setQuery('');setStatus('all');setScopeFilter('all');setDetailTab('members');setDetail(null);if(embedded)setLocal({smartView:nextView,smartId:nextId,smartAction:nextAction});else navigateBrowser('/smart-groups/'+nextView+(nextId?'/'+nextId:nextAction==='new'?'/new':'')+(nextId&&nextAction?'/'+nextAction:'')+search);}
 const api=(path='',method='GET',body)=>workspaceApi(base+path,token,method,body);
 useEffect(()=>{
  if(!requestingAccess)return;
  let live=true;
  workspaceApi(base+'/runtime/resources',token)
   .then(result=>{if(live)setRequestResources({items:result.resources});})
   .catch(cause=>{if(live)setRequestResources({error:cause.message});});
  return()=>{live=false;};
 },[requestingAccess,token]);
 useEffect(()=>{let live=true;setLoading(true);api(approvalsOnly?'/requests':'').then(r=>{if(live){setData(r);setError('');}}).catch(e=>{if(live){setError(e.message);if([401,403].includes(e.status))setData(null);}}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[token,revision,workspaceRevision,approvalsOnly]);
 useEffect(()=>{if(embedded||action||modal)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')setRevision(n=>n+1);},30000);return()=>clearInterval(timer);},[action,modal,embedded]);
 useEffect(()=>{if(!id||view==='assignments'||action){setDetail(null);return;}let live=true;setLoading(true);api('/groups/'+id).then(r=>{if(live)setDetail(r);}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[token,id,view,action,revision,workspaceRevision]);
 async function run(work){setBusy(true);setError('');setNotice('');setMutationConflict(false);try{const r=await work();if(r?.message)setNotice(r.message);return r;}catch(e){setError(e.message);setMutationConflict(e.status===409||e.status===404);return null;}finally{setBusy(false);}}
 const refresh=()=>{
  setLoading(true);
  setRevision(n=>n+1);
 };
 const groups=data?.groups||[],assignments=data?.assignments||[];
 const type=view==='assets'?'asset':'user';
 const title=smartViews.find(([key])=>key===view)?.[1]||'Smart Group';
 const assignmentView = view === 'assignments';
 const selectedAssignment = assignmentView ? assignments.find(row => row.id === id) : null;
 const selectedGroup = assignmentView ? null : groups.find(row => row.id === id && row.kind === type);
 const selected = assignmentView ? selectedAssignment : selectedGroup;
 const canEdit=g=>!lead||g.kind==='user'&&g.ownerLeadId===profile.id&&g.allowLeadManage&&g.mode==='manual';
 const params = new URLSearchParams(location.split('?')[1] || '');
 const awsAssignment = assignmentView && action === 'new' && !lead ? params.get('awsRole') : null;
 const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
 const validAwsAssignment = awsAssignment && uuidPattern.test(awsAssignment);
 const awsBroker = params.get('broker');
 const awsBack = awsBroker && uuidPattern.test(awsBroker) ? '/connections/aws/' + awsBroker : '/connections/aws';
 const copy = !assignmentView && action === 'new'
  ? groups.find(group => group.id === params.get('duplicate') && group.kind === type)
  : null;
 let initialGroup = selectedGroup && action === 'edit' ? groupDraft(selectedGroup) : blankGroup(type);
 if(action==='new'&&copy)initialGroup={...groupDraft(copy),name:'Copy of '+copy.name,version:undefined,sourceGroupId:copy.id};
 const initialAssignment = selectedAssignment && action === 'edit' ? assignmentDraft(selectedAssignment) : blankAssignment();
 if (assignmentView && action === 'new') {
  const assetGroup = params.get('assetGroup');
  const userGroup = params.get('userGroup');
  if (assetGroup) initialAssignment.assetGroupId = assetGroup;
  if (userGroup) initialAssignment.targetId = userGroup;
  if (params.get('scope')==='account')initialAssignment.scope='account';
  if (validAwsAssignment) Object.assign(initialAssignment, { scope:'account', accountType:'cloud', accountId:awsAssignment, level:'connect' });
 }
 async function preview(kind,body){return run(()=>api('/preview/'+kind+(id&&action==='edit'?'/'+id:''),'POST',body));}
 async function save(kind,body,previewToken){const updated=await run(()=>api('/save/'+kind+(id&&action==='edit'?'/'+id:''),id&&action==='edit'?'PUT':'POST',{data:body,previewToken}));if(updated){go(view,kind==='group'?updated.record.id:null);setNotice(updated.message);refresh();return true;}return false;}
 async function removeDialog(kind,row){setConfirmed(false);setTerminate(true);const impact=await run(()=>api('/impact/'+kind+'/'+row.id));if(impact)setModal({type:'remove',kind,row,impact});}
 function requestReview(g){setNote('');setModal({type:'review',group:g});}
 function requestDecision(r,decision){setNote('');setModal({type:'decision',request:r,decision});}
 const filteredGroups=groups.filter(g=>g.kind===type&&(status==='all'||g.status===status)&&(g.name+' '+g.description).toLowerCase().includes(query.toLowerCase()));
 const leadGroupCards=<DashboardRows rows={filteredGroups} label={title} filterKey={JSON.stringify([view,query,status])} hideSinglePage>{rows=>
  rows.length?<div className="lead-group-grid">{rows.map(group=>{
   const Icon=group.kind==='asset'?Boxes:Users;
   const assigned=group.assignedTo.map(item=>item.name).filter(Boolean);
   return <article className="lead-review-card" key={group.id}>
    <header><span className="lead-asset-icon"><Icon size={19}/></span><Badge value={group.status}/></header>
    <h3>{group.name}</h3>{group.description&&<p>{group.description}</p>}
    <div className="lead-review-meta"><span>{group.memberCount} {group.kind==='asset'?'assets':'members'}</span><span>{readable(group.mode)}</span></div>
    {assigned.length>0&&<p>{assigned.slice(0,3).join(', ')}{assigned.length>3&&` +${assigned.length-3} more`}</p>}
    <footer>
     {group.reviewOverdue&&group.ownerLeadId===profile?.id&&<button className="rw-action" onClick={()=>requestReview(group)}>Review due</button>}
     <button className="rw-action rw-primary" onClick={()=>go(view,group.id)}>View group<ArrowUpRight size={14}/></button>
    </footer>
   </article>;
  })}</div>:<Empty title={query||status!=='all'?'No matching groups':'No groups in your scope'}/>
 }</DashboardRows>;
 const matchingQuery=query.trim().toLowerCase();
 const filteredAssignments=assignments.filter(assignment=>
  (status==='all'||assignment.effectiveStatus===status)&&
  (scopeFilter==='all'||scopeFilter===(assignment.accountId?'account':'group'))&&
  [assignment.accountName,assignment.assetGroupName,assignment.targetName].join(' ').toLowerCase().includes(matchingQuery)
 );
 const assignmentFiltersActive=Boolean(matchingQuery)||status!=='all'||scopeFilter!=='all';
 const overdue=groups.filter(g=>g.reviewOverdue);
 function assignmentActions(assignment) {
  if (assignment.status === 'revoked') return null;
  if (!assignment.canManage) return <span className="sg-action-note">View only</span>;
  const paused = assignment.status === 'paused';
  const expired = assignment.endsAt && new Date(assignment.endsAt) <= new Date();
  const actionsDisabled = busy || loading;
  return <div className="sg-assignment-actions">
   {(!lead || !expired) && <button className="rw-action" disabled={actionsDisabled} onClick={()=>{
    if (!lead) { go('assignments', assignment.id, 'edit'); return; }
    setError(''); setExpiry(''); setModal({type:'expiry', assignment});
   }}><Pencil size={14}/>{lead ? 'Edit expiry' : 'Edit'}</button>}
   {!expired && (!paused || !lead) && <button className="rw-action" disabled={actionsDisabled} onClick={()=>{
    setError(''); setTerminate(true); setModal({type:'status', assignment});
   }}>{paused ? <Play size={14}/> : <Pause size={14}/>} {paused ? 'Resume' : 'Pause'}</button>}
   <button className="rw-action sg-revoke-action" disabled={actionsDisabled} onClick={()=>removeDialog('assignment',assignment)}><Trash2 size={14}/>Revoke</button>
  </div>;
 }
 async function confirmAssignmentChange(work) {
  const result = await run(work);
  if (!result) return;
  setModal(null);
  refresh();
 }
 const pageTitle=action==='new'?'Create '+(view==='assignments'?'assignment':type+' group'):action==='edit'?'Edit '+(selected?.name||'assignment'):id&&detail?detail.group.name:title;
 const requests=data?.requests||[];
 const accountNames=new Map(assignments.filter(assignment=>assignment.accountName).map(assignment=>[assignment.id,assignment.accountName]));
 const ownRequest=request=>request.leadId===profile?.id;
 const approvalFilters=[
  ['all','All requests',requests.length],
  ['review','Needs my review',requests.filter(request=>request.canReview).length],
  lead ? ['mine','My Request',requests.filter(ownRequest).length]
    : ['history','History',requests.filter(request=>request.effectiveStatus!=='pending').length],
 ];
 const filteredRequests=requests.filter(request=>{
  if((requestFilter==='review'&&!request.canReview)||(requestFilter==='mine'&&!ownRequest(request))||
     (requestFilter==='history'&&request.effectiveStatus==='pending'))return false;
  return [request.person,accountNames.get(request.assignmentId),request.assetName,request.groupName,request.requestedMember,request.reason,request.payload.ticket,readable(request.effectiveStatus)]
   .some(value=>String(value??'').toLowerCase().includes(requestQuery.trim().toLowerCase()));
 });
 const approvalPanel=data&&<div className={lead?undefined:'sg-admin-requests'}><Panel title="Smart Group requests" action={<div className="sg-actions">
   <button className="rw-action" onClick={refresh} disabled={loading}><RefreshCw size={14}/> Refresh</button>
   {lead&&approvalsOnly&&<button className="rw-action rw-primary" onClick={()=>{
    setError('');setNotice('');setMutationConflict(false);setRequestResources(null);setModal({type:'request-access'});
   }}><Plus size={15} aria-hidden="true"/>Request Access</button>}
  </div>}>
   <div className="lead-approval-toolbar">
    <div className="lead-workflow-switch" role="group" aria-label="Filter approval requests">
     {approvalFilters.map(([value,label,count])=><button key={value} className="rw-action" aria-pressed={requestFilter===value} onClick={()=>setRequestFilter(value)}>{label}{(lead||value==='review'&&count>0)&&<span>{count}</span>}</button>)}
    </div>
    <label className="sg-request-search">{!lead&&<Search size={15}/>}<input className="rw-search" type="search" value={requestQuery} onChange={event=>setRequestQuery(event.target.value)} aria-label="Search Smart Group requests" placeholder={lead?'Search requests':'Search requests or tickets'}/></label>
   </div>
   <DashboardRows rows={filteredRequests} label="Approval requests" filterKey={JSON.stringify([requestFilter,requestQuery])} fixedPageSize={lead?5:undefined} hideSinglePage>{pageRows=>
    <Table columns={['Account / resource','Requester','Request','Expires','Status','Actions']} rows={pageRows.map(request=>{
     const accountName=accountNames.get(request.assignmentId);
     const resource=request.assetName||request.groupName;
     const kind=(lead&&{extension:'Access extension',remove:'Access removal review',keep:'Keep group access'}[request.payload.intent])||
      {access:'Access',membership:'Membership',asset_help:'Asset request',access_help:'Member access'}[request.kind]||readable(request.kind);
     return [
      <><strong>{accountName||resource||kind}</strong>{accountName&&resource&&resource!==accountName&&<small>{resource}</small>}</>,
      <>{lead&&ownRequest(request)?'My submission':request.person||'Former member'}{request.requestedMember&&<small>For {request.requestedMember}</small>}</>,
      <div className="sg-request-summary"><strong>{kind}</strong><small>{request.reason}</small>{request.payload.ticket&&<small>Ticket {request.payload.ticket}</small>}</div>,
      <time dateTime={request.expiresAt} className="whitespace-nowrap">{date(request.expiresAt)}</time>,
      <><Badge value={request.effectiveStatus}/>{lead&&request.effectiveStatus==='pending'&&!request.canReview&&request.payload.approval==='admin'&&
       <small>Admin approval required</small>}</>,
      <div className="sg-actions">
       {request.canReview&&<><button className="rw-action rw-primary" disabled={busy||loading} onClick={()=>requestDecision(request,'approve')}>Approve</button>
        <button className="rw-action" disabled={busy||loading} onClick={()=>requestDecision(request,'reject')}>Reject</button></>}
       <button className="rw-action" onClick={()=>setModal({type:'trail',request})}>Details</button>
      </div>,
     ];
    })} empty={requestFilter==='review'?'No requests awaiting your review':'No matching requests'}/>
   }</DashboardRows>
  </Panel></div>;

 const embeddedViews=lead?[...smartViews,['mine','Task Groups',FolderKanban]]:smartViews;
 return <div className="smart-groups rw-stack">{!embedded&&!lead&&view==='assignments'&&!action&&<AssignmentTabs/>}{embedded&&!approvalsOnly&&<nav className="sg-embedded-nav" aria-label="Smart Groups">{embeddedViews.map(([key,label,Icon])=><button key={key} className="rw-action" aria-pressed={view===key} onClick={()=>go(key)}><Icon size={15}/>{label}</button>)}</nav>}
 {lead&&view==='mine'?<><LeadTaskGroups token={token} revision={revision} onOpenSource={sourceId=>go('assets',sourceId)}/>
   {onMyAssets&&<Panel title="Assigned access" action={<button className="rw-action" onClick={onMyAssets}>Open My Assets<ArrowUpRight size={14}/></button>}/>}
 </>:<>
 {!approvalsOnly&&<header className="sg-header"><div>{!lead&&<p className="sg-kicker">SMART GROUP / {view.toUpperCase()}</p>}<h1>{pageTitle}</h1>{!lead&&!action&&!id&&<p>{view==='assets'?'Build asset baskets without changing access.':view==='users'?'Organize people by team or membership rules.':'One place to see who gets what, and under which rules.'}</p>}</div><div className="sg-actions">{(id||action)&&<button className="rw-action" onClick={()=>go(view)}><ArrowLeft size={14}/>Back</button>}{!id&&!action&&<><button className="rw-action" aria-label="Refresh Smart Groups" onClick={refresh} disabled={loading}><RefreshCw size={14}/></button>{!lead&&<button className="rw-action" disabled={!data} onClick={()=>{setTrace(null);setTraceKey('');setTracePerson('');setModal({type:'trace'});}}><Eye size={14}/>Who can reach what</button>}{!lead&&<button className="rw-action rw-primary" disabled={!data} onClick={()=>go(view,null,'new')}><Plus size={14}/>{view==='assignments'?'New assignment':'Create group'}</button>}</>}{id&&!action&&detail&&<><button className="rw-action" onClick={()=>go(view,id,'edit')} disabled={!canEdit(detail.group)}><Pencil size={13}/>Edit</button>{!lead&&<><button className="rw-action" onClick={()=>go(view,null,'new','?duplicate='+id)}><Copy size={13}/>Duplicate</button><button className="rw-action rw-primary" onClick={()=>go('assignments',null,'new','?'+(detail.group.kind==='asset'?'assetGroup':'userGroup')+'='+id)}><Link2 size={13}/>{detail.group.kind==='asset'?'Assign':'Give access'}</button><button className="rw-action" onClick={()=>removeDialog('group',detail.group)}><Trash2 size={13}/>Delete</button></>}</>}</div></header>}
 {error&&!modal&&!action&&<p role="alert" className="rw-message rw-error">{error}</p>}{notice&&<p role="status" className="rw-message">{notice}</p>}{loading&&<p role="status" className="rw-loading">Updating Smart Groups…</p>}
 {!data&&!loading?<Empty title="Smart Groups could not load" description="Check your connection and try again." action={<button className="rw-action" onClick={refresh}>Retry</button>}/>:data&&(approvalsOnly?approvalPanel:<>
 {action?((id&&!selected||view==='assignments'&&lead)?<Empty title="Record not available for editing" description="It may have been removed or is outside your scope."/>:view==='assignments'?<AssignmentForm key={location+id+action} initial={initialAssignment} data={data} busy={busy} error={error} onPreview={body=>preview('assignment',body)} onSave={(body,t)=>save('assignment',body,t)} onCancel={()=>validAwsAssignment ? navigateBrowser(awsBack) : go(view)}/>:<GroupForm currentId={id} key={location+id+action} initial={initialGroup} data={data} lead={lead} busy={busy} error={error} onPreview={body=>preview('group',body)} onSave={(body,t)=>save('group',body,t)} onCancel={()=>go(view)}/>):id&&view!=='assignments'?(detail&&<><div className="sg-detail-summary"><div><span>Membership</span><strong>{detail.group.mode}</strong></div><div><span>{detail.group.kind==='asset'?'Assets':'Members'}</span><strong>{detail.group.memberCount}</strong></div><div><span>Owner</span><strong>{detail.group.owner?.displayName||'Tenant Admin'}</strong></div><div><span>Next review</span><strong>{new Date(detail.group.reviewDueAt).toLocaleDateString()}</strong></div><Badge value={detail.group.status}/>{detail.group.reviewOverdue&&(!lead||detail.group.ownerLeadId===profile.id)&&<button className="rw-action" onClick={()=>requestReview(detail.group)}>Review now</button>}</div>{detail.group.description&&<p className="sg-description">{detail.group.description}</p>}<nav className="sg-detail-tabs" aria-label="Group details">{[['members',detail.group.kind==='asset'?'Assets':'Members'],['assignments','Assigned to'],['history','History']].map(([key,label])=><button key={key} role="tab" aria-selected={detailTab===key} onClick={()=>setDetailTab(key)}>{label}</button>)}</nav>{detailTab==='members'?<Panel title={detail.group.kind==='asset'?'Assets in this group':'Members of this group'} action={lead&&canEdit(detail.group)?<button className="rw-action" onClick={()=>{setNote('');setMemberIds([]);setModal({type:'membership',group:detail.group});}}>Request additions</button>:null}><Table columns={detail.group.kind==='asset'?['Asset','Type','Environment','Provider','Status']:['Member','Email','Department','Source','Status']} rows={detail.group.kind==='asset'?detail.resources.map(r=>[<strong>{r.name}</strong>,r.type,r.environment,r.provider,<Badge value={r.status}/>]):detail.members.map(u=>[<strong>{u.displayName}</strong>,u.email,u.department||'-',readable(u.authWay),<Badge value={u.status}/>])} empty="No members match this group"/></Panel>:detailTab==='assignments'?<Panel title="Assignments using this group"><Table columns={['Connected group or person','Access','Status']} rows={detail.group.assignedTo.map(a=>[a.name,a.level,<Badge value={a.status}/>])} empty="No access assignments"/></Panel>:<Panel title="Change history" description="Who changed this group, when, and what changed."><Table columns={['When','Actor','Event','Change']} rows={detail.history.map(event=>[date(event.createdAt),event.actorRole+' / '+event.actorId.slice(0,8),readable(event.event),<button className="rw-action" onClick={()=>setModal({type:'history',event})}>View details</button>])} empty="No changes recorded"/></Panel>}</>):<>
 {!assignmentView&&<>
 <Stats items={[{label:'Asset Groups',value:groups.filter(g=>g.kind==='asset').length,detail:'Manual and automatic',icon:Boxes},{label:'User Groups',value:groups.filter(g=>g.kind==='user').length,detail:'People and nested groups',icon:Users},{label:'Assignments',value:assignments.filter(a=>a.effectiveStatus==='active').length,detail:'Currently active links',icon:Link2},{label:'Reviews due',value:overdue.length,detail:'90-day owner confirmation',icon:Clock3}]}/>
 {overdue.length>0&&<div className="sg-review-banner"><ShieldCheck size={18}/><span>{overdue.length} groups need owner review.</span>{overdue.filter(g=>!lead||g.ownerLeadId===profile.id).slice(0,3).map(g=><button className="rw-action" key={g.id} onClick={()=>requestReview(g)}>{g.name}</button>)}</div>}
 <div className="sg-filters"><label><Search size={15}/><input aria-label="Search Smart Groups" placeholder="Search groups..." maxLength={120} value={query} onChange={e=>setQuery(e.target.value)}/></label><select aria-label="Filter status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{['active','disabled'].map(value=><option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></div>
 </>}
 {assignmentView?<div className="sg-assignment-list">
  <div className="sg-assignment-metrics">
   <Stats items={[
    {label:'Total assignments',value:assignments.length,icon:Link2},
    {label:'Active',value:assignments.filter(row=>row.effectiveStatus==='active').length,icon:ShieldCheck},
    {label:'Paused',value:assignments.filter(row=>row.effectiveStatus==='paused').length,icon:Pause},
   ]}/>
  </div>
  <Panel title="Access assignments" action={<span className="sg-assignment-count" role="status">{filteredAssignments.length} {filteredAssignments.length===1?'assignment':'assignments'}</span>}>
   <div className="sg-filters sg-assignment-filters">
    <label><Search size={16} aria-hidden="true"/><input type="search" aria-label="Search access assignments" placeholder="Search resource or recipient" maxLength={120} value={query} onChange={event=>setQuery(event.target.value)}/></label>
    <select aria-label="Filter assignments by status" value={status} onChange={event=>setStatus(event.target.value)}>
     <option value="all">All statuses</option>{['active','paused','scheduled','expired','revoked'].map(value=><option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}
    </select>
    <select aria-label="Filter assignments by scope" value={scopeFilter} onChange={event=>setScopeFilter(event.target.value)}>
     <option value="all">All scopes</option><option value="account">Vault accounts</option><option value="group">Asset groups</option>
    </select>
    {assignmentFiltersActive&&<button type="button" className="rw-action" onClick={()=>{setQuery('');setStatus('all');setScopeFilter('all');}}>Clear filters</button>}
   </div>
   <DashboardRows rows={filteredAssignments} label="Access assignments" filterKey={JSON.stringify([matchingQuery,status,scopeFilter])}>{pageRows=>
    <Table columns={['Resource','Recipient','Access','Rules','Expires','Status','Actions']} rows={pageRows.map(assignment=>[
     assignment.accountName?<><strong>{assignment.accountName}</strong><small>{readable(assignment.accountType)} account</small></>:
      groups.some(group=>group.id===assignment.assetGroupId)
       ? <button className="sg-name" onClick={()=>go('assets',assignment.assetGroupId)}>{assignment.assetGroupName}</button>
       : assignment.assetGroupName,
     <><strong>{assignment.targetName}</strong><small>{assignmentRecipientLabels[assignment.targetKind]||readable(assignment.targetKind)} &middot; {assignment.peopleCount} {assignment.peopleCount===1?'person':'people'}</small></>,
     <span className="sg-assignment-level" data-denied={assignment.deny}>{assignment.deny?'Deny':assignmentAccessLabels[assignment.level]||readable(assignment.level)}</span>,
     <div className="sg-rules">
      <span>{assignment.deny?'Explicit deny':assignmentApprovalLabels[assignment.rules.approval]}</span>
      <details className="sg-provider-summary">
       <summary>Policy details</summary>
       <p>{rulesSummary(assignment)}</p>
       {assignment.rules.serverCommands&&<p>Restricted SSH menu</p>}
       {assignment.databasePolicy&&!Array.isArray(assignment.databasePolicy.databases)&&Object.entries(assignment.databasePolicy).map(([provider,policy])=><p key={provider}>
        <strong>{providerLabels[provider] || provider}</strong> {policy.allDatabases?'All account-accessible databases':policy.databases.join(', ')}
       </p>)}
      </details>
     </div>,
     assignment.endsAt?date(assignment.endsAt):'Permanent',
     <Badge value={assignment.effectiveStatus}/>,
     assignmentActions(assignment),
    ])} empty={assignmentFiltersActive?'No assignments match these filters':'No access assignments yet'}/>
   }</DashboardRows>
  </Panel>
  {approvalPanel}
 </div>:lead?leadGroupCards:<Panel title={title} description={view==='assets'?'Asset Group = what. Rules live on assignments.':'User Group = who. Owners and reviews keep membership accountable.'}><Table columns={view==='assets'?['Group','Assets','Types','Assigned to','Status','Review']:['Group','Members','Team Lead','Asset Groups','Status','Review']} rows={filteredGroups.map(g=>[<button className="sg-name" onClick={()=>go(view,g.id)}><strong>{g.name}</strong><small>{g.mode}</small></button>,g.memberCount,view==='assets'?g.types.join(', '):g.owner?.displayName||'-',g.assignedTo.map(a=>a.name).filter(Boolean).slice(0,3).join(', ')||'Unassigned',<Badge value={g.status}/>,g.reviewOverdue?<button className="rw-action" disabled={lead&&g.ownerLeadId!==profile.id} onClick={()=>requestReview(g)}>Review due</button>:new Date(g.reviewDueAt).toLocaleDateString()])} empty={query?'No matching groups':'No groups created yet'}/></Panel>}
 </>}
 </>)}
 {modal&&<div className="rw-modal-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="smart-dialog" className={'rw-modal '+(modal.type==='trace'?'sg-wide-modal':modal.type==='decision'?'rw-review-modal':'')}><div className="rw-panel-head"><h2 id="smart-dialog">{({remove:'Confirm access removal',status:modal.assignment?.status==='paused'?'Resume assignment':'Pause assignment',expiry:'Edit assignment expiry',review:'Confirm periodic review',decision:modal.decision==='approve'?'Approve request':'Reject request','request-access':'Request Access',trace:'Who can reach what',history:'Audit event',trail:'Approval trail',membership:'Request member additions'})[modal.type]}</h2><button className="rw-action" disabled={busy} onClick={()=>setModal(null)}>Close</button></div>
 {modal.type==='remove'&&<div className="rw-form"><p><strong>{modal.impact.peopleCount} people</strong> are covered by the affected access paths. {modal.impact.assignmentCount} assignments are linked.</p><p>{modal.row.deny?'Revoking this deny rule can restore access through other eligible grants.':'Other valid grants may preserve access.'} This action is audited.</p><label className="sg-check"><input type="checkbox" checked={terminate} onChange={e=>setTerminate(e.target.checked)}/>Terminate affected live sessions</label><label className="sg-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I understand that access paths will be revoked</label><button className="rw-action rw-primary" disabled={busy||!confirmed} onClick={async()=>{if(await run(()=>api('/'+modal.kind+'/'+modal.row.id,'DELETE',{previewToken:modal.impact.previewToken,terminateSessions:terminate}))){setModal(null);if(modal.kind==='group'){go(view);setNotice('Group deleted. Access paths were revoked.');}refresh();}}}>{busy?'Removing...':modal.kind==='group'?'Delete group':'Revoke assignment'}</button></div>}
 {modal.assignment && <div className="sg-assignment-context"><strong>{modal.assignment.accountName||modal.assignment.assetGroupName}</strong><span>{modal.assignment.targetName} ? {modal.assignment.peopleCount} people</span></div>}
 {modal.type==='status'&&<div className="rw-form">
  <p>{modal.assignment.status==='paused'?'Access will resume under the existing rules and schedule.':modal.assignment.deny?'Pausing this deny rule can restore access through other eligible grants.':'This assignment will stop granting access until an administrator resumes it.'}</p>
  {modal.assignment.status!=='paused'&&<label className="sg-check"><input type="checkbox" checked={terminate} disabled={busy} onChange={e=>setTerminate(e.target.checked)}/>Terminate affected live sessions</label>}
  <button className="rw-action rw-primary" disabled={busy} onClick={()=>confirmAssignmentChange(()=>api('/assignments/'+modal.assignment.id+'/status','POST',{status:modal.assignment.status==='paused'?'active':'paused',version:modal.assignment.version,terminateSessions:modal.assignment.status!=='paused'&&terminate}))}>{busy?'Saving?':modal.assignment.status==='paused'?'Resume assignment':'Pause assignment'}</button>
 </div>}
 {modal.type==='expiry'&&<form className="rw-form" onSubmit={event=>{
  event.preventDefault();
  confirmAssignmentChange(()=>api('/assignments/'+modal.assignment.id+'/expiry','PATCH',{endsAt:new Date(expiry).toISOString(),version:modal.assignment.version}));
 }}>
  <p>Current expiry {modal.assignment.endsAt?date(modal.assignment.endsAt):'is permanent'}. Choose an earlier end time.</p>
  <Field label="New expiry (local time)" type="datetime-local" required value={expiry} disabled={busy} onChange={event=>setExpiry(event.target.value)}/>
  <button className="rw-action rw-primary" disabled={busy || !expiry}>{busy?'Saving?':'Save expiry'}</button>
 </form>}
 {['review','decision','membership'].includes(modal.type)&&<form className="rw-form" onSubmit={async e=>{e.preventDefault();let result;if(modal.type==='review')result=await run(()=>api('/groups/'+modal.group.id+'/review','POST',{version:modal.group.version,note}));else if(modal.type==='decision')result=await run(()=>api('/requests/'+modal.request.id+'/decision','POST',{decision:modal.decision,note:note.trim()}));else result=await run(()=>api('/groups/'+modal.group.id+'/membership-request','POST',{userIds:memberIds,reason:note}));if(result){setModal(null);refresh();}}}>{modal.type==='review'?<p>Confirm that <strong>{modal.group.name}</strong> and its current membership are still needed. The next review will be due in 90 days.</p>:modal.type==='decision'?<><p>{modal.decision==='approve'?'Approve':'Reject'} the request from {modal.request.person}?<br/>{modal.request.reason}{modal.request.payload?.ticket&&<><br/>Ticket {modal.request.payload.ticket}</>}</p><RequestLocation location={modal.request.payload.browserLocation}/></>:<Picker label="team members" options={(data.catalog?.users||[]).map(u=>({id:u.id,label:u.displayName,detail:u.email}))} selected={memberIds} onChange={setMemberIds}/>}<Field label={modal.type==='membership'?'Business reason':modal.type==='decision'?'Reason':'Review note'}><textarea autoFocus rows={modal.type==='decision'?5:undefined} required minLength={modal.type==='membership'?10:3} maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></Field><button className="rw-action rw-primary" disabled={busy||modal.type==='membership'&&!memberIds.length||modal.type==='decision'&&note.trim().length<3}>{modal.type==='decision'?(modal.decision==='approve'?'Approve request':'Reject request'):'Confirm'}</button></form>}
 {requestingAccess&&(requestResources?.error
  ? <p className="rw-message rw-error" role="alert">{requestResources.error}</p>
  : <UserRequestForm resources={requestResources?.items} saving={busy} onCancel={()=>setModal(null)}
     onSubmit={async payload=>{
      const result=await run(async()=>api('/runtime/requests','POST',{...payload,reason:payload.reason.trim(),location:await getCurrentLocation()}));
      if(!result)return;
      setModal(null);setRequestFilter('mine');setRequestQuery('');refresh();
     }}/>)}
 {modal.type==='history'&&<div className="rw-form"><p>{modal.event.actorRole} / {modal.event.actorId}<br/>{date(modal.event.createdAt)}</p><pre className="sg-audit-json">{JSON.stringify(modal.event.metadata,null,2)}</pre></div>}
 {modal.type==='trail'&&<div className="rw-form">{!lead&&<div className="sg-request-details"><strong>{accountNames.get(modal.request.assignmentId)||modal.request.assetName||modal.request.groupName||'Smart Group request'}</strong><span>{modal.request.person||'Former member'}</span><span>Submitted {date(modal.request.createdAt)}</span><span>Expires {date(modal.request.expiresAt)}</span>{modal.request.payload.ticket&&<span>Ticket {modal.request.payload.ticket}</span>}{modal.request.payload.durationMinutes&&<span>Requested {modal.request.payload.durationMinutes} min</span>}<Badge value={modal.request.effectiveStatus}/></div>}<p>{modal.request.reason}</p><RequestLocation location={modal.request.payload.browserLocation}/>{modal.request.decisions.length?modal.request.decisions.map(d=><div key={d.id}><Badge value={d.decision}/><p>{d.slot} / {d.actorId.slice(0,8)} / {date(d.createdAt)}</p><p>{d.note||'No note'}</p></div>):<p>No decisions recorded yet.</p>}</div>}
 {modal.type==='trace'&&<div className="rw-stack sg-trace"><form className="rw-form" onSubmit={async e=>{e.preventDefault();const params=new URLSearchParams(traceKey?{resourceKey:traceKey}:{userId:tracePerson});const r=await run(()=>api('/reach?'+params));if(r)setTrace(r);}}><Field label="Pick an asset"><select value={traceKey} onChange={e=>{setTraceKey(e.target.value);setTracePerson('');}}><option value="">Choose an asset</option>{(data?.catalog?.resources||[]).map(r=><option key={r.key} value={r.key}>{r.name}</option>)}</select></Field><Field label="Or pick a person"><select value={tracePerson} onChange={e=>{setTracePerson(e.target.value);setTraceKey('');}}><option value="">Choose a user</option>{(data?.catalog?.users||[]).map(u=><option key={u.id} value={u.id}>{u.displayName}</option>)}</select></Field><button className="rw-action" disabled={busy||!traceKey&&!tracePerson}>Show access paths</button></form>{trace&&<><p className="sg-description">{trace.note}</p><Table columns={['Person','Asset','Via','Access','Status']} rows={trace.paths.map(p=>[p.person,p.asset,p.group+' / '+p.target,p.deny?'Deny':p.level,p.denied?'Blocked by Deny':p.eligible?'Conditional access':p.status])} empty="No access paths found"/></>}</div>}
 {error&&<div className="rw-message rw-error sg-dialog-error">
  <p role="alert">{error}</p>
  {mutationConflict&&<button className="rw-action mt-2" onClick={()=>{setError('');setModal(null);refresh();}}><RefreshCw size={14}/>Refresh assignments</button>}
 </div>}
 </section></div>}
 </>}</div>;
}
