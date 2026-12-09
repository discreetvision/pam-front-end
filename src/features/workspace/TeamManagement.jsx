import RequestLocation from './RequestLocation';
import { protocolLabel } from '../../utils/protocolLabels';
import useModalFocus from './useModalFocus';
import {useEffect,useState} from 'react';
import {Plus,Users} from 'lucide-react';
import {Panel,Table,Empty} from './WorkspaceShell';
import {workspaceApi} from './workspaceApi';
export default function TeamManagement({token}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[modal,setModal]=useState(false),[name,setName]=useState(''),[lead,setLead]=useState(''),[users,setUsers]=useState([]),[assets,setAssets]=useState([]),[revision,setRevision]=useState(0);
 const [reviewDialog,setReviewDialog]=useState(null),[reason,setReason]=useState('');
 const closeModal=()=>{setModal(false);setReviewDialog(null);};
 useModalFocus(!!modal||!!reviewDialog,closeModal,busy);
 function openReview(request,decision){setError('');setReason('');setReviewDialog({request,decision});}
 useEffect(()=>{let live=true;workspaceApi('/api/v1/admin/teams',token).then(r=>{if(live)setData(r);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[token,revision]);
 async function review(id,decision){setBusy(true);setError('');try{await workspaceApi('/api/v1/admin/teams/requests/'+id+'/review',token,'POST',{decision,note:reason.trim()});setReviewDialog(null);setRevision(n=>n+1);}catch(e){setError(e.message);}finally{setBusy(false);}}
 const toggle=(setter,id)=>setter(rows=>rows.includes(id)?rows.filter(r=>r!==id):[...rows,id]);
 return <div className="rw-stack"><div className="rw-page-head"><div><p className="rw-eyebrow">ORGANIZATION</p><h1>Teams</h1><p>Assign a team lead, members and resources. Team membership does not grant asset access.</p></div><button className="rw-action rw-primary" disabled={!data} onClick={()=>{setModal(true);setName('');setLead('');setUsers([]);setAssets([]);}}><Plus size={15}/>Create team</button></div>{error&&!reviewDialog&&<p role="alert" className="rw-message">{error}</p>}<Panel title="Your organization’s teams"><Table columns={['Team','Team lead','Created']} rows={(data?.teams||[]).map(t=>[<strong>{t.name}</strong>,data.leads.find(l=>l.id===t.leadAdminId)?.displayName||'Lead unavailable',new Date(t.createdAt).toLocaleDateString()])} empty={data?'No teams created':'Loading teams...'}/></Panel><Panel title="Access requests" description="Grant access in Connections, then mark the request fulfilled. Requests submitted by leads can be independently reviewed here."><Table columns={['Member','Asset','Reason','Status','Final review']} rows={(data?.requests||[]).map(r=>[data.members.find(m=>m.id===r.userId)?.displayName||'Member',data.assets.find(a=>a.id===r.assetId)?.name||'Asset',r.reason,r.status.replaceAll('_',' '),<div className="rw-inline"><button disabled={busy||(r.status==='pending'&&!r.requestedByLeadId)} className="rw-action" onClick={()=>openReview(r,'fulfilled')}>Mark fulfilled</button><button disabled={busy} className="rw-action" onClick={()=>openReview(r,'rejected')}>Reject</button></div>])} empty="No requests awaiting review"/></Panel>{reviewDialog&&<div className="rw-modal-backdrop">
  <section className="rw-modal rw-review-modal" role="dialog" aria-modal="true" aria-labelledby="admin-team-review-title">
    <div className="rw-panel-head">
      <h2 id="admin-team-review-title">{reviewDialog.decision==='fulfilled'?'Mark request fulfilled':'Reject request'}</h2>
      <button className="rw-action" disabled={busy} onClick={closeModal}>Close</button>
    </div>
    <form className="rw-form" onSubmit={event=>{event.preventDefault();void review(reviewDialog.request.id,reviewDialog.decision);}}>
      <p>{reviewDialog.request.reason}</p>
      <RequestLocation location={reviewDialog.request.browserLocation}/>
      <label>Reason<textarea autoFocus rows={5} required minLength={3} maxLength={1000} value={reason} onChange={event=>setReason(event.target.value)}/></label>
      {error&&<p role="alert" className="rw-message rw-error">{error}</p>}
      <button className="rw-action rw-primary" disabled={busy||reason.trim().length<3}>{busy?'Saving?':reviewDialog.decision==='fulfilled'?'Mark fulfilled':'Reject request'}</button>
    </form>
  </section>
 </div>}{modal&&<div className="rw-modal-backdrop"><section className="rw-modal" role="dialog" aria-modal="true" aria-labelledby="create-team-title"><div className="rw-panel-head"><h2 id="create-team-title">Create team</h2><button className="rw-action" disabled={busy} onClick={()=>setModal(false)}>Close</button></div>{!data.leads.length?<Empty icon={Users} title="An active team lead is required" description="Provision a Lead identity in your organization before assigning a team."/>:<form className="rw-form" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{await workspaceApi('/api/v1/admin/teams',token,'POST',{name,leadAdminId:lead,userIds:users,assetIds:assets});setModal(false);setRevision(n=>n+1);}catch(e){setError(e.message);}finally{setBusy(false);}}}><label>Team name<input autoFocus required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><label>Team lead<select required value={lead} onChange={e=>setLead(e.target.value)}><option value="">Choose a lead</option>{data.leads.map(l=><option key={l.id} value={l.id}>{l.displayName} · {l.email}</option>)}</select></label><fieldset><legend className="mb-3 text-xs font-semibold">Members</legend><div className="rw-stack max-h-44 overflow-auto">{data.members.map(m=><label className="rw-check" key={m.id}><input type="checkbox" checked={users.includes(m.id)} onChange={()=>toggle(setUsers,m.id)}/>{m.displayName} · {m.companyEmail||m.email}</label>)}</div></fieldset><fieldset><legend className="mb-3 text-xs font-semibold">Team resources</legend><div className="rw-stack max-h-44 overflow-auto">{data.assets.map(a=><label className="rw-check" key={a.id}><input type="checkbox" checked={assets.includes(a.id)} onChange={()=>toggle(setAssets,a.id)}/>{a.name} · {protocolLabel(a.protocol)}</label>)}</div></fieldset>{error&&<p role="alert" className="text-xs">{error}</p>}<button className="rw-action rw-primary" disabled={busy}>{busy?'Creating...':'Create team'}</button></form>}</section></div>}</div>;
}
