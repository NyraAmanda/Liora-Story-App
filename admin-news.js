(() => {
 'use strict';
 const $=id=>document.getElementById(id),base='https://miipmstfeyfusbtebbkj.supabase.co',key='sb_publishable_NIPIGps0iCV2g7DFkeFrgw_te9lJ7cf';
 let token='',items=[],selected=null,busy=false,dirty=false,ready=false;
 const form=$('adminNewsForm'),status=text=>{$('adminNewsStatus').textContent=text;};
 async function request(action,body={}){
  const res=await fetch(base+'/functions/v1/'+(action==='check-access'?'generate-story-prompt':'story-news'),{method:'POST',headers:{'Content-Type':'application/json',apikey:key},body:JSON.stringify({...body,action,token}),signal:AbortSignal.timeout(30000)});
  const data=await res.json().catch(()=>({}));if(!res.ok||!data.success)throw new Error(data.error||'Der Zugriff ist gerade nicht möglich. Bitte erneut versuchen.');return data;
 }
 function lock(value){busy=value;form.inert=value;$('newAdminNews').disabled=value;$('adminNewsList').inert=value;$('saveAdminNews').disabled=value||!ready;$('deleteAdminNews').disabled=value||!selected;}
 function discard(){return !dirty||window.confirm('Ungespeicherte Änderungen verwerfen?');}
 function edit(news){
  selected=news;dirty=false;$('adminNewsHeading').value=news?.title||'';$('adminNewsBody').value=news?.body||'';$('adminNewsLink').value=news?.link_url||'';$('adminNewsLinkLabel').value=news?.link_label||'';$('adminNewsPublished').checked=news?news.published:true;
  $('adminNewsTitle').textContent=news?'Nachricht bearbeiten':'Neue Nachricht';lock(false);
 }
 function render(){
  const list=$('adminNewsList');list.replaceChildren();
  if(!items.length){const p=document.createElement('p');p.textContent='Noch keine News vorhanden.';list.append(p);}
  for(const news of items){const article=document.createElement('article');article.className='news-item';const title=document.createElement('h3');title.textContent=news.title;const note=document.createElement('p');note.textContent=(news.published?'Veröffentlicht':'Ausgeblendet')+' · '+new Intl.DateTimeFormat('de-CH',{dateStyle:'medium',timeZone:'Europe/Zurich'}).format(new Date(news.created_at||news.updated_at));const button=document.createElement('button');button.type='button';button.className='btn secondary';button.textContent='Bearbeiten';button.setAttribute('aria-label',news.title+' bearbeiten');button.addEventListener('click',()=>{if(!busy&&discard()){edit(news);status('Nachricht geladen.');$('adminNewsHeading').focus();}});article.append(title,note,button);list.append(article);}
 }
 async function refresh(){const data=await request('read');items=data.items||[];render();}
 $('newAdminNews').addEventListener('click',()=>{if(!busy&&discard()){edit(null);status('Neue News anlegen.');$('adminNewsHeading').focus();}});
 $('reloadAdminNews').addEventListener('click',async()=>{if(busy||!discard())return;lock(true);try{await refresh();edit(null);status('Liste aktualisiert.');}catch(e){status(e.message);}finally{lock(false);}});
 form.addEventListener('input',()=>{dirty=true;});form.addEventListener('change',()=>{dirty=true;});
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!ready||busy||!form.reportValidity())return;
  const news={title:$('adminNewsHeading').value.trim(),body:$('adminNewsBody').value.trim(),link_url:$('adminNewsLink').value.trim(),link_label:$('adminNewsLinkLabel').value.trim(),published:$('adminNewsPublished').checked};
  if(news.link_url){try{const u=new URL(news.link_url);if(u.protocol!=='https:'||u.username||u.password)throw Error();}catch(e){status('Bitte einen HTTPS-Link ohne Zugangsdaten eingeben.');return;}}
  lock(true);status('News werden gespeichert …');
  try{const data=await request('save',{id:selected?.id??null,expectedUpdatedAt:selected?.updated_at??null,news});selected=data.news;dirty=false;let message=data.news.published?'✓ News veröffentlicht.':'✓ News gespeichert und ausgeblendet.';try{await refresh();}catch(e){message+=' Die Liste konnte nicht aktualisiert werden. Bitte erneut laden.';}status(message);}catch(e){status(e.message);}finally{lock(false);}
 });
 $('deleteAdminNews').addEventListener('click',async()=>{
  if(!ready||busy||!selected||!window.confirm('„'+selected.title+'“ wirklich löschen? Die Nachricht wird aus der App und der News-Liste entfernt.'))return;
  lock(true);try{await request('delete',{id:selected.id,expectedUpdatedAt:selected.updated_at});items=items.filter(item=>item.id!==selected.id);render();edit(null);status('✓ News gelöscht.');}catch(e){status(e.message);}finally{lock(false);}
 });
 window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
 (async()=>{try{token=sessionStorage.getItem('liora-story-admin-session-v2')||'';if(!token)throw Error('Bitte zuerst im Adminbereich anmelden.');const access=await request('check-access');if(access.role!=='admin')throw Error('Nur für die Administratorin.');ready=true;$('newsAuthStatus').textContent='';$('newsAdminWorkspace').hidden=false;lock(true);await refresh();edit(null);status('Wähle eine Nachricht oder lege neue News an.');}catch(e){$('newsAuthStatus').textContent=e.message;}finally{lock(false);}})();
})();
