// Four-role reference-theme browser QA. Uses isolated temporary fixtures and never prints access tokens.
const {spawnSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const backend=path.resolve(__dirname,'../../pam_backend');
const output=path.resolve(__dirname,'../../artifacts/smart-groups');
const fixture={organization:randomUUID(),tenantAdmin:randomUUID(),superAdmin:randomUUID(),adminSessions:Array.from({length:3},()=>randomUUID()),user:randomUUID(),lead:randomUUID(),team:randomUUID(),login:randomUUID(),oldLogin:randomUUID(),assets:Array.from({length:6},()=>randomUUID()),accounts:Array.from({length:6},()=>randomUUID()),assignments:Array.from({length:6},()=>randomUUID()),currentSession:randomUUID(),oldSession:randomUUID()};
function docker(source){const r=spawnSync('docker',['compose','exec','-T','api','node','-'],{cwd:backend,input:source,encoding:'utf8',timeout:30000});if(r.status!==0)throw Error('Fixture command failed: '+r.stderr+' '+r.stdout.replace(/FIXTURE:.*/g,'[redacted]'));return r.stdout;}
const prefix="const db=require('./src/config/prisma');const f="+JSON.stringify(fixture)+";";
async function setup(){
 const source=prefix+`const {randomUUID,createHash}=require('node:crypto');const argon=require('argon2');const jwt=require('jsonwebtoken');const env=require('./src/config/env');const auth=require('./src/utils/admin-auth.utils');
 (async()=>{
 const admin={id:f.tenantAdmin,organizationId:f.organization};
 const passwordHash=await argon.hash(randomUUID());
 await db.$transaction(async tx=>{
 await tx.organization.create({data:{id:f.organization,name:'UI verification organization',industry:'Technology',employeeRange:'1-50',country:'India'}});
 for(const [id,role,org,name] of [[f.tenantAdmin,'admin',f.organization,'Taylor Brooks'],[f.superAdmin,'super_admin',null,'Jordan Reed']])await tx.adminUser.create({data:{id,organizationId:org,role,displayName:name,email:id+'@example.invalid',passwordHash,mfaEnabled:true,totpEnabled:true,totpSecret:auth.encryptSecret('JBSWY3DPEHPK3PXP')}});

 await tx.adminUser.create({data:{id:f.lead,organizationId:admin.organizationId,email:f.lead+'@example.invalid',passwordHash,displayName:'Sam Wilson',role:'Lead',mfaEnabled:true,totpEnabled:true,totpSecret:auth.encryptSecret('JBSWY3DPEHPK3PXP')}});
 for(const [i,adminId] of [f.tenantAdmin,f.lead,f.superAdmin].entries())await tx.adminSession.create({data:{id:f.adminSessions[i],adminId,mfaMethod:'google_authenticator',expiresAt:new Date(Date.now()+1200000)}});
 await tx.pamUser.create({data:{id:f.user,organizationId:admin.organizationId,adminId:admin.id,username:'ui-'+f.user,email:f.user+'@example.invalid',passwordHash,displayName:'Alex Morgan',department:'Engineering',authWay:'local',importMethod:'manual',status:'active',mustChangePassword:false,mfaStatus:'enrolled',totpCiphertext:auth.encryptSecret('JBSWY3DPEHPK3PXP')}});
 for(const id of [f.login,f.oldLogin])await tx.pamLoginSession.create({data:{id,userId:f.user,organizationId:admin.organizationId,status:'active',mfaVerified:true,passwordStamp:createHash('sha256').update(passwordHash).digest('hex'),expiresAt:new Date(Date.now()+1200000)}});
 await tx.pamTeam.create({data:{id:f.team,organizationId:admin.organizationId,leadAdminId:f.lead,name:'Platform engineering'}});
 await tx.pamTeamMember.create({data:{organizationId:admin.organizationId,teamId:f.team,userId:f.user}});
 const names=['Payroll database','Customer analytics','Support workspace','Inventory reporting','Operations database','Audit archive'];
 for(let i=0;i<f.assets.length;i++){
 await tx.connectionAsset.create({data:{id:f.assets[i],organizationId:admin.organizationId,createdBy:admin.id,name:names[i],protocol:'SQL',host:f.assets[i]+'.example.invalid',port:3306}});
 await tx.privilegedAccount.create({data:{id:f.accounts[i],organizationId:admin.organizationId,createdByAdminId:admin.id,title:'UI verification account',category:'database',platform:'mysql',host:f.assets[i]+'.example.invalid',username:'qa_read_only',port:3306,databaseName:i===0?'reporting':null,passwordCiphertext:auth.encryptSecret(randomUUID())}});
 const policy=require('./src/validators/access-policy.validator').policy.parse({databases:['reporting'],targets:['users'],allowedOperations:['SELECT'],expiresAt:new Date(Date.now()+(i===4?2:30)*86400000).toISOString()});
 await tx.connectionAssignment.create({data:{id:f.assignments[i],organizationId:admin.organizationId,createdBy:admin.id,assetId:f.assets[i],kind:'user',subjectId:f.user,accessPolicy:policy}});
 await tx.connectionAssignment.create({data:{organizationId:admin.organizationId,createdBy:admin.id,assetId:f.assets[i],kind:'account',subjectId:f.accounts[i],accountType:'database'}});
 await tx.pamTeamAsset.create({data:{organizationId:admin.organizationId,teamId:f.team,assetId:f.assets[i]}});
 }
 for(const [id,login] of [[f.currentSession,f.login],[f.oldSession,f.oldLogin]])await tx.pamAccessSession.create({data:{id,organizationId:admin.organizationId,userId:f.user,loginSessionId:login,assignmentId:f.assignments[0],assetId:f.assets[0],accountId:f.accounts[0],provider:'mysql',mode:'web',databaseName:'reporting',policyVersion:0,commandCount:12,expiresAt:new Date(Date.now()+600000),deadline:new Date(Date.now()+1200000)}});
 await tx.pamAccessRequest.create({data:{organizationId:admin.organizationId,teamId:f.team,userId:f.user,assetId:f.assets[2],reason:'Review reporting for the weekly support process.',durationHours:8}});
 },{timeout:20000});
 const token=jwt.sign({sub:f.user,sid:f.login,scope:'pam-user'},env.jwt.secret,{issuer:'pam-api',audience:'pam-user',expiresIn:'20m'});
 const roles=[['admin',f.tenantAdmin,'Taylor Brooks'],['Lead',f.lead,'Sam Wilson'],['super_admin',f.superAdmin,'Jordan Reed']].map(([role,id,displayName],i)=>({token:auth.issueAdminToken(id,f.adminSessions[i]),admin:{id,role,displayName,email:id+'@example.invalid',organizationId:role==='super_admin'?null:f.organization}}));
 console.log('FIXTURE:'+JSON.stringify({token,roles}));
 })().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>db.$disconnect());`;
 const raw=docker(source);return JSON.parse(raw.split('FIXTURE:')[1].trim());
}
function cleanup(){docker(prefix+`(async()=>{
 for(const model of ['smartDecision','smartAccessRequest','smartGrant','smartReview','smartEvent','smartAssignment','smartGroup'])await db[model].deleteMany({where:{organizationId:f.organization}});
 await db.pamAccessRequest.deleteMany({where:{userId:f.user}});
 await db.pamAccessSession.deleteMany({where:{userId:f.user}});
 await db.pamTeam.deleteMany({where:{id:f.team}});
 await db.connectionAssignment.deleteMany({where:{assetId:{in:f.assets}}});
 await db.connectionAsset.deleteMany({where:{id:{in:f.assets}}});
 await db.privilegedAccount.deleteMany({where:{id:{in:f.accounts}}});
 await db.pamUser.deleteMany({where:{id:f.user}});
 await db.adminSession.deleteMany({where:{id:{in:f.adminSessions}}});
 await db.adminUser.deleteMany({where:{id:{in:[f.lead,f.tenantAdmin,f.superAdmin]}}});
 await db.organization.deleteMany({where:{id:f.organization}});
 })().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>db.$disconnect());`);}
let socket,id=0;const pending=new Map(),exceptions=[];
function send(method,params={}){return new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params}));});}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);return r.result?.value;}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(expression){for(let i=0;i<100;i++){try{if(await evaluate(expression))return;}catch{}await pause(100);}await screenshot('failure');console.log(await evaluate('document.body.innerText.slice(-3500)'));console.log(exceptions);throw Error('UI did not reach expected state: '+expression);}
async function navigate(route){await send('Page.navigate',{url:'http://localhost:5173'+route});await wait('document.readyState === "complete" && !!document.querySelector(".user-panel")');}
async function screenshot(name){const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(r.data,'base64'));}
async function button(text){await wait('[...document.querySelectorAll("button")].some(b=>b.textContent.trim()==='+JSON.stringify(text)+'&&!b.disabled)');await evaluate('(()=>{const b=[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==='+JSON.stringify(text)+');if(!b)throw Error("Button missing: '+text+'");b.click();})()');}
async function field(label,value,tag='input'){await evaluate('(()=>{const l=[...document.querySelectorAll("label")].find(l=>l.textContent.startsWith('+JSON.stringify(label)+')&&l.querySelector('+JSON.stringify(tag)+'));if(!l)throw Error("Field missing");const x=l.querySelector('+JSON.stringify(tag)+');const p=x.tagName==="SELECT"?HTMLSelectElement.prototype:x.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,"value").set.call(x,'+JSON.stringify(value)+');x.dispatchEvent(new Event(x.tagName==="SELECT"?"change":"input",{bubbles:true}));})()');}
async function page(route){await send('Page.navigate',{url:'http://localhost:5173'+route});await wait('document.readyState==="complete"&&!!document.querySelector(".smart-groups h1")');}
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 try{
 let target;for(let n=0;n<50;n++){try{target=(await fetch('http://127.0.0.1:9347/json/list').then(r=>r.json())).find(p=>p.type==='page');if(target)break;}catch{}await pause(100);}assert(target,'Browser is required');socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j;});socket.onmessage=event=>{const msg=JSON.parse(event.data);if(msg.id){const p=pending.get(msg.id);if(p){pending.delete(msg.id);msg.error?p.reject(Error(msg.error.message)):p.resolve(msg.result);}}else if(msg.method==='Runtime.exceptionThrown')exceptions.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);};await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 const {token,roles}=await setup();const admin=roles.find(r=>r.admin.role==='admin'),lead=roles.find(r=>r.admin.role==='Lead');
 docker(prefix+'(async()=>{await db.connectionAssignment.deleteMany({where:{organizationId:f.organization,kind:"user"}});await db.pamAccessSession.updateMany({where:{organizationId:f.organization},data:{status:"ended"}});})().finally(()=>db.$disconnect());');
 await send('Page.navigate',{url:'http://localhost:5173/user/login'});await wait('document.readyState==="complete"');await evaluate('sessionStorage.clear();sessionStorage.setItem("pam_admin_session",'+JSON.stringify(JSON.stringify(admin))+');location.href="/smart-groups/assets"');await wait('!!document.querySelector(".smart-groups h1")&&document.body.innerText.includes("No groups created yet")');
 assert.deepEqual(await evaluate('[...document.querySelectorAll(".pam-topbar nav button")].slice(2,4).map(b=>b.textContent)'),['Users','Smart Group']);assert.equal(await evaluate('document.querySelectorAll(".sg-navigation a").length'),3);
 await button('Create group');await wait('!!document.querySelector("fieldset")');await field('Name','Production reporting');await evaluate('document.querySelector(".sg-picker-list input").click()');await button('Preview group');await wait('!!document.querySelector(".sg-preview")');assert(await evaluate('document.querySelector("fieldset").disabled'));await screenshot('asset-group-preview');await button('Confirm and save');await wait('!!document.querySelector(".sg-detail-summary")');const assetGroup=await evaluate('location.pathname.split("/").at(-1)');await screenshot('asset-group-details');
 await page('/smart-groups/users/new');await wait('document.querySelectorAll(".sg-picker-list input").length>0');await field('Name','Reporting team');await field('Group owner',fixture.lead,'select');await evaluate('document.querySelector(".sg-picker-list input").click()');await button('Preview group');await wait('!!document.querySelector(".sg-preview")');await button('Confirm and save');await wait('!!document.querySelector(".sg-detail-summary")');const userGroup=await evaluate('location.pathname.split("/").at(-1)');
 await button('Give access');await wait('document.querySelector("h1").textContent.includes("Create assignment")');await field('Asset Group',assetGroup,'select');await field('Target',userGroup,'select');await button('Preview access');await wait('!!document.querySelector(".sg-preview")');await screenshot('assignment-preview');await button('Confirm and save');await wait('location.pathname==="/smart-groups/assignments"&&document.body.innerText.includes("Reporting team")');await screenshot('assignments');
 await evaluate('history.back()');await wait('location.pathname.endsWith("/new")');await evaluate('history.forward()');await wait('location.pathname==="/smart-groups/assignments"');await send('Page.reload');await wait('document.body.innerText.includes("Reporting team")&&!!document.querySelector(".sg-filters")');
 if (!process.argv.includes('--assignments-only')) {
 await button('Who can reach what');await wait('!!document.querySelector(".sg-trace")');await evaluate('(()=>{const x=document.querySelector(".sg-trace select");x.value=x.options[1].value;x.dispatchEvent(new Event("change",{bubbles:true}));})()');await button('Show access paths');await wait('document.querySelector(".sg-trace").innerText.includes("Alex Morgan")');await screenshot('access-trace');await button('Close');
 await evaluate('sessionStorage.clear();sessionStorage.setItem("pam.user.token",'+JSON.stringify(token)+');location.href="/user/assets"');await wait('document.querySelectorAll(".up-asset-card").length===1');assert(await evaluate('document.body.innerText.includes("View only")'));await screenshot('user-view-only');
 // Give the existing assignment time-limited, two-stage approval via the same service contract.
 docker(prefix+'(async()=>{const a=await db.smartAssignment.findFirst({where:{organizationId:f.organization}});const p=require("./src/validators/access-policy.validator").policy.parse({databases:["reporting"],targets:["users"],allowedOperations:["SELECT"]});await db.smartAssignment.update({where:{id:a.id},data:{level:"connect",rules:{...a.rules,approval:"both",approvalMinutes:35},databasePolicy:p,version:{increment:1}}});})().finally(()=>db.$disconnect());');
 await send('Page.reload');
 await wait('document.body.innerText.includes("Approval required")');
 assert.equal(await evaluate(`document.querySelectorAll('a[href="/user/requests/new"]').length`),0);
 assert(!await evaluate('Array.from(document.querySelectorAll("button")).some(button=>button.textContent.includes("Request approval"))'));
 await send('Page.navigate',{url:'http://localhost:5173/user/requests'});
 await wait(`document.querySelectorAll('a[href="/user/requests/new"]').length===1`);
 await evaluate(`document.querySelector('a[href="/user/requests/new"]').click()`);
 await wait(`!!document.querySelector('option[value^="team:"]')`);
 await field('Resource','team:'+fixture.team+':'+fixture.assets[0],'select');
 await field('Business reason','Verify team resource access request','textarea');
 await button('Submit request');
 await wait('location.pathname==="/user/requests"&&document.body.innerText.includes("Payroll database")');
 await evaluate(`document.querySelector('a[href="/user/requests/new"]').click()`);
 await wait(`!!document.querySelector('option[value^="approval:"]')`);
 const approvalTarget=await evaluate(`document.querySelector('option[value^="approval:"]').value`);
 await field('Resource',approvalTarget,'select');
 await wait('document.body.innerText.includes("Admin limit 35 minutes")');
 await screenshot('request-access-form');
 assert.equal(await evaluate('getComputedStyle(document.querySelector(".sg-duration-limit")).color'),'rgb(156, 41, 39)');
 assert(await evaluate('getComputedStyle(document.querySelector(".sg-request-duration")).backgroundImage.includes("linear-gradient")'));
 assert.equal(await evaluate('getComputedStyle(document.querySelector(".sg-request-duration input")).fontSize'),'16px');
 await field('Requested minutes','40');
 assert(await evaluate('document.querySelector(".sg-request-duration input").validity.rangeOverflow'));
 await field('Requested minutes','4');
 assert(await evaluate('document.querySelector(".sg-request-duration input").validity.rangeUnderflow'));
 await field('Requested minutes','35');
 assert(await evaluate('document.querySelector(".sg-request-duration input").checkValidity()'));
 await field('Requested minutes','25');
 await field('Business reason','Review production reporting access','textarea');
 await button('Submit request');
 await wait('location.pathname==="/user/requests"&&document.body.innerText.includes("smart_access")');
 docker(prefix+'(async()=>{const request=await db.smartAccessRequest.findFirst({where:{organizationId:f.organization,userId:f.user}});if(request?.payload.durationMinutes!==25)throw Error("Expected 25 requested minutes");})().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.$disconnect());');
 await screenshot('user-approval-pending');
 await send('Page.navigate',{url:'http://localhost:5173/user/requests'});await wait('document.body.innerText.includes("smart_access")');await evaluate('[...document.querySelectorAll("a")].find(a=>a.textContent.includes("View request")&&a.closest("tr").textContent.includes("smart_access")).click()');await wait('document.body.innerText.includes("Team Lead review")&&document.body.innerText.includes("Administrator review")');await screenshot('user-approval-trail');
 await evaluate('sessionStorage.clear();sessionStorage.setItem("pam_admin_session",'+JSON.stringify(JSON.stringify(lead))+');location.href="/dashboard"');await wait('document.body.innerText.includes("Connections by day")');await button('Team Assets');await wait('!!document.querySelector(".sg-embedded-nav")');await button('Assignments');await wait('document.body.innerText.includes("Review production reporting access")');await button('Approve');await wait('!!document.querySelector("[role=dialog]")');await field('Review note','Team access confirmed','textarea');await button('Confirm');await wait('!document.querySelector("[role=dialog]")');await screenshot('lead-groups');
 await evaluate('sessionStorage.clear();sessionStorage.setItem("pam_admin_session",'+JSON.stringify(JSON.stringify(admin))+');location.href="/smart-groups/assignments"');await wait('document.body.innerText.includes("Review production reporting access")');await button('Approve');await wait('!!document.querySelector("[role=dialog]")');await field('Review note','Administrator access confirmed','textarea');await button('Confirm');await wait('!document.querySelector("[role=dialog]")&&document.body.innerText.includes("approved")');
 await evaluate('sessionStorage.clear();sessionStorage.setItem("pam.user.token",'+JSON.stringify(token)+');location.href="/user/assets"');await wait('document.querySelectorAll(".up-asset-card").length===1&&[...document.querySelectorAll("button")].some(b=>b.textContent.includes("Connect")&&!b.disabled)');await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Connect").click()');await wait('!!document.querySelector(".up-connect-choices")');await evaluate('[...document.querySelectorAll(".up-connect-choices button")].find(b=>b.textContent.startsWith("Web")).click()');await wait('!!document.querySelector(".up-console")');assert(await evaluate('[...document.querySelectorAll("label")].some(l=>l.textContent.startsWith("Business reason")&&l.querySelector("textarea"))'));await screenshot('user-reason-required');
 await field('Business reason','Validate approved database options','textarea');
 await wait('document.body.innerText.includes("Choose a database before connecting.")');
 await field('Database','reporting','select');
 await wait('Array.from(document.querySelectorAll(".up-console button")).some(button=>button.textContent.trim()==="Connect"&&!button.disabled)');
 await field('Interface','terminal','select');
 await field('Database','','select');
 await wait('document.body.innerText.includes("All assigned (no default database)")&&document.body.innerText.includes("Open Terminal without a default database")');
 // Keep the approval flow live and simulate only the external terminal session transport.
 await evaluate(`(() => {
  const originalFetch = window.fetch.bind(window);
  const sessionId = '${randomUUID()}';
  let terminalSession;
  const response = (body, status = 200) => Promise.resolve(new Response(JSON.stringify(body), {status, headers:{'Content-Type':'application/json'}}));
  window.fetch = (input, options = {}) => {
   const path = new URL(input, location.href).pathname;
   if (path === '/api/v1/user/sessions' && options.method === 'POST') {
    const data = JSON.parse(options.body);
    const expiry = new Date(Date.now() + 600000).toISOString();
    terminalSession = {id:sessionId,assignmentId:data.assignmentId,accountId:data.accountId,databaseName:'',provider:'mysql',mode:'terminal',status:'active',resumable:true,expiresAt:expiry,deadline:expiry,commandCount:0};
    return response({session:terminalSession});
   }
   if (path === '/api/v1/user/sessions' && terminalSession) return response({sessions:[terminalSession]});
   if (path === '/api/v1/user/sessions/' + sessionId + '/end' && options.method === 'POST') {
    terminalSession = {...terminalSession,status:'ended',resumable:false};
    return response({message:'Session closed.'});
   }
   if (path === '/api/v1/user/sessions/' + sessionId + '/query') {
    const {command} = JSON.parse(options.body);
    return command === 'SHOW DATABASES;'
     ? response({columns:['Database'],rows:Array.from({length:30},(_,i)=>['reporting_'+i]),durationMs:5,commandsRemaining:48})
     : response({message:'Test SQL error'},422);
   }
   return originalFetch(input, options);
  };
 })()`);
 await button('Connect');
 await wait('!!document.querySelector(".user-terminal__log")');
 await wait('document.querySelector(".up-session-countdown")?.dataset.ending==="false"');
 assert.equal(await evaluate('getComputedStyle(document.querySelector(".up-session-countdown strong")).color'),'rgb(18, 87, 68)');
 await evaluate('window.testClock=Date.now; Date.now=()=>window.testClock()+6*60000');
 await wait('document.querySelector(".up-session-countdown")?.dataset.ending==="true"');
 assert.equal(await evaluate('getComputedStyle(document.querySelector(".up-session-countdown strong")).color'),'rgb(156, 41, 39)');
 await evaluate('Date.now=window.testClock; delete window.testClock');
 await button('Run command');
 await wait('document.querySelector(".user-terminal__result")?.innerText.includes("reporting_29")');
 assert(await evaluate('(()=>{const log=document.querySelector(".user-terminal__log");return log.scrollTop>0&&Math.abs(log.scrollHeight-log.clientHeight-log.scrollTop)<2;})()'));
 assert.equal(await evaluate('getComputedStyle(document.querySelector(".user-terminal__log")).backgroundColor'),'rgb(8, 11, 14)');
 assert.equal(await evaluate('getComputedStyle(document.querySelector(".user-terminal__command")).color'),'rgb(250, 204, 21)');
 assert.equal(await evaluate('getComputedStyle(document.querySelector(".user-terminal__result td")).color'),'rgb(134, 239, 172)');
 await evaluate('(()=>{const input=document.querySelector(".user-terminal__input");Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(input,"bad command");input.dispatchEvent(new Event("input",{bubbles:true}));})()');
 await button('Run command');
 await wait('document.querySelector(".user-terminal__error")?.innerText.includes("Test SQL error")');
 assert.equal(await evaluate('getComputedStyle(document.querySelector(".user-terminal__error")).color'),'rgb(252, 165, 165)');
 await button('Disconnect');
 await wait('!new URLSearchParams(location.search).has("session")&&!document.querySelector(".user-terminal__log")&&!!document.querySelector(".up-console")');
 }
 await evaluate('sessionStorage.clear();sessionStorage.setItem("pam_admin_session",'+JSON.stringify(JSON.stringify(admin))+');location.href="/smart-groups/assignments"');
 await button('Edit');
 await wait('location.pathname.endsWith("/edit") && !!document.querySelector(".sg-form-grid")');
 await send('Page.reload');
 await wait('location.pathname.endsWith("/edit") && !!document.querySelector(".sg-form-grid")');
 await wait('Array.from(document.querySelectorAll("select")).some(select=>select.value==='+JSON.stringify(assetGroup)+')');
 await button('Preview access');
 await button('Confirm and save');
 await wait('location.pathname==="/smart-groups/assignments"&&document.body.innerText.includes("Assignment saved.")');
 await button('Pause');
 await button('Pause assignment');
 await wait('!document.querySelector("[role=dialog]")&&document.body.innerText.includes("Assignment paused.")');
 await button('Resume');
 await button('Resume assignment');
 await wait('!document.querySelector("[role=dialog]")&&document.body.innerText.includes("Assignment resumed.")');
 await button('Revoke');
 await wait('!!document.querySelector("[role=dialog]")');
 await evaluate('[...document.querySelectorAll("[role=dialog] input")].at(-1).click()');
 await button('Revoke assignment');
 await wait('!document.querySelector("[role=dialog]")&&document.body.innerText.includes("Assignment revoked.")&&document.querySelector("td .rw-badge")?.textContent==="revoked"');
 docker(prefix+`(async()=>{
  await db.smartGroup.update({where:{id:${JSON.stringify(userGroup)}},data:{allowLeadManage:true,version:{increment:1}}});
  await db.smartAssignment.create({data:{organizationId:f.organization,assetGroupId:${JSON.stringify(assetGroup)},targetKind:'user_group',targetGroupId:${JSON.stringify(userGroup)},createdBy:f.tenantAdmin,rules:require('./src/validators/smart-group.validator').rules.parse({})}});
 })().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.$disconnect());`);
 await evaluate('sessionStorage.clear();sessionStorage.setItem("pam_admin_session",'+JSON.stringify(JSON.stringify(lead))+');location.href="/dashboard"');
 await button('Team Assets');
 await button('Assignments');
 await button('Edit expiry');
 const expires = new Date(Date.now() + 60 * 60 * 1000);
 const localExpiry = new Date(expires.getTime() - expires.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
 await field('New expiry',localExpiry);
 await button('Save expiry');
 await wait('!document.querySelector("[role=dialog]")&&document.body.innerText.includes("Assignment expiry updated.")');
 await button('Pause');
 await button('Pause assignment');
 await wait('!document.querySelector("[role=dialog]")&&document.body.innerText.includes("Assignment paused.")');
 await button('Revoke');
 await wait('!!document.querySelector("[role=dialog]")');
 await evaluate('[...document.querySelectorAll("[role=dialog] input")].at(-1).click()');
 await button('Revoke assignment');
 await wait('!document.querySelector("[role=dialog]")&&document.body.innerText.includes("Assignment revoked.")&&Array.from(document.querySelectorAll("td .rw-badge")).filter(badge=>badge.textContent==="revoked").length===2');
 await evaluate('sessionStorage.clear();sessionStorage.setItem("pam_admin_session",'+JSON.stringify(JSON.stringify(admin))+');location.href="/smart-groups/assignments/new?scope=account"');
 await wait('!!document.querySelector(".sg-form-grid")');
 await field('Vault account','database:'+fixture.accounts[1],'select');
 await field('Access level','connect','select');
 await wait('document.body.innerText.includes("has no saved, assignable database name")');
 await field('Vault account','database:'+fixture.accounts[0],'select');
 await field('Access level','connect','select');
 await button('All listed');
 await wait('[...document.querySelectorAll("input")].some(input=>input.value==="reporting")');
 await field('Assign to','team','select');
 await field('Target',fixture.team,'select');
 await button('Preview access');
 await wait('!!document.querySelector(".sg-preview")');
 await button('Confirm and save');
 await wait('location.pathname==="/smart-groups/assignments"&&document.body.innerText.includes("Platform engineering")&&document.body.innerText.includes("database account")');
 await button('Edit');
 await wait('!!document.querySelector(".sg-form-grid")');
 assert(await evaluate('[...document.querySelectorAll("select")].some(select=>select.value==='+JSON.stringify('database:'+fixture.accounts[0])+')'));
 await field('End (local time)',localExpiry);
 await button('Preview access');
 await button('Confirm and save');
 await wait('location.pathname==="/smart-groups/assignments"&&document.body.innerText.includes("Assignment saved.")');
 await button('Pause');
 await button('Pause assignment');
 await wait('!document.querySelector("[role=dialog]")&&document.body.innerText.includes("Assignment paused.")');
 await button('Resume');
 await button('Resume assignment');
 await wait('!document.querySelector("[role=dialog]")&&document.body.innerText.includes("Assignment resumed.")');
 await button('Revoke');
 await wait('!!document.querySelector("[role=dialog]")');
 await evaluate('[...document.querySelectorAll("[role=dialog] input")].at(-1).click()');
 await button('Revoke assignment');
 await wait('!document.querySelector("[role=dialog]")&&document.body.innerText.includes("Assignment revoked.")');
 await send('Page.navigate',{url:'http://localhost:5173/dashboard'});
 await wait('document.querySelector("[aria-label=\\"Refresh command activity\\"]")?.disabled===false');
 await evaluate(`(() => {
  const originalFetch=window.fetch.bind(window);
  window.fetch=(input,options)=>{
   if(new URL(input,location.href).pathname==='/api/v1/admin/connections/commands'){
    const rows=Array.from({length:12},(_,i)=>({id:String(i),actor:'Operator '+i,asset:'Database '+i,command:'SELECT',provider:'MySQL',status:'Succeeded',occurredAt:new Date().toISOString()}));
    return Promise.resolve(new Response(JSON.stringify({rows}),{headers:{'Content-Type':'application/json'}}));
   }
   return originalFetch(input,options);
  };
  document.querySelector('[aria-label="Refresh command activity"]').click();
 })()`);
 await wait('document.querySelector("[aria-label=\\"Command activity\\"] tbody")?.rows.length===5');
 await evaluate(`(() => {
  const size=document.querySelector('[aria-label="Database commands rows per page"]');
  size.value='10';
  size.dispatchEvent(new Event('change',{bubbles:true}));
 })()`);
 await wait('document.querySelector("[aria-label=\\"Command activity\\"] tbody")?.rows.length===10');
 await evaluate('document.querySelector("[aria-label=\\"Next Database commands page\\"]").click()');
 await wait('document.querySelector("[aria-label=\\"Command activity\\"] tbody")?.rows.length===2');
 await page('/smart-groups/assignments');
 await wait('document.querySelector(".sg-assignment-list table tbody")?.rows.length===3');
 await wait('document.querySelector("[aria-label=\\"Refresh Smart Groups\\"]")?.disabled===false');
 await evaluate(`(() => {
  const originalFetch=window.fetch.bind(window);
  window.fetch=async(input,options)=>{
   const result=await originalFetch(input,options);
   if(new URL(input,location.href).pathname!=='/api/v1/admin/smart-groups'||!result.ok)return result;
   const body=await result.json();
   const assignment=body.assignments.find(row=>row.accountId);
   body.assignments=Array.from({length:12},(_,index)=>({...assignment,id:crypto.randomUUID(),accountName:'Pagination account '+index}));
   return new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json'}});
  };
  document.querySelector('[aria-label="Refresh Smart Groups"]').click();
 })()`);
 await wait('document.querySelector(".sg-assignment-list table tbody")?.rows.length===5');
 await evaluate(`(() => {
  const size=document.querySelector('[aria-label="Access assignments rows per page"]');
  size.value='10';
  size.dispatchEvent(new Event('change',{bubbles:true}));
 })()`);
 await wait('document.querySelector(".sg-assignment-list table tbody")?.rows.length===10');
 await evaluate('document.querySelector("[aria-label=\\"Next Access assignments page\\"]").click()');
 await wait('document.querySelector(".sg-assignment-list table tbody")?.rows.length===2');
 await evaluate(`(() => {
  const scope=document.querySelector('[aria-label="Assignment scope filter"]');
  scope.value='group';
  scope.dispatchEvent(new Event('change',{bubbles:true}));
 })()`);
 await wait('document.body.innerText.includes("No assignments match these filters")');
 await button('Clear filters');
 await wait('document.querySelector(".sg-assignment-list table tbody")?.rows.length===10');
 assert.deepEqual(exceptions,[]);console.log('PASS Smart Group browser QA, terminal UI, and dashboard pagination.');console.log('Screenshots: artifacts/smart-groups');
 }finally{try{if(socket?.readyState===1){await evaluate('sessionStorage.clear()');await send('Browser.close');}}catch{}socket?.close();cleanup();console.log('Temporary Smart Group browser fixtures removed.');}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
