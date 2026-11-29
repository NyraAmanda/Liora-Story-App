import { createClient } from 'npm:@supabase/supabase-js@2';
import { NewsError, createNewsHandler } from './handler.mjs';
const url=Deno.env.get('SUPABASE_URL')!;
const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
const columns='id,title,body,link_url,link_label,published,created_at,updated_at';
const repository={
 async read(admin:boolean){
  let query=db.from('story_app_news_posts').select(columns).is('deleted_at',null).order('created_at',{ascending:false}).order('id',{ascending:false});
  if(!admin)query=query.eq('published',true);
  const {data,error}=await query;if(error)throw error;return data;
 },
 async save(news:Record<string,unknown>,expected:string|null,id:number|null){
  const table=db.from('story_app_news_posts');
  const query=id!==null?table.update(news).eq('id',id).eq('updated_at',expected).is('deleted_at',null):table.insert(news);
  const {data,error}=await query.select(columns).maybeSingle();
  if(error?.code==='23505'||(!error&&!data))throw new NewsError(409,'Die News wurden inzwischen geändert oder gelöscht. Bitte die Liste aktualisieren.');
  if(error)throw error;return data;
 },
 async remove(id:number,expected:string){
  const {data,error}=await db.from('story_app_news_posts').update({published:false,deleted_at:new Date().toISOString()}).eq('id',id).eq('updated_at',expected).is('deleted_at',null).select('id').maybeSingle();
  if(error)throw error;if(!data)throw new NewsError(409,'Die News wurden inzwischen geändert oder gelöscht. Bitte die Liste aktualisieren.');
 }
};
async function verifySession(token:string){
 const response=await fetch(url+'/functions/v1/generate-story-prompt',{
  method:'POST',headers:{'Content-Type':'application/json',apikey:Deno.env.get('SUPABASE_ANON_KEY')!},
  body:JSON.stringify({action:'check-access',token}),signal:AbortSignal.timeout(15000)
 });
 const data=await response.json().catch(()=>({}));
 if(!response.ok||data.success!==true)throw new NewsError(response.status===401||response.status===403?response.status:503,'Der Zugang konnte nicht geprüft werden. Bitte erneut versuchen.');
 return data;
}
Deno.serve(createNewsHandler({verifySession,repository}));
