import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveUserRoute, userPaths, withQuery, connectionPath } from '../src/features/user/routing/userRoutes.mjs';
import { navigateUser, followUserLink } from '../src/features/user/routing/userNavigation.mjs';
import { isSafeAppPath, navigateApp } from '../src/app/routing/appPath.mjs';
import { resolveRoute } from '../src/app/routing/routes.mjs';
const id='01a1cfba-64f6-7142-9b26-9787fab21e77';

test('route parsing rejects raw and encoded dot segments before normalization', () => {
  const unsafe = ['/user/assets/../profile', '/user/%2e%2e/user/assets',
    '/connections/%2e/assets', '/smart-groups/%252e%252e/dashboard', '/user/a%2fb/profile',
    '/user/a%5cb/profile', '//example.com/user/profile', '/user/%zz/profile',
    '/accounts/directory/../', '/accounts/directory/%2e%2e/'];
  for (const path of unsafe) {
    assert.equal(isSafeAppPath(path), false, path);
    assert.equal(resolveUserRoute(path).found, false, path);
    assert.equal(resolveRoute(path).found, false, path);
  }
  assert.equal(resolveUserRoute('http://localhost:5173/user/assets/../profile').found, false);
  assert.equal(resolveUserRoute('/user/assets?q=a%2Fb').search, 'a/b');
  assert.equal(resolveRoute('/connections/assets').connectionView, 'assets');
  assert.equal(resolveRoute('/smart-groups/assignments').smartView, 'assignments');
});

test('address-bar dot segments normalize before PAM receives the URL', () => {
  const url = new URL('http://localhost:5173/accounts/directory/../');
  assert.equal(url.pathname, '/accounts/');
  assert.equal(resolveRoute(url.pathname).accountTab, 'Discover accounts');
  assert.equal(resolveRoute('/accounts/directory').accountTab, 'Import from directory');
});

test('all user tabs have stable deep links and refresh resolves the same page',()=>{
 for(const [tab,path] of Object.entries(userPaths)){
  assert.equal(resolveUserRoute(path).tab,tab);
  assert.equal(resolveUserRoute('http://localhost:5173'+path+'/').tab,tab);
  assert.equal(resolveUserRoute(path).found,true);
 }
 for(const path of ['/user','/user/','/user/login'])assert.equal(resolveUserRoute(path).redirect,'/user/dashboard');
});
test('asset console, request and session deep links resolve only valid IDs',()=>{
 const session='11111111-1111-4111-8111-111111111111';
 const route=resolveUserRoute(connectionPath(id,session));
 assert.equal(route.tab,'My Assets');assert.equal(route.assetId,id);assert.equal(route.sessionId,session);
 assert.equal(resolveUserRoute('/user/requests/new').newRequest,true);
 assert.equal(resolveUserRoute('/user/requests/'+id).requestId,id);
 assert.equal(resolveUserRoute('/user/sessions/'+id).tab,'My Sessions');
 for(const path of ['/user/assets/bad/connect','/user/sessions/bad','/user/requests/bad','/user/unknown'])assert.equal(resolveUserRoute(path).found,false);
});
test('filter, view and pagination state survives URL serialization',()=>{
 const path=withQuery('/user/assets',{q:'finance & audit',view:'list',status:'available',page:2});
 const route=resolveUserRoute(path);
 assert.equal(route.search,'finance & audit');assert.equal(route.status,'available');assert.equal(route.view,'list');assert.equal(route.page,2);
 assert.equal(withQuery('/user/assets',{q:'',view:'grid',status:'all'}),'/user/assets');
 assert.equal(resolveUserRoute('/user/assets?page=-100').page,1);
 assert.equal(resolveUserRoute('/user/assets?page=1000000').page,10000);
});
test('navigation uses browser history and preserves native modified link clicks',()=>{
 const calls=[];let emitted=0;
 const oldWindow=globalThis.window,oldEvent=globalThis.PopStateEvent;
 globalThis.PopStateEvent=class {constructor(type){this.type=type;}};
 globalThis.window={location:{origin:'http://localhost:5173',pathname:'/user/dashboard',search:''},history:{pushState:(_a,_b,path)=>calls.push(['push',path]),replaceState:(_a,_b,path)=>calls.push(['replace',path])},dispatchEvent:event=>{assert.equal(event.type,'popstate');emitted++;}};
 try{
  navigateUser('/user/assets');navigateUser('/user/assets?q=one',{replace:true});
  navigateUser('https://example.com');navigateUser('/user/../../admin');navigateUser('/api/v1/admin');
  navigateUser('/user/assets/../profile');
  navigateApp('/connections/../dashboard');navigateApp('//example.com');
  assert.deepEqual(calls,[['push','/user/assets'],['replace','/user/assets?q=one']]);
  let prevented=false;
  followUserLink({button:0,ctrlKey:true,preventDefault(){prevented=true;}},'/user/profile');assert.equal(prevented,false);
  followUserLink({button:0,preventDefault(){prevented=true;}},'/user/profile');assert.equal(prevented,true);assert.equal(emitted,3);
 }finally{globalThis.window=oldWindow;globalThis.PopStateEvent=oldEvent;}
});
