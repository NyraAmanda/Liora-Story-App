(() => {
 'use strict';
 const $=id=>document.getElementById(id),bridge=window.lioraNewsBridge;
 if(!bridge||!$('storyNews'))return;
 let customerKey='',customerEpoch=0,currentNews=null,readEpoch=0,lastCustomerRead=0;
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
 function renderList(items){
  const list=$('storyNewsList');list.replaceChildren();$('storyNewsArticle').hidden=true;
  for(const news of items){
   const article=document.createElement('article');article.className='news-item';
   const title=document.createElement('h3');title.textContent=news.title;
   const time=document.createElement('time');time.className='small';time.dateTime=news.updated_at;
   time.textContent=new Intl.DateTimeFormat('de-CH',{dateStyle:'medium',timeZone:'Europe/Zurich'}).format(new Date(news.created_at||news.updated_at));
   const body=document.createElement('p');body.className='story-news-body';body.textContent=news.body;
   article.append(title,time,body);
   try{const url=new URL(news.link_url);if(url.protocol==='https:'&&!url.username&&!url.password){const link=document.createElement('a');link.className='btn secondary';link.href=url.href;link.textContent=news.link_label||'Mehr erfahren';link.target='_blank';link.rel='noopener noreferrer';article.append(link);}}catch(e){}
   list.append(article);
  }
 }
 async function loadCustomerNews(){
  if(!customerKey)return;
  const epoch=customerEpoch,request=++readEpoch;lastCustomerRead=Date.now();
  try{
   const data=await bridge.request('read');
   if(epoch!==customerEpoch||request!==readEpoch)return;
   renderNews(data.news);renderList(data.items || (data.news?[data.news]:[]));
  }catch(error){if(epoch===customerEpoch&&request===readEpoch)setStatus('storyNewsStatus','Die News konnten gerade nicht geladen werden. Tippe oben auf „News“, um es erneut zu versuchen.');}
 }
 $('newsJump').addEventListener('click',async event=>{
  event.preventDefault();
  $('storyNews').open=true;
  $('storyNewsHeading').focus({preventScroll:true});
  $('storyNews').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  await loadCustomerNews();markRead();
 });
 $('storyNews').addEventListener('toggle',()=>{if($('storyNews').open)markRead();});
 function customerSessionChanged(){
  const session=bridge.getCustomer(),next=session?session.email.toLowerCase()+':'+session.epoch:'';
  if(next===customerKey)return;
  customerKey=next;customerEpoch++;readEpoch++;renderNews(null);renderList([]);
  if(customerKey){setStatus('storyNewsStatus','Neuigkeiten werden geladen …');loadCustomerNews();}
 }
 window.addEventListener('liora-session-changed',customerSessionChanged);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastCustomerRead>60000)loadCustomerNews();});
 window.addEventListener('storage',event=>{if(event.key===readKey()&&event.newValue===currentNews?.updated_at)setBadge(false);});
 customerSessionChanged();
})();
