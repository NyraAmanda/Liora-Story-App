/* Profile data is kept in memory only. Supabase is the source of truth. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id),bridge=window.lioraProfileBridge;
 if(!bridge||!$('avatarManager'))return;
 const form=$('avatarProfileForm');
 const MAX_PROFILES=3;
 const mapping={name:'profileName',description:'profileDescription',personality:'profilePersonality',base_style:'profileBaseStyle',colors:'profileColors',image_style:'profileImageStyle',font:'profileFont'};
 const analysisPrompt='Hilf mir, einen wiederverwendbaren Basisstil für meine Avatar-Storys zu beschreiben. Bitte mich um 3–5 bisherige Story-Slides und warte auf die Bilder. Sind sie bereits hochgeladen, nutze sie direkt. Analysiere wiederkehrende Farben, Schriftwirkung, Text-Hierarchie, Abstände, Bildsprache und Stimmung. Bewahre meinen erkennbaren Stil. Erfinde keine Schriftnamen; kennzeichne Farbwerte als Schätzungen. Übernimm keine Personenidentitäten oder bisherigen Storytexte. Beschreibe keine fest vorgeschriebenen Collagen, Raster, Textmengen, dekorativen Textwirkungen, Outfits oder einzelnen Szenen; diese werden pro Story separat gewählt. Gib die fertige Basis-Stilbeschreibung in genau einer kopierbaren Textbox aus, ohne Überschrift innerhalb der Box. Erstelle keine Bilder.';
 let manualSettings=null;
 let profiles=[],editing=null,selected=null,preview='',dirty=false,busy=false,imageBusy=false,epoch=0,imageEpoch=0,loadEpoch=0,sessionId='';
 const session=()=>{const s=bridge.getSession();return s?s.email.toLowerCase()+':'+s.epoch:'';};
 const status=(id,text)=>{$(id).textContent=text;};
 const discard=()=>!dirty||window.confirm('Ungespeicherte Profiländerungen verwerfen?');
 for(const [source,target] of [['style','profileImageStyle'],['font','profileFont']]){
  for(const option of $(source).options)$(target).append(option.cloneNode(true));
 }
 const descriptionPrompt='Beschreibe meinen Avatar anhand des hochgeladenen Bildes in 3–4 kurzen Sätzen, insgesamt höchstens 500 Zeichen. Nenne nur sichtbare feste Merkmale: Gesichtsform, Augenfarbe, Hautmerkmale, Haarfarbe, Haarlänge und Haarstruktur. Lass Kleidung, Accessoires, Pose und Hintergrund weg. Erfinde keine Herkunft oder Persönlichkeit; kennzeichne unklare Merkmale vorsichtig. Fehlt das Bild, bitte mich zuerst um den Upload. Gib nur die Beschreibung in einer kopierbaren Textbox aus. Erstelle kein Bild.';
 $('avatarDescriptionPrompt').value=descriptionPrompt;
 $('copyAvatarDescriptionPrompt').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(descriptionPrompt);status('avatarDescriptionCopyStatus','✓ Kopiert. In ChatGPT einfügen, Avatarbild hochladen und die Beschreibung hier übernehmen.');}
  catch(error){const field=$('avatarDescriptionPrompt');field.closest('details').open=true;field.focus();field.select();status('avatarDescriptionCopyStatus','Bitte den angezeigten Beschreibungsprompt manuell kopieren.');}
 });
 $('profileStylePrompt').value=analysisPrompt;
 function showPage(page){
  const avatars=page==='avatars';
  $('avatarManager').hidden=!avatars;$('storyWorkspace').hidden=avatars;$('storyAvatarPicker').hidden=avatars;
  $('showStory').setAttribute('aria-current',avatars?'false':'page');$('showAvatars').setAttribute('aria-current',avatars?'page':'false');
 }
 function navigate(page){
  if(page!=='avatars'&&dirty&&!discard())return;
  if(page!=='avatars'&&dirty)resetEditor(editing);
  const hash=page==='avatars'?'#avatars':'#story';
  if(location.hash!==hash)location.hash=hash;else showPage(page);
 }
 $('showStory').addEventListener('click',()=>navigate('story'));
 $('showAvatars').addEventListener('click',()=>navigate('avatars'));
 window.addEventListener('hashchange',()=>showPage(location.hash==='#avatars'?'avatars':'story'));
 showPage(location.hash==='#avatars'?'avatars':'story');
 function readEditor(){return {...Object.fromEntries(Object.entries(mapping).map(([key,id])=>[key,$(id).value.trim()])),preview,...(editing?{id:editing.id}:{})};}
 function showPreview(){
  const image=$('profilePreview');image.hidden=!preview;
  if(preview)image.src=preview;else image.removeAttribute('src');
  $('removeProfilePreview').hidden=!preview;
 }
 function resetEditor(profile=null){
  imageEpoch++;imageBusy=false;editing=profile;preview=profile?.preview||'';dirty=false;
  for(const [key,id] of Object.entries(mapping)){
   const field=$(id),value=profile?.[key]||'';
   field.value=value;
   if(field.tagName==='SELECT'&&!field.value)field.selectedIndex=0;
  }
  $('profilePreviewFile').value='';showPreview();
  $('avatarEditorTitle').textContent=profile?'Avatar bearbeiten':'Avatar anlegen';
  $('useAvatarProfile').disabled=!profile;$('deleteAvatarProfile').hidden=!profile;
  status('avatarEditorStatus','');renderList();
 }
 function createBubble(profile,active,onClick){
  const button=document.createElement('button');button.type='button';button.className='avatar-bubble';
  button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',profile.name+' auswählen');
  const circle=document.createElement('span');circle.className='avatar-bubble-image';
  if(profile.preview){const image=document.createElement('img');image.src=profile.preview;image.alt='';circle.append(image);}
  else{circle.textContent=profile.name.trim().split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]).join('').toLocaleUpperCase('de');circle.className+=' avatar-initials';}
  const name=document.createElement('span');name.className='avatar-bubble-name';name.textContent=profile.name;
  button.append(circle,name);button.addEventListener('click',onClick);return button;
 }
 function renderList(){
  const container=$('avatarProfileList');container.replaceChildren();
  const full=profiles.length>=MAX_PROFILES;
  $('newAvatar').disabled=full;
  $('saveAvatarProfile').disabled=full&&!editing;
  status('avatarProfileCount',profiles.length+' von '+MAX_PROFILES+' Profilen'+(full?' · Entferne ein Profil, um ein neues anzulegen.':''));
  if(!profiles.length){container.textContent='Noch keine Avatarprofile gespeichert.';return;}
  for(const profile of profiles){
   container.append(createBubble(profile,editing?.id===profile.id,()=>{if(!busy&&discard())resetEditor(profile);}));
  }
 }
 function renderPicker(){
  const picker=$('selectedAvatarProfile');picker.replaceChildren(new Option('Eigene Einstellungen verwenden',''));
  for(const profile of profiles)picker.add(new Option(profile.name,profile.id));
  picker.value=selected?.id||'';
  const bubbles=$('avatarBubbles');bubbles.replaceChildren();
  for(const profile of profiles)bubbles.append(createBubble(profile,selected?.id===profile.id,()=>{if(!busy)selectProfile(profile);}));
  if(!profiles.length)bubbles.textContent='Lege deinen ersten Avatar unter „Meine Avatare & Basisstile“ an.';
  $('clearAvatarSelection').setAttribute('aria-pressed',String(!selected));
  const image=$('selectedAvatarPreview');image.hidden=!selected?.preview;
  if(selected?.preview)image.src=selected.preview;else image.removeAttribute('src');
  status('selectedAvatarInfo',selected?'Ausgewählt: '+selected.name+'. Die feste Grundlage kommt aus deinem Profil. Änderungen daran bitte beim Avatar speichern.':'Ohne ausgewähltes Avatarprofil kannst du deine Angaben unter „Mein Stil“ selbst ausfüllen.');
  bridge.setProfileMode?.(selected);
 }
 async function loadProfiles(){
  if(!sessionId)return;
  const request=++loadEpoch,currentEpoch=epoch;
  status('avatarManagerStatus','Deine Profile werden geladen …');status('avatarPickerStatus','Deine Profile werden geladen …');
  try{
   const data=await bridge.request('list');
   if(currentEpoch!==epoch||request!==loadEpoch)return;
   profiles=Array.isArray(data.profiles)?data.profiles:[];
   if(selected){
    const latest=profiles.find(profile=>profile.id===selected.id);
    if(!latest){clearSelection();}
    // Keep the current story settings unchanged until explicitly selected again.
   }
   renderList();renderPicker();
   status('avatarManagerStatus','Profile aus deinem Kundenzugang geladen.');status('avatarPickerStatus','');
  }catch(error){if(currentEpoch!==epoch||request!==loadEpoch)return;status('avatarManagerStatus',error.message);status('avatarPickerStatus',error.message);}
 }
 function selectProfile(profile){
  if(!selected)manualSettings=bridge.captureManualSettings?.()||null;
  selected=profile;bridge.apply(profile);renderPicker();status('avatarPickerStatus','Profil übernommen. Avatarbild bitte zusätzlich im Chat hochladen.');
 }
 function clearSelection(){
  selected=null;bridge.restoreManualSettings?.(manualSettings);manualSettings=null;bridge.invalidate();renderPicker();
 }
 $('clearAvatarSelection').addEventListener('click',()=>{if(!busy){clearSelection();status('avatarPickerStatus','Eigene Angaben aktiv. Deinen Basisstil kannst du unter „Mein Stil“ selbst ausfüllen.');}});
 $('editSelectedAvatarStyle').addEventListener('click',()=>{
  if(busy||!selected||!discard())return;
  resetEditor(profiles.find(profile=>profile.id===selected.id)||selected);navigate('avatars');
 });
 $('selectedAvatarProfile').addEventListener('change',()=>{
  if(busy){$('selectedAvatarProfile').value=selected?.id||'';return;}
  const profile=profiles.find(p=>p.id===$('selectedAvatarProfile').value);
  if(profile)selectProfile(profile);else clearSelection();
 });
 $('newAvatar').addEventListener('click',()=>{if(!busy&&profiles.length<MAX_PROFILES&&discard())resetEditor();});
 $('reloadAvatars').addEventListener('click',()=>{if(!busy&&discard()){resetEditor();loadProfiles();}});
 for(const event of ['input','change'])form.addEventListener(event,()=>{dirty=true;$('useAvatarProfile').disabled=true;});
 $('removeProfilePreview').addEventListener('click',()=>{if(busy)return;imageEpoch++;imageBusy=false;preview='';$('profilePreviewFile').value='';dirty=true;showPreview();$('useAvatarProfile').disabled=true;});
 $('profilePreviewFile').addEventListener('change',async()=>{
  const file=$('profilePreviewFile').files[0];if(!file)return;
  const currentImage=++imageEpoch,currentEpoch=epoch;imageBusy=true;
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw new Error('Bitte PNG, JPEG oder WebP bis 12 MB wählen.');
   const objectUrl=URL.createObjectURL(file);
   try{
    const image=new Image();image.src=objectUrl;await image.decode();
    if(!image.naturalWidth||!image.naturalHeight)throw new Error('Dieses Bild konnte nicht gelesen werden.');
    const canvas=document.createElement('canvas');canvas.width=320;canvas.height=320;
    const side=Math.min(image.naturalWidth,image.naturalHeight);
    canvas.getContext('2d').drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,320,320);
    const data=canvas.toDataURL('image/webp',.8);
    if(data.length>150000)throw new Error('Die Vorschau ist zu gross. Bitte ein kleineres Bild wählen.');
    if(currentEpoch!==epoch||currentImage!==imageEpoch)return;
    preview=data;dirty=true;showPreview();status('avatarEditorStatus','Vorschau vorbereitet. Erst „Profil speichern“ lädt sie in dein Profil hoch.');
   }finally{URL.revokeObjectURL(objectUrl);}
  }catch(error){if(currentEpoch===epoch&&currentImage===imageEpoch)status('avatarEditorStatus',error.message);}
  finally{if(currentImage===imageEpoch)imageBusy=false;}
 });
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  if(!editing&&profiles.length>=MAX_PROFILES){status('avatarEditorStatus','Maximal drei Avatarprofile pro Kundenzugang. Entferne zuerst ein vorhandenes Profil.');return;}
  if(imageBusy){status('avatarEditorStatus','Das Vorschaubild wird noch vorbereitet. Bitte kurz warten.');return;}
  if(!form.reportValidity())return;
  const currentEpoch=epoch,profile=readEditor(),expectedUpdatedAt=editing?.updated_at;
  busy=true;form.inert=true;status('avatarEditorStatus','Profil wird gespeichert …');
  try{
   const data=await bridge.request('save',{profile,expectedUpdatedAt});
   if(currentEpoch!==epoch)return;
   profiles=[data.profile,...profiles.filter(p=>p.id!==data.profile.id)];
   if(selected?.id===data.profile.id){selected=data.profile;bridge.apply(selected);}
   resetEditor(data.profile);renderPicker();status('avatarEditorStatus','✓ Profil in deinem Kundenzugang gespeichert. Auf anderen Geräten über „Neu laden“ abrufen.');
  }catch(error){if(currentEpoch===epoch)status('avatarEditorStatus',error.message);}
  finally{if(currentEpoch===epoch){busy=false;form.inert=false;}}
 });
 $('useAvatarProfile').addEventListener('click',()=>{if(!busy&&editing&&!dirty){selectProfile(editing);navigate('story');}});
 $('deleteAvatarProfile').addEventListener('click',async()=>{
  if(busy||!editing)return;
  if(!window.confirm('Profil „'+editing.name+'“ aus deiner Auswahl entfernen? Bereits erstellte Storys bleiben erhalten.'))return;
  const currentEpoch=epoch,profile=editing;busy=true;form.inert=true;
  try{
   await bridge.request('delete',{id:profile.id,expectedUpdatedAt:profile.updated_at});
   if(currentEpoch!==epoch)return;
   profiles=profiles.filter(p=>p.id!==profile.id);if(selected?.id===profile.id)clearSelection();
   resetEditor();renderPicker();status('avatarEditorStatus','Profil entfernt.');
  }catch(error){if(currentEpoch===epoch)status('avatarEditorStatus',error.message);}
  finally{if(currentEpoch===epoch){busy=false;form.inert=false;}}
 });
 $('copyProfileStylePrompt').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(analysisPrompt);status('profileStyleCopyStatus','✓ Kopiert. In ChatGPT einfügen und deine bisherigen Story-Slides hochladen.');}
  catch{const field=$('profileStylePrompt');field.closest('details').open=true;field.focus();field.select();status('profileStyleCopyStatus','Bitte den angezeigten Analyse-Prompt manuell kopieren.');}
 });
 function onSession(){
  const next=session();if(next===sessionId)return;
  if(selected)bridge.clearApplied?.();
  sessionId=next;epoch++;loadEpoch++;profiles=[];selected=null;manualSettings=null;busy=false;form.inert=false;resetEditor();renderPicker();
  status('avatarManagerStatus','');status('avatarPickerStatus','');status('profileStyleCopyStatus','');status('avatarDescriptionCopyStatus','');
  if(sessionId)loadProfiles();
 }
 window.lioraAvatarProfiles={reapplyBasis:()=>{if(selected)bridge.apply(selected);},hasSelectedProfile:()=>!!selected&&sessionId===session(),getPromptContext:()=>selected&&sessionId===session()?'GESPEICHERTE FIGUR: '+selected.name+'\nFeste Merkmale: '+selected.description+'\nPersönlichkeit (bei Mimik, Gestik und Sprache berücksichtigen): '+selected.personality+'\nDas Vorschaubild aus der StoryApp wurde NICHT an diesen Chat übertragen. Fordere das Avatar-Referenzbild im Chat an und warte auf den Upload. Nutze die hier beschriebene Persönlichkeit; stelle sie nicht durch einen neutralen Standardcharakter zurück.':''};
 window.addEventListener('liora-session-changed',onSession);
 window.addEventListener('beforeunload',event=>{if(dirty&&sessionId){event.preventDefault();event.returnValue='';}});
 resetEditor();onSession();
})();
