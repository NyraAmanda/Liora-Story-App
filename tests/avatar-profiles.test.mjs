import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler,cleanProfile,ApiError} from '../supabase/functions/avatar-profiles/handler.mjs';
const id='a1111111-1111-4111-8111-111111111111',stamp='2026-11-29T12:00:00.000Z';
function setup(){
 const calls=[];
 const handler=createHandler({verifySession:async token=>{
  if(token==='expired')throw new ApiError(401,'expired');
  return token==='admin'?{role:'admin',email:'admin@example.invalid'}:{role:'customer',email:' Own@Example.invalid '};
 },repository:{list:async owner=>{calls.push(['list',owner]);return [];},save:async(owner,p,v)=>{calls.push(['save',owner,p,v]);return {...p,id,updated_at:stamp};},remove:async(owner,id,v)=>calls.push(['remove',owner,id,v])}});
 const request=async body=>handler(new Request('https://example.invalid/avatar-profiles',{method:'POST',headers:{Origin:'https://nyraamanda.github.io','Content-Type':'application/json'},body:JSON.stringify(body)}));
 return {calls,request,handler};
}
test('missing session never touches repository',async()=>{const x=setup();assert.equal((await x.request({action:'list'})).status,401);assert.equal(x.calls.length,0);});
test('expired and admin sessions cannot access customer profiles',async()=>{for(const token of ['expired','admin']){const x=setup();assert.equal((await x.request({action:'list',token})).status,token==='expired'?401:403);assert.equal(x.calls.length,0);}});
test('list ownership comes only from checked session',async()=>{const x=setup();const res=await x.request({action:'list',token:'customer',email:'victim@example.invalid',owner_email:'victim@example.invalid'});assert.equal(res.status,200);assert.deepEqual(x.calls,[['list','own@example.invalid']]);assert.equal(res.headers.get('cache-control'),'no-store');});
test('save strips forged owner, deletion state and timestamps',async()=>{const x=setup();const res=await x.request({action:'save',token:'customer',profile:{name:'Nyra',owner_email:'victim@example.invalid',deleted_at:'x',updated_at:'x'}});assert.equal(res.status,200);const [,owner,p]=x.calls[0];assert.equal(owner,'own@example.invalid');assert(!('owner_email' in p));assert(!('deleted_at' in p));assert(!('updated_at' in p));});
test('updates require an optimistic concurrency version',async()=>{const x=setup();assert.equal((await x.request({action:'save',token:'customer',profile:{id,name:'Nyra'}})).status,400);assert.equal(x.calls.length,0);assert.equal((await x.request({action:'save',token:'customer',profile:{id,name:'Nyra'},expectedUpdatedAt:stamp})).status,200);assert.equal(x.calls[0][3],stamp);});
test('delete always passes verified owner and version',async()=>{const x=setup();assert.equal((await x.request({action:'delete',token:'customer',id,expectedUpdatedAt:stamp,email:'victim@example.invalid'})).status,200);assert.deepEqual(x.calls,[['remove','own@example.invalid',id,stamp]]);});
test('reject unsafe image formats, invalid content and field types',()=>{for(const bad of [{preview:'data:image/svg+xml;base64,abcd'},{preview:'data:image/png;base64,YWJjZA=='},{preview:'javascript:alert(1)'},{name:[]},{description:'a'.repeat(4001)},{name:''},{preview:'x'.repeat(150001)}])assert.throws(()=>cleanProfile({name:'Nyra',...bad}),ApiError);});
test('accept valid small raster previews',()=>{const preview='data:image/webp;base64,'+btoa('RIFF0000WEBPfakefixture');assert.equal(cleanProfile({name:'Nyra',preview}).preview,preview);});
test('unsupported origins cannot access data or receive CORS permission',async()=>{const x=setup();const res=await x.handler(new Request('https://example.invalid',{method:'POST',headers:{Origin:'https://other.invalid'},body:'{}'}));assert.equal(res.status,403);assert.equal(res.headers.get('access-control-allow-origin'),null);assert.equal(x.calls.length,0);});
test('CORS preflight requires no session',async()=>{const x=setup();const res=await x.handler(new Request('https://example.invalid',{method:'OPTIONS',headers:{Origin:'https://nyraamanda.github.io'}}));assert.equal(res.status,204);assert.equal(res.headers.get('access-control-allow-origin'),'https://nyraamanda.github.io');});
test('payload limit and wrong methods fail before database access',async()=>{const x=setup();assert.equal((await x.handler(new Request('https://example.invalid',{method:'GET'}))).status,405);assert.equal((await x.request({token:'customer',action:'save',profile:{name:'N',base_style:'a'.repeat(200001)}})).status,413);assert.equal(x.calls.length,0);});
