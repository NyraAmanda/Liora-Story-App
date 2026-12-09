(() => {
 'use strict';
 const form=document.getElementById('storyForm');if(!form||typeof requiredStoryInputs!=='function')return;
 const $=id=>document.getElementById(id),workspace=$('storyWorkspace'),output=workspace.querySelector('.output'),more=form.querySelector('.more-story-settings');
 const definitions=[
  {title:'Deine Story',ids:['slideCount','goal'],sections:[form.querySelector('.section'),...Array.from(more.children).filter(n=>n.tagName==='DETAILS'&&n.querySelector('#places'))]},
  {title:'Sprache & Zielgruppe',ids:['language','audience'],sections:Array.from(more.children).filter(n=>n.tagName==='DETAILS'&&(n.querySelector('#language')||n.querySelector('#audience')))},
  {title:'Avatar & Stil',ids:['avatar','colors','style','font'],sections:[...Array.from(more.children).filter(n=>n.tagName==='DETAILS'&&(n.querySelector('#avatar')||n.querySelector('input[name="expression"]'))),$('photoGenre')?.closest('.section')].filter(Boolean)},
  {title:'Bilder & Sticker',ids:['production','textMode'],sections:Array.from(more.children).filter(n=>n.tagName==='DETAILS'&&(n.querySelector('#interaction')||n.querySelector('#production')))},
  {title:'Dein Prompt',ids:[],sections:[]}
 ];
 let active=0;
 const nav=document.createElement('section');nav.id='storyStepNavigation';nav.className='story-step-navigation';nav.setAttribute('aria-label','Deine Story in fünf Schritten');
 const cards=document.createElement('nav');cards.className='story-step-cards';cards.setAttribute('aria-label','Eingabeschritte');
 const progress=document.createElement('progress');progress.id='storyProgress';progress.max=100;progress.setAttribute('aria-label','Ausgefüllte Pflichtangaben');
 const label=document.createElement('p');label.className='small';label.id='storyProgressLabel';progress.setAttribute('aria-describedby',label.id);
 const panels=definitions.map((def,index)=>{
  const panel=document.createElement('section');panel.className='story-step-panel';panel.id='storyStep'+index;
  for(const section of def.sections){panel.append(section);if(section.tagName==='DETAILS')section.open=true;}
  form.insertBefore(panel,more);
  const button=document.createElement('button');button.type='button';button.className='story-step-card';button.id='storyStepButton'+index;button.setAttribute('aria-controls',panel.id);button.addEventListener('click',()=>show(index));
  const number=document.createElement('span');number.className='step-number';number.textContent=String(index+1);const text=document.createElement('span');text.className='step-copy';const title=document.createElement('strong');title.textContent=def.title;const state=document.createElement('span');state.className='step-state';text.append(title,state);button.append(number,text);cards.append(button);panel.setAttribute('aria-labelledby',button.id);return {panel,button,state};
 });
 more.hidden=true;nav.append(cards);
 const shell=document.createElement('div');shell.className='director-story-shell';workspace.before(shell);shell.append(nav,workspace);workspace.classList.add('guided-story');
 const progressBox=document.createElement('div');progressBox.className='story-progress-box';const topline=document.createElement('div');topline.className='story-topline';const path=document.createElement('span');path.textContent='DEIN PERSÖNLICHER WEG';const stepCount=document.createElement('span');stepCount.id='storyStepCount';topline.append(path,stepCount);progressBox.append(topline,progress,label);form.prepend(progressBox);
 panels[4].panel.append(output);
 const pageState=()=>{shell.hidden=location.hash==='#avatars';};window.addEventListener('hashchange',pageState);pageState();
 const actions=form.querySelector('.actions');$('promptCreateControls').append(actions);const controls=document.createElement('div');controls.className='story-step-controls';
 const previous=document.createElement('button');previous.type='button';previous.className='btn ghost';previous.textContent='← Zurück';previous.addEventListener('click',()=>show(active-1));
 const next=document.createElement('button');next.type='button';next.className='btn secondary';next.textContent='Weiter →';next.addEventListener('click',()=>show(active+1));controls.append(previous,next);form.append(controls);
 const createButton=actions.querySelector('button[type="submit"]'),copyButton=$('copy');
 const buttonStateObserver=new MutationObserver(()=>update());
 for(const button of [createButton,copyButton])buttonStateObserver.observe(button,{attributes:true,attributeFilter:['disabled']});
 function requirements(){return requiredStoryInputs().map(item=>({...item,done:item.group?!!form.querySelector('input[name="'+item.group+'"]:checked'):!!item.field.value.trim()}));}
 function groupFor(item){if(item.group==='tone'||item.group==='address')return 1;return definitions.findIndex(def=>def.ids.includes(item.field.id));}
 function update(){
  const fields=requirements(),done=fields.filter(f=>f.done).length,percent=Math.round(done/fields.length*100);progress.value=percent;
  const copyReady=!copyButton.disabled;
  createButton.classList.toggle('is-next-action',done===fields.length&&!createButton.disabled&&!copyReady);
  copyButton.classList.toggle('is-next-action',copyReady);
  label.textContent=done+' von '+fields.length+' Pflichtangaben ausgefüllt'+(done===fields.length?' · Bereit für deinen Prompt.':' · Noch '+(fields.length-done)+' offen.');
  panels.forEach((entry,index)=>{const group=index===4?fields:fields.filter(f=>groupFor(f)===index);const missing=group.filter(f=>!f.done).length;entry.state.textContent=index===4?(missing?'Noch Angaben offen':'Bereit'):(missing?missing+' offen':'✓ Vollständig');entry.button.classList.toggle('is-complete',!missing);});
 }
 function show(index){
  active=Math.max(0,Math.min(index,panels.length-1));stepCount.textContent=(active+1)+' / '+panels.length;form.querySelector('.new-content-start').hidden=active!==0;panels.forEach((entry,i)=>{entry.panel.hidden=i!==active;entry.button.setAttribute('aria-current',i===active?'step':'false');});output.hidden=active!==4;actions.hidden=active!==4;previous.hidden=active===0;next.hidden=active===4;update();
 }
 $('startNewContent').addEventListener('click',()=>show(0));
 form.addEventListener('input',update);form.addEventListener('change',()=>queueMicrotask(update));form.addEventListener('reset',()=>queueMicrotask(()=>show(0)));
 document.addEventListener('change',event=>{if(event.target.name==='mode')update();});
 window.addEventListener('liora-story-missing',event=>{const field=event.detail.id?$(event.detail.id):form.querySelector('input[name="'+event.detail.group+'"]');const index=panels.findIndex(entry=>entry.panel.contains(field));if(index>=0)show(index);});
 // Profile selection changes which fields are required after its input events complete.
 $('avatarBubbles').addEventListener('click',()=>queueMicrotask(update));$('clearAvatarSelection').addEventListener('click',()=>queueMicrotask(update));
 $('selectedAvatarProfile').addEventListener('change',()=>queueMicrotask(update));
 window.addEventListener('liora-avatar-cast-changed',()=>queueMicrotask(update));
 $('floatingAvatar').addEventListener('click',()=>{$('storyAvatarPicker').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});const selected=$('avatarBubbles').querySelector('[aria-pressed="true"]');(selected||$('clearAvatarSelection')).focus({preventScroll:true});});
 nav.hidden=location.hash==='#avatars';show(0);
})();
