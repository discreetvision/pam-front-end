// Four-role reference-theme browser QA. Uses isolated temporary fixtures and never prints access tokens.
const {spawnSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const backend=path.resolve(__dirname,'../../pam_backend');
const output=path.resolve(__dirname,'../../artifacts/user-activity');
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
 await db.pamCommandEvent.deleteMany({where:{organizationId:f.organization}});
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

(async()=>{fs.mkdirSync(output,{recursive:true});try{let page;for(let n=0;n<50;n++){try{page=(await fetch('http://127.0.0.1:9347/json/list').then(r=>r.json())).find(p=>p.type==='page');if(page)break;}catch{}await pause(100);}socket=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j;});socket.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.exception?.description);};await send('Page.enable');await send('Runtime.enable');const {token,roles}=await setup();await send('Page.navigate',{url:'http://localhost:5173/user/login'});await wait('!!document.querySelector("h2")');await evaluate('sessionStorage.clear();sessionStorage.setItem("pam.user.token",'+JSON.stringify(token)+');location.href="/user/assets"');await wait('document.querySelectorAll(".up-asset-card").length===6');
 for(const mode of ['terminal','web']){await navigate('/user/assets');await wait('document.querySelectorAll(".up-asset-card").length===6');await evaluate('document.querySelector(".up-asset-card .rw-primary").click()');await wait('!!document.querySelector(".up-connect-choices")');assert.equal(await evaluate('document.querySelectorAll(".up-connect-choices button").length'),2);await screenshot('connection-chooser');await evaluate('document.querySelectorAll(".up-connect-choices button")['+(mode==='terminal'?0:1)+'].click()');await wait('!!document.querySelector(".up-console")&&location.search.includes('+JSON.stringify('interface='+mode)+')');const expression='[...document.querySelectorAll("label")].find(l=>l.textContent.startsWith("Interface"))?.querySelector("select")?.value==='+JSON.stringify(mode);await wait(expression);await send('Page.reload');await wait(expression);await screenshot(mode+'-connection');}
 docker(prefix+'('+(async function(){await db.pamAccessSession.update({where:{id:f.oldSession},data:{mode:'terminal'}});for(const [sessionId,outcome] of [[f.currentSession,'Succeeded'],[f.oldSession,'Denied']])await db.pamCommandEvent.create({data:{organizationId:f.organization,userId:f.user,sessionId,assetId:f.assets[0],accountId:f.accounts[0],provider:'mysql',operation:'SELECT',summary:'SELECT reporting',statementHash:'0'.repeat(64),outcome,durationMs:3}});}).toString()+')().finally(()=>db.$disconnect());');
 await navigate('/user/dashboard');await wait('document.body.innerText.includes("Recent activity")&&document.body.innerText.includes("SELECT reporting")');await screenshot('user-recent-activity');
 for(const role of ['Lead','admin']){const session=roles.find(r=>r.admin.role===role);await evaluate('sessionStorage.clear();sessionStorage.setItem("pam_admin_session",'+JSON.stringify(JSON.stringify(session))+');location.href="/dashboard"');await wait('document.body.innerText.includes("SELECT reporting")');assert(await evaluate('document.body.innerText.includes("Terminal")'));await screenshot(role+'-recent-activity');}
 assert.deepEqual(exceptions,[]);console.log('PASS: Terminal/Web chooser, interface refresh persistence, and command activity visible in User, Team Lead and Admin dashboards.');}finally{try{if(socket?.readyState===1){await evaluate('sessionStorage.clear()');await send('Browser.close');}}catch{}socket?.close();cleanup();console.log('Activity browser fixtures removed.');}})().catch(e=>{console.error(e.message);process.exitCode=1;});
