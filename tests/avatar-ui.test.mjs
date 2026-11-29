import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
class Element{
 constructor(id,tag='INPUT'){this.id=id;this.tagName=tag;this.value='';this.hidden=false;this.disabled=false;this.textContent='';this.events={};this.options=[];this.children=[];this.attrs={};this.inert=false;}
 addEventListener(name,fn){(this.events[name]??=[]).push(fn);}
 async emit(name,event={}){for(const fn of this.events[name]||[])await fn({preventDefault(){},...event});}
 append(...items){this.children.push(...items);if(this.tagName==='SELECT')this.options.push(...items);}
 replaceChildren(...items){this.children=[];if(this.tagName==='SELECT')this.options=[];this.append(...items);}
 add(option){this.append(option);}
 setAttribute(k,v){this.attrs[k]=v;}removeAttribute(k){delete this.attrs[k];}
 cloneNode(){return Object.assign(new Element(this.id,this.tagName),{value:this.value,textContent:this.textContent});}
 set selectedIndex(i){this.value=this.options[i]?.value||'';}
 reportValidity(){return true;}focus(){}select(){}
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function setup(){
 const elements=new Map();const $=id=>{if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);};
 for(const id of ['style','font','profileImageStyle','profileFont','selectedAvatarProfile'])$(id).tagName='SELECT';
 for(const id of ['style','font'])$(id).append(Object.assign(new Element('','OPTION'),{value:'default'}));
 const events={};let active=null,applyCalls=[],clearCalls=0,records=[],pendingList=null;
 const bridge={getSession:()=>active,request:async(action,body)=>{
  if(action==='list'){if(pendingList)return pendingList;return {profiles:records.map(p=>({...p}))};}
  if(action==='save'){const profile={...body.profile,id:body.profile.id||'a1111111-1111-4111-8111-111111111111',updated_at:'2026-11-29T12:00:00Z'};records=[profile];return {profile};}
  if(action==='delete'){records=records.filter(p=>p.id!==body.id);return {success:true};}
 },apply:p=>applyCalls.push(p),invalidate(){},clearApplied:()=>clearCalls++};
 const context={document:{getElementById:$,createElement:tag=>new Element('',tag.toUpperCase())},window:{lioraProfileBridge:bridge,addEventListener:(n,f)=>(events[n]??=[]).push(f),confirm:()=>true},location:{hash:'#story'},Option:class extends Element{constructor(text,value){super('','OPTION');this.textContent=text;this.value=value;}},navigator:{clipboard:{writeText:async()=>{}}},URL,Image:class{},console};
 vm.createContext(context);vm.runInContext(fs.readFileSync('avatar-profiles.js','utf8'),context);
 return {$,context,applyCalls,get clearCalls(){return clearCalls;},setRecords:value=>records=value,setPending:value=>pendingList=value,async login(email='own@example.invalid'){active={email,epoch:1};for(const f of events['liora-session-changed']||[])f();await flush();},async logout(){active=null;for(const f of events['liora-session-changed']||[])f();await flush();}};
}
test('profiles load for current account and save/apply without image transfer',async()=>{
 const x=setup();await x.login();x.$('profileName').value='Nyra';x.$('profileDescription').value='Kupferrote Haare';x.$('profilePersonality').value='Frech und lebendig';x.$('profileBaseStyle').value='Lila und Mint';await x.$('avatarProfileForm').emit('input');await x.$('avatarProfileForm').emit('submit');assert(x.$('avatarEditorStatus').textContent.includes('gespeichert'));assert.equal(x.$('selectedAvatarProfile').options.length,2);await x.$('useAvatarProfile').emit('click');assert.equal(x.applyCalls.length,1);const text=x.context.window.lioraAvatarProfiles.getPromptContext();assert(text.includes('Frech und lebendig'));assert(text.includes('NICHT'));assert(!text.includes('data:image'));await x.logout();assert.equal(x.clearCalls,1);assert.equal(x.context.window.lioraAvatarProfiles.getPromptContext(),'');assert.equal(x.$('selectedAvatarProfile').options.length,1);assert.equal(x.$('profileName').value,'');
});
test('stale list response cannot leak profiles after logout',async()=>{
 const x=setup();let resolve;x.setPending(new Promise(r=>resolve=r));await x.login();await x.logout();resolve({profiles:[{id:'private',name:'Other account'}]});await flush();assert.equal(x.$('selectedAvatarProfile').options.length,1);assert.equal(x.$('profileName').value,'');
});
test('selecting a stored profile does not save it or include its preview in prompt',async()=>{
 const x=setup();x.setRecords([{id:'stored',name:'Lian',description:'Ruhig',personality:'Warm',preview:'data:image/webp;base64,private',updated_at:'date'}]);await x.login();x.$('selectedAvatarProfile').value='stored';await x.$('selectedAvatarProfile').emit('change');assert.equal(x.applyCalls.length,1);assert.equal(x.$('selectedAvatarPreview').src,'data:image/webp;base64,private');assert(!x.context.window.lioraAvatarProfiles.getPromptContext().includes('private'));assert(x.context.window.lioraAvatarProfiles.getPromptContext().includes('Lian'));
});
test('avatar bubbles select profiles and expose selected state',async()=>{
 const x=setup();x.setRecords([{id:'one',name:'Nyra',description:'Kupferrot',personality:'Frech',preview:'data:image/webp;base64,example',updated_at:'version'},{id:'two',name:'Lian Mirror',preview:'',updated_at:'version'}]);await x.login();
 const bubbles=x.$('avatarBubbles');assert.equal(bubbles.children.length,2);assert.equal(bubbles.children[0].children[0].children[0].tagName,'IMG');assert.equal(bubbles.children[1].children[0].textContent,'LM');
 await bubbles.children[0].emit('click');assert.equal(x.applyCalls[0].name,'Nyra');assert.equal(x.$('avatarBubbles').children[0].attrs['aria-pressed'],'true');
});
test('three profiles disable creation but existing profiles remain editable',async()=>{
 const x=setup();x.setRecords(['A','B','C'].map((name,i)=>({id:String(i),name,preview:'',updated_at:'version'})));await x.login();
 assert.equal(x.$('newAvatar').disabled,true);assert.equal(x.$('saveAvatarProfile').disabled,true);assert(x.$('avatarProfileCount').textContent.startsWith('3 von 3'));
 await x.$('avatarProfileList').children[0].emit('click');assert.equal(x.$('saveAvatarProfile').disabled,false);assert.equal(x.$('profileName').value,'A');
});
