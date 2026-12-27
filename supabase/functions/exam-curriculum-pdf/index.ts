import {createClient} from 'npm:@supabase/supabase-js@2';
const sources:Record<string,string>={
  "lc-arabic": "https://curriculumonline.ie/getmedia/5244872c-9437-476e-879a-eff40a41795c/SCSEC05_Arabic_Syllabus_English.pdf",
  "lc-geography": "https://curriculumonline.ie/getmedia/9da21be1-3f99-4f50-88ee-ba7ce6638e1a/SCSEC17_Geography_syllabus_eng.pdf",
  "lc-construction-technology": "https://curriculumonline.ie/getmedia/01cd4efc-abf5-4adb-b3da-2b85b4be3611/SCSEC11_Construction_syllabus_Eng.pdf",
  "lc-engineering": "https://curriculumonline.ie/getmedia/a2934262-1866-46d6-a156-bbfb629f6306/SCSEC13_Engineering_syllabus_Eng.pdf",
  "lc-physical-education": "https://curriculumonline.ie/getmedia/41817053-8f40-4365-8893-dba1a68508f3/LCPE_Specification_en.pdf",
  "lc-japanese": "https://curriculumonline.ie/getmedia/6aaec8af-748f-4cdf-9e72-e0348297e42f/SCSEC23_Japanese_Syllabus_eng.pdf",
  "lc-ancient-greek": "https://curriculumonline.ie/getmedia/ea4356e5-c4da-4fc3-958d-257552d72f15/SCSEC03_Ancient-Greek_Syllabus_English.pdf",
  "lc-latin": "https://curriculumonline.ie/getmedia/632b5943-aa68-4758-b2b8-d6390a6636de/SCSEC24_Latin_syllabus_Eng.pdf",
  "lc-accounting": "https://curriculumonline.ie/getmedia/1cc50fb4-90da-428c-83d4-df53c8f49dd9/SCSEC01_Accounting_syllabus_English.pdf",
  "lc-physics": "https://curriculumonline.ie/getmedia/fe400d39-9ea0-46ee-927b-ce570bddad76/SCSEC27_Physics_syllabus_eng.pdf",
  "lc-biology": "https://curriculumonline.ie/getmedia/0cc3a7ac-fd8c-4612-8e4d-81cd82482abc/SCSEC07_Biology_Syllabus_Eng.pdf",
  "lc-business": "https://www.curriculumonline.ie/getmedia/dfd94b38-bff4-410d-8691-c91af2c295a9/SCSEC08_Business_syllabus_Eng.pdf",
  "lc-chemistry": "https://curriculumonline.ie/getmedia/6d84db0b-b512-48c2-a4ac-7d23f6396c98/SCSEC09_Chemistry_syllabus_Eng.pdf",
  "jc-science": "https://www.curriculumonline.ie/getmedia/f668d804-6283-4d4a-84ab-c71e5b37d198/Specification-for-Junior-Cycle-Science.pdf",
  "jc-business": "https://www.curriculumonline.ie/getmedia/a00357e9-fa82-4f60-99f7-adae882eeb67/FINAL-NCCA-Specification-for-Jr-Cycle-Business-Studies-v5.pdf",
  "jc-music": "https://curriculumonline.ie/getmedia/67981d9d-8b9d-44c9-8518-fa168c95163c/16226-NCCA-Specification-for-Junior-Cycle-Music_v3.pdf",
  "jc-modern-foreign-languages": "https://www.curriculumonline.ie/getmedia/bbb30195-a78a-4d66-9b80-04af66349905/JCMFLspec.pdf"
};
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(status:number,message:string)=>new Response(JSON.stringify({error:message}),{status,headers:{...headers,'Content-Type':'application/json'}});
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return reply(405,'Use POST.');
 try{
  const authorization=req.headers.get('Authorization')??'';
  const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await client.auth.getUser();if(error||!data.user)return reply(401,'Sign in to load specifications.');
  const raw=await req.text();if(raw.length>1024)return reply(413,'Request too large.');
  const {id}=JSON.parse(raw);
  if(typeof id!=='string'||!Object.hasOwn(sources,id))return reply(404,'No verified specification for this exam.');
  // Fixed, reviewed official PDF sources only; never fetch a user-provided URL or follow redirects.
  let url=sources[id]!;
  const signal=AbortSignal.timeout(25000);
  let response=await fetch(url,{signal,redirect:'manual'});
  if(response.status>=300&&response.status<400){
   const location=response.headers.get('location');if(!location)return reply(502,'Official PDF unavailable.');
   const next=new URL(location,url),original=new URL(url);
   if(next.protocol!=='https:'||!['curriculumonline.ie','www.curriculumonline.ie'].includes(next.hostname)||next.pathname!==original.pathname||next.search||next.username||next.password)return reply(502,'Unexpected curriculum redirect.');
   await response.body?.cancel();url=next.href;response=await fetch(url,{signal,redirect:'error'});
  }
  if(!response.ok||!response.body)return reply(502,'Official PDF unavailable.');
  const limit=12*1024*1024;
  if(Number(response.headers.get('content-length'))>limit)return reply(413,'Official PDF exceeds the safe size limit.');
  const reader=response.body.getReader(),parts:Uint8Array[]=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;if(value){total+=value.length;if(total>limit){await reader.cancel();return reply(413,'Official PDF exceeds the safe size limit.');}parts.push(value);}}}finally{reader.releaseLock();}
  const bytes=new Uint8Array(total);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  if(!new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-'))return reply(502,'Official source did not return a PDF.');
  return new Response(bytes,{headers:{...headers,'Content-Type':'application/octet-stream','Cache-Control':'private, max-age=3600'}});
 }catch{return reply(502,'Could not load the official specification.');}
});