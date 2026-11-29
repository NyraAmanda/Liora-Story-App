import { createClient } from 'npm:@supabase/supabase-js@2';
import { NewsError, createNewsHandler } from './handler.mjs';
const url=Deno.env.get('SUPABASE_URL')!;
const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
const columns='title,body,link_url,link_label,published,updated_at';
const repository={
 async read(admin:boolean){
  let query=db.from('story_app_news').select(columns).eq('id',1);
  if(!admin)query=query.eq('published',true);
  const {data,error}=await query.maybeSingle();if(error)throw error;return data;
 },
 async save(news:Record<string,unknown>,expected:string|null){
  const table=db.from('story_app_news');
  const query=expected?table.update(news).eq('id',1).eq('updated_at',expected):table.insert({...news,id:1});
  const {data,error}=await query.select(columns).maybeSingle();
  if(error?.code==='23505'||(!error&&!data))throw new NewsError(409,'Die News wurden inzwischen geändert. Bitte neu laden.');
  if(error)throw error;return data;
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
