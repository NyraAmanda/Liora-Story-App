import { createClient } from 'npm:@supabase/supabase-js@2';
import { ApiError, createHandler } from './handler.mjs';
const url=Deno.env.get('SUPABASE_URL')!;
const serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anonKey=Deno.env.get('SUPABASE_ANON_KEY')!;
const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
const columns='id,name,description,personality,base_style,colors,image_style,font,preview,updated_at';
const table=()=>db.from('story_avatar_profiles');
const conflict=()=>new ApiError(409,'Das Profil wurde auf einem anderen Gerät geändert oder entfernt. Bitte neu laden.');
const repository={
 async list(owner:string){
  const {data,error}=await table().select(columns).eq('owner_email',owner).is('deleted_at',null).order('updated_at',{ascending:false});
  if(error)throw error;return data;
 },
 async save(owner:string,profile:Record<string,unknown>,expected:string){
  let query;
  if(profile.id){const {id,...changes}=profile;query=table().update(changes).eq('owner_email',owner).eq('id',id).eq('updated_at',expected).is('deleted_at',null);}
  else query=table().insert({...profile,owner_email:owner});
  const {data,error}=await query.select(columns).maybeSingle();
  if(error){if(error.code==='P0001'&&error.message==='STORY_AVATAR_PROFILE_LIMIT')throw new ApiError(409,'Maximal drei Avatarprofile pro Kundenzugang. Entferne zuerst ein vorhandenes Profil.');throw error;}if(!data)throw conflict();return data;
 },
 async remove(owner:string,id:string,expected:string){
  const {data,error}=await table().update({deleted_at:new Date().toISOString()}).eq('owner_email',owner).eq('id',id).eq('updated_at',expected).is('deleted_at',null).select('id').maybeSingle();
  if(error)throw error;if(!data)throw conflict();
 }
};
async function verifySession(token:string){
 const result=await fetch(url+'/functions/v1/generate-story-prompt',{
  method:'POST',headers:{'Content-Type':'application/json',apikey:anonKey},
  body:JSON.stringify({action:'check-access',token}),signal:AbortSignal.timeout(15000)
 });
 const data=await result.json().catch(()=>({}));
 if(!result.ok||data.success!==true){
  if(result.status===401||result.status===403)throw new ApiError(result.status,'Dein Zugang ist abgelaufen. Bitte erneut anmelden.');
  throw new ApiError(503,'Der Zugang konnte gerade nicht geprüft werden. Bitte erneut versuchen.');
 }
 return data;
}
Deno.serve(createHandler({verifySession,repository}));
