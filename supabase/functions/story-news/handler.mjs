export class NewsError extends Error{constructor(status,message){super(message);this.status=status;}}
export function validateNews(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new NewsError(400,'Nachricht fehlt.');
 const result={};
 for(const [key,max] of Object.entries({title:160,body:6000,link_url:2048,link_label:80})){
  const value=input[key]??'';
  if(typeof value!=='string'||value.length>max)throw new NewsError(400,'Ungültiges Feld: '+key);
  result[key]=value.trim();
 }
 if(!result.title||!result.body)throw new NewsError(400,'Bitte Überschrift und Nachricht ausfüllen.');
 if(typeof input.published!=='boolean')throw new NewsError(400,'Sichtbarkeit fehlt.');
 result.published=input.published;
 if(result.link_url){
  let url;try{url=new URL(result.link_url);}catch{throw new NewsError(400,'Bitte einen vollständigen HTTPS-Link eingeben.');}
  if(url.protocol!=='https:'||url.username||url.password)throw new NewsError(400,'Bitte einen HTTPS-Link ohne Zugangsdaten verwenden.');
 }
 return result;
}
export function createNewsHandler({verifySession,repository}){
 return async request=>{
  const origin=request.headers.get('origin');
  const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
  if(origin==='https://nyraamanda.github.io')Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type, apikey','Access-Control-Allow-Methods':'POST, OPTIONS'});
  const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
  if(origin&&origin!=='https://nyraamanda.github.io')return reply(403,{success:false,error:'Ursprung nicht erlaubt.'});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return reply(405,{success:false,error:'Nur POST erlaubt.'});
  try{
   const text=await request.text();if(new TextEncoder().encode(text).length>40000)throw new NewsError(413,'Nachricht zu gross.');
   let body;try{body=JSON.parse(text);}catch{throw new NewsError(400,'Ungültige Anfrage.');}
   if(!body||typeof body.token!=='string'||!body.token||body.token.length>8192)throw new NewsError(401,'Bitte anmelden.');
   const session=await verifySession(body.token);
   if(!['customer','admin'].includes(session?.role))throw new NewsError(403,'Kein Zugriff.');
   if(body.action==='read'){const result=await repository.read(session.role==='admin');const items=Array.isArray(result)?result:result?[result]:[];return reply(200,{success:true,news:items.reduce((latest,item)=>!latest||item.updated_at>latest.updated_at?item:latest,null),items});}
   if(!['save','delete'].includes(body.action))throw new NewsError(400,'Unbekannte Aktion.');
   if(session.role!=='admin')throw new NewsError(403,'Nur die Administratorin darf News ändern.');
   const id=body.id??null;
   if(id!==null&&(!Number.isSafeInteger(id)||id<1))throw new NewsError(400,'Ungültige News-ID.');
   if((id!==null||body.action==='delete')&&!body.expectedUpdatedAt)throw new NewsError(400,'Version fehlt. Bitte neu laden.');
   if(body.expectedUpdatedAt!==null&&body.expectedUpdatedAt!==undefined&&(typeof body.expectedUpdatedAt!=='string'||!Number.isFinite(Date.parse(body.expectedUpdatedAt))))throw new NewsError(400,'Ungültige Version. Bitte neu laden.');
   if(body.action==='delete'){if(id===null)throw new NewsError(400,'News-ID fehlt.');await repository.remove(id,body.expectedUpdatedAt);return reply(200,{success:true});}
   const news=validateNews(body.news);
   return reply(200,{success:true,news:await repository.save(news,body.expectedUpdatedAt||null,id)});
  }catch(error){
   const status=error instanceof NewsError?error.status:500;
   return reply(status,{success:false,error:status===500?'News konnten gerade nicht geladen oder gespeichert werden.':error.message});
  }
 };
}
