import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const script=fs.readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
function fn(name){let start=script.indexOf('function '+name+'(');if(script.slice(start-6,start)==='async ')start-=6;return script.slice(start,script.indexOf('\n}',start)+2);}
function setup(shared=new Map()){
 const writes=[],elements={};let request=async()=>({role:'customer',email:'own@example.invalid'});
 const storage=(map,name)=>({getItem:key=>map.get(key)??null,setItem:(key,value)=>{map.set(key,value);writes.push([name,'set',key]);},removeItem:key=>{map.delete(key);writes.push([name,'remove',key]);}});
 const ctx={JSON,Event:class{},Date,sessionKey:'session',authEpoch:0,authToken:null,currentSession:null,rememberSession:true,lastPresenceCheck:0,sessionRestoreAttempt:0,
 localStorage:storage(shared,'local'),sessionStorage:storage(new Map(),'tab'),window:{dispatchEvent(){}},$:id=>elements[id]??={hidden:false,textContent:'',dataset:{},removeAttribute(){}},edgeRequest:(...args)=>request(...args)};
 vm.createContext(ctx);vm.runInContext(['clearStoredCustomer','setLoginStatus','lockApp','activateSession','showSessionRestore','restoreSession'].map(fn).join('\n'),ctx);
 return {ctx,elements,writes,setRequest:fn=>request=fn};
}
test('refresh never removes remembered session or signals logout to another tab',async()=>{
 const shared=new Map();const a=setup(shared),b=setup(shared);a.ctx.activateSession('same-token','own@example.invalid',true);b.ctx.activateSession('same-token','own@example.invalid',true);a.writes.length=0;
 await a.ctx.restoreSession();assert.equal(a.ctx.authToken,'same-token');assert(shared.has('session'));assert(!a.writes.some(([store,op])=>store==='local'&&op==='remove'));assert.equal(a.elements['#protectedApp'].hidden,false);
});
test('temporary connectivity failure preserves session and offers retry',async()=>{
 const x=setup();x.ctx.activateSession('saved-token','own@example.invalid',true);x.setRequest(async()=>{throw new Error('network');});await x.ctx.restoreSession();assert(x.ctx.localStorage.getItem('session'));assert.equal(x.elements['#sessionRestoreScreen'].hidden,false);assert.equal(x.elements['#retrySessionRestore'].hidden,false);assert.equal(x.elements['#loginScreen'].hidden,true);
});
test('invalid sessions still lock the app and clear saved authentication',async()=>{
 const x=setup();x.ctx.activateSession('expired','own@example.invalid',true);x.setRequest(async()=>{const error=new Error('expired');error.status=401;throw error;});await x.ctx.restoreSession();assert.equal(x.ctx.authToken,null);assert.equal(x.ctx.localStorage.getItem('session'),null);assert.equal(x.elements['#loginScreen'].hidden,false);
});
test('cancelled restoration cannot reactivate a logged-out session',async()=>{
 const x=setup();x.ctx.activateSession('token','own@example.invalid',true);let resolve;x.setRequest(()=>new Promise(r=>resolve=r));const pending=x.ctx.restoreSession();x.ctx.lockApp('Du bist abgemeldet.');resolve({role:'customer',email:'own@example.invalid'});await pending;assert.equal(x.ctx.authToken,null);assert.equal(x.elements['#protectedApp'].hidden,true);
});
test('temporary tab session is restored before a different remembered account',async()=>{
 const x=setup();x.ctx.localStorage.setItem('session',JSON.stringify({token:'other-account'}));x.ctx.activateSession('temporary','own@example.invalid',false);let checked;x.setRequest(async(action,body,token)=>{checked=token;return {role:'customer',email:'own@example.invalid'};});await x.ctx.restoreSession();assert.equal(checked,'temporary');assert.equal(JSON.parse(x.ctx.localStorage.getItem('session')).token,'other-account');assert.equal(x.ctx.rememberSession,false);
});
