const allowedOrigins=new Set(['https://nyraamanda.github.io']);
const fields={name:80,description:4000,personality:2000,base_style:10000,colors:600,image_style:200,font:1000};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
export function cleanProfile(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new ApiError(400,'Avatarprofil fehlt.');
 const profile={};
 for(const [key,max] of Object.entries(fields)){
  const value=input[key]??'';
  if(typeof value!=='string'||value.length>max)throw new ApiError(400,'Ungültiges Feld: '+key);
  profile[key]=value.trim();
 }
 if(!profile.name)throw new ApiError(400,'Bitte einen Namen angeben.');
 if(input.id!==undefined){if(typeof input.id!=='string'||!uuid.test(input.id))throw new ApiError(400,'Ungültige Profil-ID.');profile.id=input.id;}
 profile.preview=input.preview??'';
 if(typeof profile.preview!=='string'||profile.preview.length>150000)throw new ApiError(400,'Das Vorschaubild ist zu gross.');
 if(profile.preview){
  const match=profile.preview.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if(!match)throw new ApiError(400,'Nur PNG-, JPEG- oder WebP-Vorschaubilder sind erlaubt.');
  let data;try{data=atob(match[2]);}catch{throw new ApiError(400,'Ungültiges Bild.');}
  const valid=match[1]==='png'?data.startsWith('\x89PNG\r\n\x1a\n'):match[1]==='jpeg'?data.startsWith('\xff\xd8\xff'):data.startsWith('RIFF')&&data.slice(8,12)==='WEBP';
  if(!valid)throw new ApiError(400,'Bildformat stimmt nicht mit dem Inhalt überein.');
 }
 return profile; // All other keys, especially ownership, are discarded.
}
export function createHandler({verifySession,repository}){
 return async request=>{
  const origin=request.headers.get('origin');
  const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
  if(origin&&allowedOrigins.has(origin))Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type, apikey','Access-Control-Allow-Methods':'POST, OPTIONS'});
  const response=(status,data)=>new Response(JSON.stringify(data),{status,headers});
  if(origin&&!allowedOrigins.has(origin))return response(403,{success:false,error:'Ursprung nicht erlaubt.'});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return response(405,{success:false,error:'Nur POST ist erlaubt.'});
  try{
   const text=await request.text();
   if(new TextEncoder().encode(text).length>200000)throw new ApiError(413,'Profil ist zu gross.');
   let body;try{body=JSON.parse(text);}catch{throw new ApiError(400,'Ungültige Anfrage.');}
   if(!body||typeof body!=='object'||typeof body.token!=='string'||!body.token||body.token.length>8192)throw new ApiError(401,'Bitte erneut anmelden.');
   const session=await verifySession(body.token);
   if(session?.role!=='customer'||typeof session.email!=='string'||!session.email.includes('@'))throw new ApiError(403,'Kein Kundenzugang.');
   const owner=session.email.trim().toLowerCase();
   if(body.action==='list')return response(200,{success:true,profiles:await repository.list(owner)});
   if(body.action==='save'){
    const profile=cleanProfile(body.profile);
    if(profile.id&&!(typeof body.expectedUpdatedAt==='string'&&Number.isFinite(Date.parse(body.expectedUpdatedAt))))throw new ApiError(400,'Profilversion fehlt. Bitte neu laden.');
    return response(200,{success:true,profile:await repository.save(owner,profile,body.expectedUpdatedAt)});
   }
   if(body.action==='delete'){
    if(!uuid.test(body.id||'')||typeof body.expectedUpdatedAt!=='string'||!Number.isFinite(Date.parse(body.expectedUpdatedAt)))throw new ApiError(400,'Profilversion fehlt. Bitte neu laden.');
    await repository.remove(owner,body.id,body.expectedUpdatedAt);return response(200,{success:true});
   }
   throw new ApiError(400,'Unbekannte Aktion.');
  }catch(error){
   const status=error instanceof ApiError?error.status:500;
   return response(status,{success:false,error:status===500?'Speichern gerade nicht möglich. Bitte erneut versuchen.':error.message});
  }
 };
}
