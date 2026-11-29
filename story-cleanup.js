/* Progressive disclosure: keep one primary control for each choice. */
(() => {
 'use strict';
 const form=document.getElementById('storyForm');if(!form)return;
 const $=id=>document.getElementById(id);
 function extra(id,title,nodes){
  const present=nodes.filter(Boolean);if(!present.length)return;
  const details=document.createElement('details');details.id=id;details.className='extra-fields';
  const summary=document.createElement('summary');summary.textContent=title;details.append(summary);present[0].before(details);present.forEach(node=>details.append(node));return details;
 }
 function fieldParts(id){
  const field=$(id);if(!field)return [];
  const label=form.querySelector('label[for="'+id+'"]');
  const preset=$(id+'Preset')||field.parentElement.querySelector('select.preset');
  const voice=field.nextElementSibling?.classList.contains('voice-controls')?field.nextElementSibling:null;
  return [label,preset,field,voice].filter(Boolean);
 }
 extra('languageExtras','Sprache genauer beschreiben (optional)',fieldParts('language'));
 extra('audienceExtras','Zielgruppe genauer beschreiben (optional)',[...fieldParts('audience'),...fieldParts('need')]);
 const avatar=$('avatar'),voice=avatar.nextElementSibling?.classList.contains('voice-controls')?avatar.nextElementSibling:null;
 extra('avatarDetails','Eigene Bildwünsche ergänzen (optional)',[avatar,voice]);
 extra('avatarUploadDetails','Hinweise zu Avatar & Outfit',[$('avatarReferenceHelp')]);
 const scenes=$('places').closest('details.story-settings');if(scenes)scenes.open=false;
 const expression=form.querySelector('input[name="expression"]')?.closest('details.story-settings');if(expression)expression.open=false;
 // The field shows the chosen example and remains editable; do not repeat it in a second visible select.
 for(const preset of form.querySelectorAll('select.preset')){
  if(preset.id==='avatarPreset')continue;
  const details=extra(preset.id+'Examples','Beispiele ansehen',[preset]);
  if(details)preset.addEventListener('change',()=>{details.open=false;preset.value='';});
 }
 // Context-only controls stay accessible but no longer dominate the picture-output step.
 const label=form.querySelector('label[for="slideNumbers"]'),numbers=$('slideNumbers'),safety=numbers.nextElementSibling;
 extra('imageLabelExtras','Slide-Nummern & Sicherheitszonen',[label,numbers,safety]);
})();
