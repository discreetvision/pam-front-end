import {navigateBrowser} from '../../app/routing/useBrowserRoute'
import GeolocationPolicyField from "./GeolocationPolicyField";
import OperationProgress from '../../shared/ui/OperationProgress';
import {useId,useLayoutEffect,useRef,useState} from 'react';
import { ArrowLeft,Check,Eye,Layers,Minus,Plus,Users,ShieldCheck} from 'lucide-react';
import {Panel} from '../../shared/ui/workspace/WorkspaceShell';
const split=value=>[...new Set(value.split(',').map(s=>s.trim()).filter(Boolean))];
export const blankGroup=kind=>({kind,name:'',description:'',mode:'manual',resourceKeys:[],userIds:[],rule:kind==='asset'?{types:[],environments:[],providers:[],tags:[]}:{departments:[],locations:[],authWays:[]},nestedGroupIds:[],ownerLeadId:null,allowLeadManage:false,status:'active'});
export function groupDraft(group){return {...blankGroup(group.kind),name:group.name,description:group.description,mode:group.mode,resourceKeys:group.selection.resourceKeys||[],userIds:group.selection.userIds||[],rule:group.selection.rule||{},nestedGroupIds:group.nestedGroupIds||[],ownerLeadId:group.ownerLeadId,allowLeadManage:group.allowLeadManage,status:group.status,version:group.version};}
const defaultRules={approval:'none',weekdays:[0,1,2,3,4,5,6],startHourUtc:0,endHourUtc:24,mfaRequired:true,requireRecording:false,officeOnly:false,officeCidrs:[],geolocation:null,reasonRequired:true,approvalMinutes:60};
export const blankAssignment=()=>({assetGroupId:'',accountId:null,accountType:null,scope:'group',targetKind:'user_group',targetId:'',level:'view',deny:false,rules:{...defaultRules},databasePolicy:null,startsAt:null,endsAt:null,status:'active'});
export function assignmentDraft(a){return {assetGroupId:a.assetGroupId||'',accountId:a.accountId,accountType:a.accountType,scope:a.accountId?'account':'group',targetKind:a.targetKind,targetId:a.targetUserId||a.targetGroupId||a.targetLeadId||a.targetTeamId,level:a.level,deny:a.deny,rules:a.rules,databasePolicy:a.databasePolicy,startsAt:a.startsAt,endsAt:a.endsAt,status:a.status==='paused'?'paused':'active',version:a.version};}
export function Field({label,help,children,...props}){return <label className="sg-field"><span>{label}</span>{children||<input {...props}/ >}{help&&<small>{help}</small>}</label>;}
export function Picker({options,selected,onChange,label,disabled=false}){const [query,setQuery]=useState('');const filtered=options.filter(row=>(row.label+' '+(row.detail||'')).toLowerCase().includes(query.toLowerCase()));return <div className="sg-picker"><div className="sg-picker-head"><input aria-label={'Search '+label} placeholder={'Search '+label+'...'} value={query} onChange={e=>setQuery(e.target.value)}/><span>{selected.length} selected</span></div><div className="sg-picker-list">{filtered.slice(0,100).map(row=><label key={row.id}><input type="checkbox" disabled={disabled} checked={selected.includes(row.id)} onChange={()=>onChange(selected.includes(row.id)?selected.filter(id=>id!==row.id):[...selected,row.id])}/><span><strong>{row.label}</strong>{row.detail&&<small>{row.detail}</small>}</span></label>)}{!filtered.length&&<p>No matching {label}.</p>}{filtered.length>100&&<p>Showing 100 matches. Search to find more.</p>}</div></div>;}
function Preview({value,onEdit,onSave,busy}){return <section className="sg-preview" role="status"><div className="sg-preview-heading"><Eye size={19}/><div><strong>Review the impact</strong><small>Membership is rechecked when you save.</small></div></div><div className="sg-preview-counts"><span><strong>{value.peopleCount}</strong> {value.agent?'agent':'people'}</span><span><strong>{value.assetCount}</strong> assets</span>{value.memberCount!==undefined&&<span><strong>{value.memberCount}</strong> group members</span>}{value.affectedPeople>0&&<span><strong>{value.affectedPeople}</strong> people on existing assignments</span>}</div>{value.people?.length>0&&<p>{value.people.filter(Boolean).slice(0,8).join(', ')}{value.peopleCount>8?' and others':''}</p>}{value.warnings?.map(text=><p className="sg-warning" key={text}>{text}</p>)}<div className="sg-form-actions"><button type="button" className="rw-action" disabled={busy} onClick={onEdit}><ArrowLeft size={13}/>Edit</button><button type="button" className="rw-action rw-primary" disabled={busy} onClick={onSave}><Check size={14}/>{busy?'Saving...':'Confirm and save'}</button></div></section>;}
export function GroupForm({initial,data,onPreview,onSave,onCancel,busy,error,lead=false,currentId}){
 const [draft,setDraft]=useState(initial),[preview,setPreview]=useState(null),[rawRules,setRawRules]=useState(Object.fromEntries(Object.entries(initial.rule||{}).map(([k,v])=>[k,Array.isArray(v)?v.join(', '):''])));
 const patch=(key,value)=>{setPreview(null);setDraft(d=>({...d,[key]:value}));};
 const rule=(key,value)=>patch('rule',{...draft.rule,[key]:value});
 async function submit(e){e.preventDefault();const value=await onPreview(draft);if(value)setPreview(value);}
 const catalogue=data.catalog||{resources:[],users:[],leads:[]};
 const assetOptions=catalogue.resources.map(r=>({id:r.key,label:r.name,detail:r.type+' / '+r.provider+' / '+r.environment}));
 const userOptions=catalogue.users.map(u=>({id:u.id,label:u.displayName,detail:(u.department||'No department')+' / '+u.email+' / '+u.status}));
 return <form onSubmit={submit} className="rw-stack"><fieldset disabled={busy||!!preview} className="sg-form-grid"><div className="rw-stack"><Panel title="Group details"><div className="rw-form"><Field label="Name" required minLength={2} maxLength={120} autoFocus value={draft.name} onChange={e=>patch('name',e.target.value)}/><Field label="Description"><textarea maxLength={1000} rows={3} value={draft.description} onChange={e=>patch('description',e.target.value)}/></Field><div className="sg-field-pair"><Field label="Status"><select value={draft.status} disabled={lead} onChange={e=>patch('status',e.target.value)}><option value="active">Active</option><option value="disabled">Disabled</option></select></Field><Field label={draft.kind==='user'?'Group owner *':'Review owner (optional)'}><select required={draft.kind==='user'} disabled={lead} value={draft.ownerLeadId||''} onChange={e=>patch('ownerLeadId',e.target.value||null)}><option value="">{draft.kind==='user'?'Choose a Team Lead':'Tenant administrators'}</option>{catalogue.leads.map(l=><option key={l.id} value={l.id}>{l.displayName}</option>)}</select></Field></div>{draft.kind==='user'&&<label className="sg-check"><input type="checkbox" disabled={lead} checked={draft.allowLeadManage} onChange={e=>patch('allowLeadManage',e.target.checked)}/><span>Let the owner edit notes and remove members<small>Additions require administrator approval.</small></span></label>}{draft.kind==='user'&&!catalogue.leads.length&&!lead&&<p className="sg-warning">Create an active Team Lead under Users before saving this group.</p>}</div></Panel><Panel title={draft.kind==='asset'?'Assets in this group':'People in this group'} description={draft.mode==='automatic'?'Matching joiners are included; leavers stop matching automatically.':'Choose only the resources or users this group needs.'}><div className="rw-form"><div className="sg-mode-switch"><button type="button" aria-pressed={draft.mode==='manual'} disabled={lead} onClick={()=>{patch('mode','manual');patch('rule',blankGroup(draft.kind).rule);}}>Manual</button><button type="button" aria-pressed={draft.mode==='automatic'} disabled={lead} onClick={()=>{patch('mode','automatic');patch('resourceKeys',[]);patch('userIds',[]);}}>Automatic rules</button></div>{draft.mode==='manual'?<Picker label={draft.kind==='asset'?'assets':'users'} options={draft.kind==='asset'?assetOptions:userOptions} selected={draft.kind==='asset'?draft.resourceKeys:draft.userIds} onChange={ids=>patch(draft.kind==='asset'?'resourceKeys':'userIds',ids)}/>:<div className="rw-stack">{draft.kind==='asset'?<><div className="sg-checkbox-grid">{['database','server','cloud','web','api'].map(type=><label key={type}><input type="checkbox" checked={(draft.rule.types||[]).includes(type)} onChange={()=>rule('types',(draft.rule.types||[]).includes(type)?draft.rule.types.filter(t=>t!==type):[...draft.rule.types||[],type])}/>{type}</label>)}</div>{[['environments','Environments','production, staging'],['providers','Providers','mysql, mongodb'],['tags','All of these tags','critical, finance']].map(([key,label,placeholder])=><Field key={key} label={label} placeholder={placeholder} value={rawRules[key]||''} onChange={e=>{setRawRules(r=>({...r,[key]:e.target.value}));rule(key,split(e.target.value));}}/>)}</>:<>{[['departments','Departments','DBA, Engineering'],['locations','Locations','Mumbai, Pune']].map(([key,label,placeholder])=><Field key={key} label={label} placeholder={placeholder} value={rawRules[key]||''} onChange={e=>{setRawRules(r=>({...r,[key]:e.target.value}));rule(key,split(e.target.value));}}/>)}<Field label="Identity source"><select value={draft.rule.authWays?.[0]||''} onChange={e=>rule('authWays',e.target.value?[e.target.value]:[])}><option value="">Any source</option><option value="local">Local</option><option value="active_directory">Active Directory</option><option value="entra_id">Entra ID</option><option value="google_workspace">Google Workspace</option></select></Field></>}</div>}</div></Panel>{draft.kind==='user'&&!lead&&<Panel title="Nested groups" description="Members of child groups inherit membership here. Five levels maximum."><div className="rw-form"><Picker label="user groups" options={data.groups.filter(g=>g.kind==='user'&&g.id!==currentId).map(g=>({id:g.id,label:g.name,detail:g.memberCount+' members'}))} selected={draft.nestedGroupIds} onChange={ids=>patch('nestedGroupIds',ids)}/></div></Panel>}</div><div className="rw-stack"><Panel title="Access stays separate"><div className="sg-help"><Layers size={22}/><h3>{draft.kind==='asset'?'Asset Group = what':'User Group = who'}</h3><p>Creating a group does not grant access. Use an assignment to connect people and assets with explicit rules.</p><div><ShieldCheck size={15}/><span>Changes are audited.</span></div><div><Users size={15}/><span>Owners review groups every 90 days.</span></div></div></Panel></div></fieldset>{error&&<p role="alert" className="rw-message rw-error">{error}</p>}{preview?<Preview value={preview} onEdit={()=>setPreview(null)} busy={busy} onSave={async()=>{if(!await onSave(draft,preview.previewToken))setPreview(null);}}/>:<div className="sg-form-actions"><button type="button" className="rw-action" disabled={busy} onClick={onCancel}>Cancel</button><button className="rw-action rw-primary" disabled={busy}><Eye size={14}/>{busy?'Calculating...':'Preview group'}</button></div>}</form>;
}
const delegatedOperations = ['SELECT', 'SHOW', 'DESCRIBE', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP'];
const providerOperations={
 mysql:['SELECT','SHOW','DESCRIBE','INSERT','UPDATE','DELETE','CREATE','DROP'],
 postgresql:delegatedOperations, oracle:delegatedOperations, mssql:delegatedOperations,
 mongodb:['find','count','distinct','aggregate','listCollections','listIndexes','insert','update','delete','create','drop'],
};
export const providerLabels={postgresql:'PostgreSQL',oracle:'Oracle',mssql:'SQL Server',mysql:'MySQL',mongodb:'MongoDB'};
function databaseDrafts(stored){
 return Object.fromEntries(Object.entries(providerOperations).map(([provider,operations])=>{
  const policy=Array.isArray(stored?.databases)?(['mysql','mongodb'].includes(provider)?stored:undefined):stored?.[provider];
  return [provider,{policy,enabled:policy?.enabled??(!stored||Array.isArray(stored.databases)),databases:policy?.databases.join(', ')||'',
   allDatabases:policy?.allDatabases??false,targets:policy?.targets.join(', ')||'*',
   limits:{maxCommands:policy?.maxCommands??50,maxDailyCommands:policy?.maxDailyCommands??200,sessionMinutes:policy?.sessionMinutes??30,idleMinutes:policy?.idleMinutes??5},
   requireConfirmation:policy?.requireConfirmation??true,
   denied:policy?.deniedOperations??(provider==='mongodb'?['drop']:['DROP']),
   customCommands:policy?.customDeniedCommands?.map(({operation,target})=>operation+' '+target).join('\n')||'',
   allowed:(policy?.allowedOperations|| (provider==='mysql'?['SELECT','SHOW','DESCRIBE']:provider==='mongodb'?['find','count','listCollections','listIndexes']:['SELECT'])).filter(operation=>operations.includes(operation))}];
 }));
}
function parseCustomCommands(value, operations) {
 const lines=value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
 if(lines.length>50)throw new Error('Enter up to 50 custom command rules.');
 return lines.map((line,index)=>{
  const match=/^(\S+)\s+([A-Za-z_][\w$]{0,119})$/.exec(line);
  const operation=match&&operations.find(item=>item.toLowerCase()===match[1].toLowerCase());
  if(!operation)throw new Error('Custom rule '+(index+1)+' needs a listed command and an exact table or collection name.');
  return {operation,target:match[2]};
 });
}
function CommandRuleRows({label, help, value, onChange, placeholder, maxRows, maxLength, required=false, invalid=false}) {
 const rows=value.split(/\r?\n/);
 const helpId=useId();
 const list=useRef(null);
 const focusIndex=useRef(null);
 useLayoutEffect(()=>{
  if(focusIndex.current===null)return;
  list.current?.querySelectorAll('input')[focusIndex.current]?.focus();
  focusIndex.current=null;
 },[value]);
 const needsValue=required&&!rows.some(row=>row.trim());

 return <fieldset className="sg-command-rule-editor">
  <legend>{label}</legend>
  <small id={helpId}>{help}</small>
  <div className="sg-command-rule-list" ref={list}>
   {rows.map((row,index)=><div className="sg-command-rule-row" key={index}>
    <input type="text" aria-label={label+' '+(index+1)} aria-describedby={helpId} aria-invalid={invalid||undefined}
     required={needsValue&&index===0} maxLength={maxLength} value={row} placeholder={placeholder}
     onChange={event=>onChange(rows.map((current,i)=>i===index?event.target.value:current).join('\n'))}/>
    <button type="button" className="rw-action sg-command-rule-button" aria-label={'Remove rule '+(index+1)}
     disabled={rows.length===1&&!row} onClick={()=>{
      focusIndex.current=Math.max(0,Math.min(index,rows.length-2));
      onChange(rows.filter((_,i)=>i!==index).join('\n'));
     }}><Minus size={15} aria-hidden="true"/></button>
    {index===rows.length-1&&<button type="button" className="rw-action sg-command-rule-button"
     aria-label="Add command rule" disabled={rows.length>=maxRows} onClick={()=>{
      focusIndex.current=rows.length;
      onChange(value+'\n');
     }}><Plus size={15} aria-hidden="true"/></button>}
   </div>)}
  </div>
 </fieldset>;
}
function AllowedDatabases({ value, onChange, required, savedNames, oracle }) {
 const selected=split(value);
 function selectNames(names) {
  onChange([...new Set([...selected,...names])].join(', '));
 }
 return <div className="sg-database-picker">
  {savedNames&&<div className="sg-saved-databases">
   <div><strong>Saved database names</strong>
   {savedNames.length>0&&<button type="button" className="rw-action" disabled={savedNames.every(name=>selected.includes(name))} onClick={()=>selectNames(savedNames)}>All listed</button>}</div>
   {savedNames.length ? <ul>{savedNames.map(name=><li key={name}>
    <label className="sg-check"><input type="checkbox" checked={selected.includes(name)} onChange={event=>event.target.checked?selectNames([name]):onChange(selected.filter(item=>item!==name).join(', '))}/><span>{name}</span></label>
   </li>)}</ul> : <p>This vault account has no saved, assignable database name. Enter the exact database name to allow below.</p>}
  </div>}
  <Field label={oracle?"Allowed Oracle services":"Allowed databases"} required={required} value={value} placeholder="reporting, finance" help="Enter exact names separated by commas. Only these databases are allowed." onChange={event=>onChange(event.target.value)}/>
 </div>;
}
export function AssignmentForm({initial,data,onPreview,onSave,onCancel,busy,error,agentMode=false}){
 const supportedAgentAccount=s=>s.type==='server'?s.provider==='linux'&&s.protocol==='SSH':s.type==='database'&&['mysql','postgresql'].includes(s.provider.toLowerCase());
 const [draft,setDraft]=useState(initial),[preview,setPreview]=useState(null),[providerDrafts,setProviderDrafts]=useState(()=>databaseDrafts(initial.databasePolicy)),[cidrs,setCidrs]=useState(initial.rules.officeCidrs.join(', '));
 const [locationError,setLocationError]=useState(""),[locating,setLocating]=useState(false);
 const [commandError,setCommandError]=useState(null);
 const serverOptions=data.capabilities?.serverCommands||[];
 const [serverCommands,setServerCommands]=useState(initial.rules.serverCommands?.commands||['identity','hostname']);
 const [serverCommandText,setServerCommandText]=useState(()=>{
  const previous=initial.rules.serverCommands;
  return [
   ...(previous?.directories||[]).map(path=>(path.startsWith('/')?'allow ls ':'allow Get-ChildItem ')+path),
   ...(previous?.typedCommands||[]),
  ].join('\n');
 });
 const patch=(key,value)=>{setPreview(null);setDraft(d=>({...d,[key]:value}));};
 const rule=(key,value)=>{setPreview(null);setDraft(d=>({...d,rules:{...d.rules,[key]:value}}));};
 const group=data.groups.find(g=>g.id===draft.assetGroupId);
 const accountScope=draft.scope==='account';
 const accountOptions=data.catalog.resources.flatMap(resource=>resource.sources||[]).filter(source=>source.status==='active'&&(!agentMode||supportedAgentAccount(source)));
 const chosenAccount=accountOptions.find(source=>source.id===draft.accountId&&source.type===draft.accountType);
 const supportsAccountConsole=chosenAccount?.type==='database'&&Object.hasOwn(providerOperations,chosenAccount.provider.toLowerCase());
 const providers=(accountScope?(supportsAccountConsole?[chosenAccount.provider.toLowerCase()]:[]):group?.databaseProviders||[]).filter(p=>!agentMode||['mysql','postgresql'].includes(p));
 const hasSsh=accountScope?chosenAccount?.protocol==='SSH':group?.hasSsh;
 const showServerPolicy=hasSsh&&draft.level!=='view'&&!draft.deny;
 const hasOtherAssets=accountScope?!!chosenAccount&&!supportsAccountConsole&&!hasSsh:group?.hasUnfilteredAssets;
 function updateProvider(provider,patch){
  setPreview(null);
  setCommandError(null);
  setProviderDrafts(previous=>({...previous,[provider]:{...previous[provider],...patch}}));
 }
 const savedNames=accountScope&&supportsAccountConsole ? data.catalog.databaseHints?.[draft.accountId]||[] : null;
 function changeScope(scope) {
  setPreview(null);
  setProviderDrafts(databaseDrafts(null));
  setDraft(previous=>({...previous,scope,assetGroupId:'',accountId:null,accountType:null,level:'view',deny:false}));
 }
 function pickAccount(value) {
  const [accountType,accountId]=value.split(':');
  setPreview(null);
  setProviderDrafts(databaseDrafts(null));
  setDraft(previous=>({...previous,accountType:accountType||null,accountId:accountId||null,level:'view'}));
 }
 const targetsList=agentMode?data.agents.map(a=>({id:a.id,label:a.name+' / '+a.status+' / '+a.id.slice(0,8)})):draft.targetKind==='user_group'?data.groups.filter(g=>g.kind==='user').map(g=>({id:g.id,label:g.name})):draft.targetKind==='lead'?data.catalog.leads.map(u=>({id:u.id,label:u.displayName})):draft.targetKind==='team'?(data.catalog.teams||[]).map(team=>({id:team.id,label:team.name})):data.catalog.users.map(u=>({id:u.id,label:u.displayName+(u.status==='active'?'':' ('+u.status+')')}));
 const body=()=>{
  const {scope,...values}=draft;
  const {serverCommands:previousServerCommands,...assignmentRules}=values.rules;
  const rules=showServerPolicy?{...assignmentRules,serverCommands:{
   commands:serverCommands,directories:[],typedCommands:serverCommandText.split(/\r?\n/).map(line=>line.trim()).filter(Boolean),
  }}:assignmentRules;
  const policyProviders=draft.level!=='view'&&!draft.deny?providers:[];
  const policies=Object.fromEntries(policyProviders.filter(provider=>providerDrafts[provider].enabled).map(provider=>{
   const entry=providerDrafts[provider];
   const {allDatabases:previousAll,customDeniedCommands:previousCommands,...previous}=entry.policy||{};
   const customDeniedCommands=parseCustomCommands(entry.customCommands,providerOperations[provider]);
   return [provider,{...previous,...entry.limits,enabled:true,databases:entry.allDatabases?[]:split(entry.databases),
    ...(entry.allDatabases?{allDatabases:true}:{}),targets:split(entry.targets),allowedOperations:entry.allowed,requireConfirmation:entry.requireConfirmation,
    deniedOperations:entry.denied,...(customDeniedCommands.length?{customDeniedCommands}:{})}];
  }));
  return {...values,rules,assetGroupId:accountScope?null:draft.assetGroupId||null,accountId:accountScope?draft.accountId:null,
   accountType:accountScope?draft.accountType:null,databasePolicy:draft.level!=='view'&&!draft.deny&&Object.keys(policies).length?policies:null};
 };
 async function submit(e){
  e.preventDefault();
  if(locating)return;
  setLocationError("");
  setCommandError(null);
  const fence=draft.rules.geolocation;
  if(fence && (!Number.isFinite(fence.latitude) || !Number.isFinite(fence.longitude))){
   setLocationError("Enter a latitude and longitude, or use your current location.");
   return;
  }
  if(fence && (fence.accuracyMeters??0)>=fence.radiusKm*1000){
   setLocationError("The allowed radius must be larger than the center point?s accuracy margin.");
   return;
  }
  for(const provider of draft.level!=='view'&&!draft.deny?providers:[]){
   if(!providerDrafts[provider].enabled)continue;
   try{parseCustomCommands(providerDrafts[provider].customCommands,providerOperations[provider]);}
   catch(cause){setCommandError({provider,message:cause.message});return;}
  }
  const value=await onPreview(body());
  if(value)setPreview(value);
 }
 return <form onSubmit={submit} className="rw-stack" aria-busy={busy}>{busy&&<OperationProgress label={preview?"Saving assignment":"Checking assignment scope"}/>}<fieldset disabled={busy||!!preview} className="sg-form-grid sg-assignment-form"><div className="rw-stack"><Panel title="1. Asset and recipient"><div className="rw-form"><Field label="Assignment scope">
  <select value={draft.scope} onChange={event=>changeScope(event.target.value)}><option value="group">Asset group</option><option value="account">Specific vault account</option></select>
 </Field>{accountScope?<Field label="Vault account *"><select required value={draft.accountId?draft.accountType+':'+draft.accountId:''} onChange={event=>pickAccount(event.target.value)}><option value="">Choose a vault account</option>{['database','server','cloud','web','api'].map(type=><optgroup key={type} label={({database:'Databases',server:'Servers',cloud:'Cloud applications',web:'Web accounts',api:'API credentials'})[type]}>{accountOptions.filter(source=>source.type===type).map(source=><option key={source.id} value={type+':'+source.id}>{source.title}{source.awsRole ? ' (AWS role profile)' : ''}{source.username?' \u00b7 '+source.username:''}</option>)}</optgroup>)}</select></Field>:<Field label="Asset Group *"><select required value={draft.assetGroupId} onChange={e=>patch('assetGroupId',e.target.value)}><option value="">Choose an asset group</option>{data.groups.filter(g=>g.kind==='asset'&&g.status==='active').map(g=><option key={g.id} value={g.id}>{g.name} ({g.memberCount} assets)</option>)}</select></Field>}{savedNames&&draft.level==='view'&&<p className="text-xs text-slate-600">{savedNames.length?'Saved database: '+savedNames.join(', '):'No database name is saved for this account.'} Choose Connect to set allowed databases.</p>}<div className="sg-field-pair"><Field label="Assign to"><select disabled={agentMode} value={draft.targetKind} onChange={e=>{if(e.target.value==='agent'){const params=new URLSearchParams({recipient:'agent'});if(accountScope&&draft.accountId)params.set('account',draft.accountId);else if(!accountScope&&draft.assetGroupId)params.set('assetGroup',draft.assetGroupId);navigateBrowser('/smart-groups/assignments/new?'+params);return}patch('targetKind',e.target.value);patch('targetId','');if(e.target.value==='lead'&&['lead','both'].includes(draft.rules.approval))rule('approval','admin');}}><option value="user_group">User Group</option><option value="user">One User</option>{(agentMode||!initial.version)&&<option value="agent">Agent</option>}<option value="team">Team members</option><option value="lead">Team Lead</option></select></Field><Field label="Target *"><select required disabled={agentMode&&!!initial.version} value={draft.targetId} onChange={e=>patch('targetId',e.target.value)}><option value="">Choose a target</option>{targetsList.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></Field></div>{!accountScope&&<label className="sg-check"><input type="checkbox" checked={draft.deny} onChange={e=>patch('deny',e.target.checked)}/><span>Explicit Deny<small>Blocks this asset scope, including other Smart Group and direct grants.</small></span></label>}</div></Panel><Panel title="2. Access and review"><div className="rw-form"><Field label="Access level" help={draft.level==='manage'?'Manage permits resource display-name changes. It never grants credential, destination or permission administration.':'View only is the default. Connect keeps credentials hidden.'}><select value={draft.level} disabled={draft.deny} onChange={e=>patch('level',e.target.value)}><option value="view">See only</option>{(!accountScope||supportsAccountConsole||chosenAccount?.protocol==="SSH"||chosenAccount?.awsRole)&&<option value="connect">{chosenAccount?.awsRole ? "Temporary AWS role access" : "Connect without seeing password"}</option>}{!agentMode&&!accountScope&&<option value="manage">Manage resource metadata</option>}</select></Field><div className="sg-field-pair"><Field label="Approval"><select value={draft.rules.approval} disabled={draft.deny} onChange={e=>rule('approval',e.target.value)}><option value="none">None</option>{draft.targetKind!=='lead'&&<option value="lead">Team Lead</option>}<option value="admin">Admin</option>{draft.targetKind!=='lead'&&<option value="both">Both</option>}</select></Field><Field label="Approved access (minutes)" help={agentMode?'Access starts after final approval.':'Maximum a user can request. The window starts after final approval.'} type="number" min={5} max={240} value={draft.rules.approvalMinutes} onChange={e=>rule('approvalMinutes',Number(e.target.value))}/></div>{agentMode&&!draft.deny&&['lead','both'].includes(draft.rules.approval)&&<Field label="Approving team lead"><select required value={draft.approver||''} onChange={e=>patch('approver',e.target.value)}><option value="">Choose a team lead</option>{data.catalog.leads.map(u=><option key={u.id} value={u.id}>{u.displayName}</option>)}</select></Field>}{agentMode&&showServerPolicy&&<div className="sg-field-pair"><Field label="SSH session minutes" type="number" min={1} max={240} value={draft.minutes} onChange={e=>patch('minutes',Number(e.target.value))}/><Field label="SSH commands per session" type="number" min={1} max={10000} value={draft.commands} onChange={e=>patch('commands',Number(e.target.value))}/></div>}</div></Panel><Panel title="3. Time and safety"><div className="rw-form"><div className="sg-field-pair">{[['startsAt','Start (local time)'],['endsAt','End (local time)']].map(([key,label])=><Field key={key} label={label} type="datetime-local" value={draft[key]?toLocal(draft[key]):''} onChange={e=>patch(key,e.target.value?new Date(e.target.value).toISOString():null)}/>)}</div><small>Leave both dates empty for permanent assignment. Approval grants still expire.</small><div className="sg-weekdays">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day,index)=><label key={day}><input type="checkbox" checked={draft.rules.weekdays.includes(index)} onChange={()=>rule('weekdays',draft.rules.weekdays.includes(index)?draft.rules.weekdays.filter(i=>i!==index):[...draft.rules.weekdays,index])}/>{day}</label>)}</div><div className="sg-field-pair"><Field label="Start hour (UTC)" type="number" min={0} max={23} value={draft.rules.startHourUtc} onChange={e=>rule('startHourUtc',Number(e.target.value))}/><Field label="End hour (UTC)" type="number" min={1} max={24} value={draft.rules.endHourUtc} onChange={e=>rule('endHourUtc',Number(e.target.value))}/></div><label className="sg-check"><input type="checkbox" checked readOnly disabled/>{agentMode?<span>Verified machine identity<small>Signed key or client certificate required on the enabled connection method.</small></span>:<span>MFA required<small>Every PAM user and lead sign-in requires MFA.</small></span>}</label><label className="sg-check"><input type="checkbox" checked={draft.rules.reasonRequired} onChange={e=>rule('reasonRequired',e.target.checked)}/><span>Require a reason before using an asset</span></label><label className="sg-check"><input type="checkbox" checked={draft.rules.officeOnly} onChange={e=>rule('officeOnly',e.target.checked)}/><span>Office network only</span></label>{draft.rules.officeOnly&&<Field label="Office CIDRs *" required placeholder="192.0.2.0/24, 2001:db8::/32" value={cidrs} onChange={e=>{setCidrs(e.target.value);rule('officeCidrs',split(e.target.value));}}/>}{agentMode&&draft.deny?<small>Deny rules apply across locations.</small>:<GeolocationPolicyField value={draft.rules.geolocation} locating={locating} onLocating={setLocating} validationError={locationError} onChange={value=>{setLocationError("");rule("geolocation",value);}}/>}<label className="sg-check"><input type="checkbox" checked readOnly disabled/><span>Screen recording required<small>Applies to every asset connection. Access is blocked until recording can be verified.</small></span></label></div></Panel>{draft.level!=='view'&&!draft.deny&&providers.length>0&&<Panel title="Database policies">
  <div className="rw-form sg-provider-policies">
   {providers.map(provider=>{
    const config=providerDrafts[provider];
    const names=accountScope?savedNames:(group?.databaseAccountIds?.[provider]||[]).flatMap(id=>data.catalog.databaseHints?.[id]||[]);
    return <div className="sg-provider-policy" key={provider}>
     <div className="sg-provider-heading"><strong>{providerLabels[provider]}</strong><label className="sg-check"><input type="checkbox" checked={config.enabled} onChange={event=>updateProvider(provider,{enabled:event.target.checked})}/> Allow connections</label></div>
     {config.enabled&&<div className="sg-provider-fields">
      {provider==='mongodb'&&<Field label="MongoDB database scope"><select value={config.allDatabases?'all':'selected'} onChange={event=>updateProvider(provider,{allDatabases:event.target.value==='all'})}><option value="selected">Selected databases</option><option value="all">All account-accessible databases</option></select></Field>}
      {config.allDatabases?<small>System databases are excluded. The saved account must have access.</small>:<AllowedDatabases required oracle={provider==="oracle"} value={config.databases} savedNames={[...new Set(names||[])]} onChange={databases=>updateProvider(provider,{databases})}/>}
      <Field label={provider==='mongodb'?'Allowed collections':'Allowed tables'} value={config.targets} placeholder="* or exact names" onChange={event=>updateProvider(provider,{targets:event.target.value})}/>
        <fieldset>
          <legend className="text-sm font-medium">Allowed commands</legend>
          <div className="sg-checkbox-grid">
            {providerOperations[provider].map(operation => <label key={operation}>
              <input type="checkbox" checked={config.allowed.includes(operation) && !config.denied.includes(operation)}
                onChange={event => updateProvider(provider, {
                  allowed: event.target.checked ? [...new Set([...config.allowed, operation])] : config.allowed.filter(item => item !== operation),
                  denied: event.target.checked ? config.denied.filter(item => item !== operation) : config.denied,
                })}/>{operation}
            </label>)}
          </div>
        </fieldset>
        {providerOperations[provider]===delegatedOperations&&
          <small>Writes and table changes require exact table names. UPDATE and DELETE require WHERE column = value.</small>}
        <CommandRuleRows label="Custom command rules" help={provider==='mongodb'
          ? 'Block a listed command for an exact collection name.'
          : 'Block a listed command for an exact table name.'}
          maxRows={50} maxLength={150} value={config.customCommands}
          placeholder={provider==='mongodb'?'delete payroll':'UPDATE payroll'}
          invalid={commandError?.provider===provider}
          onChange={customCommands=>updateProvider(provider,{customCommands})}/>
        {commandError?.provider===provider&&<p role="alert" className="rw-message rw-error">{commandError.message}</p>}
        <label className="sg-check"><input type="checkbox" checked={config.requireConfirmation} onChange={event => updateProvider(provider, { requireConfirmation: event.target.checked })}/> Confirm writes before execution</label>
      <details className="sg-provider-summary">
       <summary>Session limits</summary>
       <div className="sg-field-pair mt-3">
        {[
         ['maxCommands','Commands per session',10000],['maxDailyCommands','Commands per day',100000],
         ['sessionMinutes','Session minutes',240],['idleMinutes','Idle timeout (minutes)',Math.min(30,config.limits.sessionMinutes)],
        ].map(([key,label,max])=><Field key={key} label={label} type="number" required min={1} max={max} value={config.limits[key]}
          onChange={event=>updateProvider(provider,{limits:{...config.limits,[key]:Number(event.target.value)}})}/>)}
       </div>
      </details>
     </div>}
    </div>;
   })}
  </div>
 </Panel>}
 {showServerPolicy&&<Panel title="Server command policy">
  <div className="rw-form">
   <fieldset>
    <legend className="text-sm font-medium">Common SSH commands</legend>
    <div className="sg-checkbox-grid">{serverOptions.map(({id,label})=><label key={id}>
     <input type="checkbox" checked={serverCommands.includes(id)} onChange={event=>{
      setPreview(null);
      setServerCommands(previous=>event.target.checked?[...previous,id]:previous.filter(command=>command!==id));
     }}/>{label}
    </label>)}</div>
   </fieldset>
   <CommandRuleRows label="Custom commands" help="Use allow for reads or approval for a service restart."
    maxRows={8} maxLength={160} required={!serverCommands.length} value={serverCommandText}
    placeholder="allow ls /var/log" onChange={value=>{setPreview(null);setServerCommandText(value);}}/>
   <details className="sg-provider-summary">
    <summary>Supported custom commands</summary>
    <div className="mt-2 grid gap-2 text-xs">
     <p><strong>Linux/Unix:</strong> <code>allow ls /var/log</code>, <code>allow cat /var/log/syslog</code>, <code>allow systemctl status nginx.service</code></p>
     <p><strong>Windows OpenSSH:</strong> <code>allow Get-ChildItem C:\Logs</code>, <code>allow Get-Service Spooler</code></p>
     <p><strong>Require approval:</strong> <code>approval systemctl restart nginx.service</code> or <code>approval Restart-Service Spooler</code>. Approvers authorize the session before these commands become available.</p>
     <p><strong>Denied:</strong> Commands outside the menu, including file deletion, package installation, account changes, and arbitrary scripts.</p>
    </div>
   </details>
  </div>
 </Panel>}
 {agentMode&&<Panel title="Agent gateway"><p className="sg-help">MySQL, PostgreSQL and Linux SSH. Results are masked. Only one session can be active per agent.</p></Panel>}{!agentMode&&hasOtherAssets&&<Panel title="Command controls for other assets">
  <div className="rw-form"><p>For RDP desktops, cloud accounts, web apps, and APIs, restrict actions with permissions on the target system.</p></div>
 </Panel>}</div>
 <aside className="sg-assignment-preview">
  <Panel title="Assignment summary">
   <dl className="sg-assignment-summary">
    <div><dt>Resource</dt><dd>{(accountScope?chosenAccount?.title:group?.name)||'Choose a resource'}</dd></div>
    <div><dt>Recipient</dt><dd>{targetsList.find(target=>target.id===draft.targetId)?.label||'Choose a recipient'}</dd></div>
    <div><dt>Access</dt><dd>{draft.deny?'Explicit deny':({view:'View only',connect:'Connect',manage:'Manage metadata'})[draft.level]}</dd></div>
    <div><dt>Approval</dt><dd>{draft.deny?'None':({none:'None',admin:'Admin',lead:'Team Lead',both:'Admin and Team Lead'})[draft.rules.approval]}</dd></div>
    <div><dt>Expires</dt><dd>{draft.endsAt?new Date(draft.endsAt).toLocaleString():'Permanent'}</dd></div>
   </dl>
  </Panel>
 </aside></fieldset>{error&&<p role="alert" className="rw-message rw-error">{error}</p>}{preview?<Preview value={preview} onEdit={()=>setPreview(null)} busy={busy} onSave={async()=>{if(!await onSave(body(),preview.previewToken))setPreview(null);}}/>:<div className="sg-form-actions"><button type="button" className="rw-action" disabled={busy} onClick={onCancel}>Cancel</button><button className="rw-action rw-primary" disabled={busy||locating}><Eye size={14}/>{busy?'Calculating...':'Preview access'}</button></div>}</form>;
}
function toLocal(value){const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
