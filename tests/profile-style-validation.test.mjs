import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const script=fs.readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const start=script.indexOf('function requiredStoryInputs(){');const fn=script.slice(start,script.indexOf('\n}',start)+2);
function required(active){const context={storyRequiredFields:{colors:'Farben',style:'Bildstil',font:'Schrift',avatar:'Motiv',language:'Sprache'},window:{lioraAvatarProfiles:{hasSelectedProfile:()=>active}},document:{getElementById:id=>({id})},$:()=>({})};vm.createContext(context);vm.runInContext(fn,context);return context.requiredStoryInputs().map(x=>x.field.id).filter(Boolean);}
test('selected profile never requires filling hidden manual basis fields',()=>{assert.deepEqual(Array.from(required(true)),['avatar','language']);});
test('manual basis remains required without a selected profile',()=>{assert.deepEqual(Array.from(required(false)),['colors','style','font','avatar','language']);});
