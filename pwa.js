/* Installation is independent of customer/admin authentication. */
(() => {
 'use strict';
 const panel=document.getElementById('installPanel');
 const help=document.getElementById('installHelp');
 const button=document.getElementById('installApp');
 const status=document.getElementById('installStatus');
 if(!panel||!help||!button||!status)return;
 let pendingPrompt=null;
 const standalone=window.matchMedia('(display-mode: standalone)');
 const installed=()=>standalone.matches||navigator.standalone===true;
 function refresh(){panel.hidden=installed();button.hidden=!pendingPrompt||installed();}
 refresh();
 standalone.addEventListener?.('change',refresh);
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();pendingPrompt=event;refresh();
 });
 window.addEventListener('appinstalled',()=>{
  pendingPrompt=null;status.textContent='LIORA wurde installiert. Öffne die App über ihr neues Symbol.';
  button.hidden=true; // The browser page can stay open; hide once running standalone.
 });
 button.addEventListener('click',async()=>{
  if(!pendingPrompt)return;
  const prompt=pendingPrompt;pendingPrompt=null;button.disabled=true;
  try{
   await prompt.prompt();
   const choice=await prompt.userChoice;
   status.textContent=choice.outcome==='accepted'
    ?'Installation bestätigt. Du kannst LIORA künftig über ihr App-Symbol öffnen.'
    :'Installation abgebrochen. Du kannst LIORA weiter im Browser nutzen oder später über das Browsermenü installieren.';
  }catch(error){
   status.textContent='Die Installation konnte nicht geöffnet werden. Nutze die Anleitung für dein Gerät unten.';
  }finally{button.disabled=false;refresh();}
 });
 if('serviceWorker' in navigator&&window.isSecureContext){
  window.addEventListener('load',()=>{
   navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{
    status.textContent='Die App-Einrichtung ist gerade nicht verfügbar. Du kannst die StoryApp weiter im Browser verwenden.';
   });
  });
 }
})();
