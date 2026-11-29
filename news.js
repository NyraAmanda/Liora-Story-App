(() => {
 'use strict';
 const $=id=>document.getElementById(id),bridge=window.lioraNewsBridge;
 if(!bridge||!$('storyNews'))return;
 let customerKey='',customerEpoch=0,currentNews=null,readEpoch=0,lastCustomerRead=0;
 let adminActive=false,adminEpoch=0,adminVersion=null,adminLoaded=false,adminBusy=false,adminDirty=false;
 const form=$('adminNewsForm');
 const readKey=()=>customerKey?'liora-news-read:'+customerKey.split(':')[0]:'';
 const setStatus=(id,text)=>{$(id).textContent=text;};
 function setBadge(unread){$('newsJump').classList.toggle('has-unread',unread);$('newsBadge').hidden=!unread;}
 function markRead(){
  if(!currentNews||!readKey())return;
  try{localStorage.setItem(readKey(),currentNews.updated_at);}catch(error){}
  setBadge(false);
 }
 function renderNews(news){
  currentNews=news;$('storyNewsArticle').hidden=!news;
  $('storyNewsTitle').textContent=news?.title||'';$('storyNewsBody').textContent=news?.body||'';
  const date=Date.parse(news?.updated_at||'');
  $('storyNewsDate').textContent=Number.isFinite(date)?new Intl.DateTimeFormat('de-CH',{dateStyle:'medium',timeZone:'Europe/Zurich'}).format(date):'';
  if(Number.isFinite(date))$('storyNewsDate').setAttribute('datetime',news.updated_at);else $('storyNewsDate').removeAttribute('datetime');
  const link=$('storyNewsLink');let safeLink=false;
  try{const url=new URL(news?.link_url||'');safeLink=url.protocol==='https:'&&!url.username&&!url.password;}catch(error){}
  link.hidden=!safeLink;
  if(safeLink){link.href=news.link_url;link.textContent=news.link_label||'Mehr erfahren';}else{link.removeAttribute('href');link.textContent='Mehr erfahren';}
  let seen='';try{seen=localStorage.getItem(readKey())||'';}catch(error){}
  setBadge(!!news&&seen!==news.updated_at);
  setStatus('storyNewsStatus',news?'':'Aktuell gibt es keine neue Nachricht. Schau gern wieder vorbei.');
 }
 async function loadCustomerNews(){
  if(!customerKey)return;
  const epoch=customerEpoch,request=++readEpoch;lastCustomerRead=Date.now();
  try{
   const data=await bridge.request('read');
   if(epoch!==customerEpoch||request!==readEpoch)return;
   renderNews(data.news);
  }catch(error){if(epoch===customerEpoch&&request===readEpoch)setStatus('storyNewsStatus','Die News konnten gerade nicht geladen werden. Tippe oben auf „News“, um es erneut zu versuchen.');}
 }
 $('newsJump').addEventListener('click',async event=>{
  event.preventDefault();
  $('storyNewsHeading').focus({preventScroll:true});
  $('storyNews').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  await loadCustomerNews();markRead();
 });
 function customerSessionChanged(){
  const session=bridge.getCustomer(),next=session?session.email.toLowerCase()+':'+session.epoch:'';
  if(next===customerKey)return;
  customerKey=next;customerEpoch++;readEpoch++;renderNews(null);
  if(customerKey){setStatus('storyNewsStatus','Neuigkeiten werden geladen …');loadCustomerNews();}
 }
 async function loadAdminNews(){
  if(!bridge.hasAdmin()||adminBusy)return;
  if(adminDirty&&!window.confirm('Ungespeicherte News-Änderungen verwerfen?'))return;
  const epoch=adminEpoch;adminBusy=true;form.inert=true;adminLoaded=false;$('saveAdminNews').disabled=true;
  setStatus('adminNewsStatus','Gespeicherte News werden geladen …');
  try{
   const data=await bridge.request('read',{},true);
   if(epoch!==adminEpoch)return;
   const news=data.news;adminVersion=news?.updated_at||null;
   $('adminNewsHeading').value=news?.title||'';$('adminNewsBody').value=news?.body||'';
   $('adminNewsLink').value=news?.link_url||'';$('adminNewsLinkLabel').value=news?.link_label||'';
   $('adminNewsPublished').checked=news?news.published:true;
   adminLoaded=true;adminDirty=false;setStatus('adminNewsStatus',news?(news.published?'Aktuelle Nachricht geladen. Änderungen werden mit „News speichern“ veröffentlicht.':'Ausgeblendete Nachricht geladen.'): 'Noch keine Nachricht gespeichert. Schreibe deine erste News.');
  }catch(error){if(epoch===adminEpoch)setStatus('adminNewsStatus',error.message);}
  finally{if(epoch===adminEpoch){adminBusy=false;form.inert=false;$('saveAdminNews').disabled=!adminLoaded;}}
 }
 function adminSessionChanged(){
  const active=bridge.hasAdmin();if(active===adminActive)return;
  adminActive=active;adminEpoch++;adminVersion=null;adminLoaded=false;adminDirty=false;adminBusy=false;form.inert=false;form.reset();$('saveAdminNews').disabled=true;setStatus('adminNewsStatus','');
  if(active)loadAdminNews();
 }
 form.addEventListener('input',()=>{adminDirty=true;});form.addEventListener('change',()=>{adminDirty=true;});
 $('reloadAdminNews').addEventListener('click',loadAdminNews);
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(adminBusy||!adminLoaded||!form.reportValidity())return;
  const epoch=adminEpoch,news={title:$('adminNewsHeading').value.trim(),body:$('adminNewsBody').value.trim(),link_url:$('adminNewsLink').value.trim(),link_label:$('adminNewsLinkLabel').value.trim(),published:$('adminNewsPublished').checked};
  if(news.link_url){try{const url=new URL(news.link_url);if(url.protocol!=='https:'||url.username||url.password)throw new Error();}catch(error){setStatus('adminNewsStatus','Bitte einen HTTPS-Link ohne Zugangsdaten eingeben.');return;}}
  adminBusy=true;form.inert=true;$('saveAdminNews').disabled=true;setStatus('adminNewsStatus','News werden gespeichert …');
  try{
   const data=await bridge.request('save',{news,expectedUpdatedAt:adminVersion},true);
   if(epoch!==adminEpoch)return;
   adminVersion=data.news.updated_at;adminDirty=false;
   setStatus('adminNewsStatus',data.news.published?'✓ Veröffentlicht. Deine Kundinnen sehen die Nachricht im News-Bereich.':'✓ Gespeichert und in der StoryApp ausgeblendet.');
   if(customerKey)loadCustomerNews();
  }catch(error){if(epoch===adminEpoch)setStatus('adminNewsStatus',error.message);}
  finally{if(epoch===adminEpoch){adminBusy=false;form.inert=false;$('saveAdminNews').disabled=false;}}
 });
 window.addEventListener('liora-session-changed',customerSessionChanged);
 window.addEventListener('liora-admin-session-changed',adminSessionChanged);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastCustomerRead>60000)loadCustomerNews();});
 window.addEventListener('storage',event=>{if(event.key===readKey()&&event.newValue===currentNews?.updated_at)setBadge(false);});
 window.addEventListener('beforeunload',event=>{if(adminActive&&adminDirty){event.preventDefault();event.returnValue='';}});
 customerSessionChanged();adminSessionChanged();
})();
