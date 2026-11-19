// Four-role reference-theme browser QA. Uses isolated temporary fixtures and never prints access tokens.
const {spawnSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const backend=path.resolve(__dirname,'../../pam_backend');
const output=path.resolve(__dirname,'../../artifacts/company-theme');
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
 await tx.privilegedAccount.create({data:{id:f.accounts[i],organizationId:admin.organizationId,createdByAdminId:admin.id,title:'UI verification account',category:'database',platform:'mysql',host:f.assets[i]+'.example.invalid',username:'qa_read_only',port:3306,passwordCiphertext:auth.encryptSecret(randomUUID())}});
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
function send(method,params={}){return new Promise((resolve,reject)=>{const key=++id;const timeout=setTimeout(()=>{pending.delete(key);reject(Error('Browser command timed out: '+method));},15000);pending.set(key,{resolve:r=>{clearTimeout(timeout);resolve(r);},reject:e=>{clearTimeout(timeout);reject(e);}});socket.send(JSON.stringify({id:key,method,params}));});}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);return r.result?.value;}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(expression){for(let i=0;i<100;i++){try{if(await evaluate(expression))return;}catch{}await pause(100);}throw Error('UI did not reach expected state: '+expression);}
async function navigate(route){await send('Page.navigate',{url:'http://localhost:5173'+route});await wait('document.readyState === "complete" && !!document.querySelector(".user-panel")');}
async function screenshot(name){const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(r.data,'base64'));}
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 try{
 let page;for(let attempt=0;attempt<50;attempt++){try{page=(await fetch('http://127.0.0.1:9347/json/list').then(r=>r.json())).find(p=>p.type==='page');if(page)break;}catch{}await pause(100);}assert.ok(page,'Isolated test browser required');
 socket=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j;});socket.onmessage=event=>{const msg=JSON.parse(event.data);if(msg.id){const p=pending.get(msg.id);if(p){pending.delete(msg.id);msg.error?p.reject(Error(msg.error.message)):p.resolve(msg.result);}}else if(msg.method==='Runtime.exceptionThrown')exceptions.push(msg.params.exceptionDetails.text);};
 await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 const {token,roles}=await setup();
 await send('Page.navigate',{url:'http://localhost:5173/user/login'});await wait('document.readyState === "complete"');
 await evaluate('sessionStorage.setItem("pam.user.token",'+JSON.stringify(token)+');location.href="/user/dashboard"');
 await wait('!!document.querySelector(".user-panel") && document.body.innerText.includes("Payroll database")');
 await screenshot('dashboard-desktop');
 await navigate('/user/assets?q=Payroll&view=list');await wait('document.querySelectorAll(".rw-table tbody tr").length === 1');
 assert.equal(await evaluate('document.querySelector("h1").textContent'),'My Assets');
 await evaluate('[...document.querySelectorAll("nav a")].find(a=>a.getAttribute("href")==="/user/profile").click()');await wait('location.pathname === "/user/profile" && document.body.innerText.includes("Personal information")');
 await evaluate('history.back()');await wait('location.pathname === "/user/assets" && location.search.includes("Payroll") && !!document.querySelector(".rw-table")');
 await send('Page.reload');await wait('!!document.querySelector(".rw-table") && document.querySelectorAll(".rw-table tbody tr").length === 1');
 await evaluate('history.forward()');await wait('location.pathname === "/user/profile" && document.body.innerText.includes("Personal information")');
 await navigate('/user/assets');await wait('document.querySelectorAll(".up-asset-card").length === 6');await screenshot('assets-desktop');
 await evaluate('[...document.querySelectorAll(".up-asset-card")].find(card=>card.querySelector("h2").textContent==="Payroll database").querySelector(".rw-primary").click()');await wait('!!document.querySelector(".up-connect-choices")');await evaluate('[...document.querySelectorAll(".up-connect-choices button")].find(b=>b.textContent.startsWith("Web")).click()');await wait('location.pathname.includes("/connect") && !!document.querySelector(".up-console")');
 assert.equal(await evaluate('document.querySelector("select").value'),fixture.assignments[0]);
 await send('Page.reload');await wait('!!document.querySelector(".up-console") && document.querySelector("select")?.value === '+JSON.stringify(fixture.assignments[0]));
 await navigate('/user/sessions/'+fixture.currentSession);await wait('document.body.innerText.includes("Session ID")');
 assert.equal(await evaluate('[...document.querySelectorAll("a")].some(a=>a.href.includes("session="))'),true);
 await evaluate('[...document.querySelectorAll("a")].find(a=>a.href.includes("session=")).click()');await wait('location.search.includes("session=") && !!document.querySelector("textarea[aria-label] ")');
 await send('Page.reload');await wait('!!document.querySelector("textarea[aria-label]") && document.body.innerText.includes("Run command")');
 await navigate('/user/sessions/'+fixture.oldSession);await wait('document.body.innerText.includes("Session ID")');assert.equal(await evaluate('[...document.querySelectorAll("a")].some(a=>a.href.includes("session="))'),false);
 await navigate('/user/requests/new');await wait('!!document.querySelector(".up-request-form")');
 await evaluate(`(()=>{const select=document.querySelector('.up-request-form select');select.value=select.options[1].value;select.dispatchEvent(new Event('change',{bubbles:true}));const area=document.querySelector('.up-request-form textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(area,'Browser verification request for reporting access.');area.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await evaluate('document.querySelector(".up-request-form button[type=submit],.up-request-form button:not([type])").click()');await wait('location.pathname === "/user/requests" && document.querySelectorAll(".rw-table tbody tr").length === 2');
 await screenshot('requests-desktop');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await navigate('/user/assets');await wait('document.querySelectorAll(".up-asset-card").length === 6');
 assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),'Mobile page must not overflow horizontally');await screenshot('assets-mobile');
 await navigate('/user/not-a-page');await wait('document.querySelector("h1")?.textContent === "Page not found"');
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 for(const session of roles){
 await evaluate('sessionStorage.clear();sessionStorage.setItem("pam_admin_session",'+JSON.stringify(JSON.stringify(session))+');location.href="/dashboard"');
 const isLead=session.admin.role==='Lead';
 await wait(isLead?'!!document.querySelector(".rw-shell") && document.body.innerText.includes("Platform engineering")':'!!document.querySelector(".pam-workspace")');
 if(isLead)await wait('document.body.innerText.includes("Connections this week")');
 else if(session.admin.role==='super_admin')await wait('document.body.innerText.includes("Platform dashboard")');
 else await wait('document.body.innerText.includes("Alex Morgan")');
 const root=isLead?'.rw-shell':'.pam-workspace';
 if(isLead)assert.equal(await evaluate('(()=>{const sidebar=document.querySelector(".rw-sidebar").getBoundingClientRect(),body=document.querySelector(".rw-body").getBoundingClientRect();return sidebar.width<400&&body.left>=sidebar.right-1&&body.width>700&&getComputedStyle(document.querySelector(".rw-skip-link")).position==="fixed";})()'),true,'Lead shell must retain a two-column desktop layout');
 assert.ok(await evaluate('getComputedStyle(document.querySelector('+JSON.stringify(root)+')).fontFamily.includes("Inter")'),'Shared Inter font must apply to '+session.admin.role);
 assert.equal(await evaluate('getComputedStyle(document.querySelector('+JSON.stringify(isLead?'.rw-sidebar button[aria-current]':'.pam-topbar nav button[aria-current]')+')).boxShadow !== "none"'),true,'Selected tabs need reference shadows');
 assert.ok(await evaluate('Number(getComputedStyle(document.querySelector("h1")).fontWeight)>=700'),'Strong heading weight required');
 await screenshot(session.admin.role+'-desktop');
 if(session.admin.role==='admin'){
 await send('Page.navigate',{url:'http://localhost:5173/users/new'});
 await wait('[...document.querySelectorAll("label")].some(label=>label.textContent.startsWith("Role")&&label.querySelector("select"))');
 assert.deepEqual(await evaluate('[...document.querySelectorAll("label")].find(label=>label.textContent.startsWith("Role")&&label.querySelector("select")).querySelector("select").options.length'),3);
 assert.deepEqual(await evaluate('[...[...document.querySelectorAll("label")].find(label=>label.textContent.startsWith("Role")&&label.querySelector("select")).querySelector("select").options].map(option=>[option.value,option.textContent])'),[['admin','Admin'],['Lead','Team Lead'],['user','User']]);
 await screenshot('three-role-user-form');
 }
 }
 assert.deepEqual(exceptions,[]);
 console.log('PASS: shared reference theme on Tenant Admin, Team Lead, User and Super Admin; desktop/mobile layout; browser routing and session controls.');
 console.log('Screenshots saved under artifacts/company-theme.');
 }finally{
 try{if(socket?.readyState===1){await evaluate('sessionStorage.clear()');await send('Browser.close');}}catch{}socket?.close();cleanup();console.log('Temporary browser fixtures removed.');
 }
})().catch(error=>{console.error(error.message);process.exitCode=1;});
