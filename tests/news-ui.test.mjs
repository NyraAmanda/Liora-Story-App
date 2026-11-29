import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const flush=()=>new Promise(r=>setImmediate(r));
function setup(){
 const elements={},events={},storage=new Map();let customer=null,admin=false,published=null;
 function element(id){return elements[id]??={id,value:'',checked:true,disabled:false,hidden:false,textContent:'',events:{},attrs:{},classes:new Set(),classList:{toggle(name,on){on?elements[id].classes.add(name):elements[id].classes.delete(name);}},addEventListener(name,fn){(this.events[name]??=[]).push(fn);},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},focus(){},scrollIntoView(){},reportValidity(){return true;},reset(){}};}
 const bridge={getCustomer:()=>customer,hasAdmin:()=>admin,request:async(action,body,asAdmin)=>{
  if(action==='read')return {news:asAdmin?published:published?.published?published:null};
  assert(admin&&asAdmin);published={...body.news,updated_at:'2026-11-29T15:00:00Z'};return {news:published};
 }};
 const context={document:{getElementById:element,addEventListener(){},visibilityState:'visible'},window:{lioraNewsBridge:bridge,addEventListener:(n,fn)=>(events[n]??=[]).push(fn),confirm:()=>true,matchMedia:()=>({matches:false})},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},URL,Date,Intl,console};
 vm.createContext(context);vm.runInContext(fs.readFileSync('news.js','utf8'),context);
 return {element,storage,setNews:n=>published=n,async customer(){customer={email:'own@example.invalid',epoch:1};for(const f of events['liora-session-changed']||[])f();await flush();},async admin(){admin=true;for(const f of events['liora-admin-session-changed']||[])f();await flush();},async emit(id,name){for(const f of element(id).events[name]||[])await f({preventDefault(){}});}};
}
test('unread news appear as plain text, with badge cleared on News click',async()=>{const x=setup();x.setNews({title:'Neu',body:'Text <b>bleibt Text</b>',published:true,link_url:'https://example.com',link_label:'Ansehen',updated_at:'2026-11-29T12:00:00Z'});await x.customer();assert.equal(x.element('storyNewsArticle').hidden,false);assert(x.element('newsJump').classes.has('has-unread'));assert.equal(x.element('storyNewsBody').textContent,'Text <b>bleibt Text</b>');await x.emit('newsJump','click');assert(!x.element('newsJump').classes.has('has-unread'));assert.equal(x.storage.get('liora-news-read:own@example.invalid'),'2026-11-29T12:00:00Z');});
test('admin can save a hidden draft without showing it to customers',async()=>{const x=setup();await x.customer();await x.admin();x.element('adminNewsHeading').value='Entwurf';x.element('adminNewsBody').value='Noch nicht öffentlich';x.element('adminNewsPublished').checked=false;await x.emit('adminNewsForm','submit');assert(x.element('adminNewsStatus').textContent.includes('ausgeblendet'));await flush();assert.equal(x.element('storyNewsArticle').hidden,true);});
