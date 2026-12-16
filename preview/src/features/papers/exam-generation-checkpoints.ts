import type {createStudyAiJson} from '../../data/study-ai-json.ts';

type Request=ReturnType<typeof createStudyAiJson>;
/** Bound every model call, including an unresponsive provider or transport.
 * Timeouts never cache partial output and the original cancel signal wins. */
export function withExamDeadline(request:Request,timeoutMs=75_000):Request{
 return async(input,decode,signal)=>{
  if(signal?.aborted)return {status:'cancelled'};
  const control=new AbortController();
  const cancel=()=>control.abort();
  signal?.addEventListener('abort',cancel,{once:true});
  let timer:ReturnType<typeof setTimeout>|undefined;
  let expired=false;
  try{
   const deadline=new Promise<{status:'timed-out'|'cancelled'}>(resolve=>{
    control.signal.addEventListener('abort',()=>resolve({status:expired?'timed-out':'cancelled'}),{once:true});
    timer=setTimeout(()=>{expired=true;control.abort();},timeoutMs);
   });
   if(signal?.aborted)cancel();
   const result=await Promise.race([deadline,request(input,decode,control.signal)]);
   return expired?{status:'timed-out'}:signal?.aborted?{status:'cancelled'}:result;
  }finally{
   if(timer!==undefined)clearTimeout(timer);
   signal?.removeEventListener('abort',cancel);
  }
 };
}
const PREFIX='studylc:ai-exam-checkpoint:v3:';
const TTL=7*24*60*60*1000;
async function digest(text:string){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
function read(key:string):unknown{
 try{
  const raw=localStorage.getItem(key);if(!raw)return;
  const row=JSON.parse(raw);
  if(typeof row.at!=='number'||Date.now()-row.at>TTL){localStorage.removeItem(key);return;}
  return row.value;
 }catch{return;}
}
function write(key:string,value:unknown){
 try{
  const data=JSON.stringify({at:Date.now(),value});if(data.length>80000)return;
  localStorage.setItem(key,data);
 }catch{/* A checkpoint must never replace a successful AI response. */}
}
/** Source-analysis outputs are reused for identical source text; a partially
 * generated exam also resumes its own validated calls. A new successful run
 * starts fresh so two separately requested exams are not identical by cache. */
export async function beginExamCheckpoint(scope:string,identity:string,request:Request){
 const group=PREFIX+await digest(scope)+':',runKey=group+'run:'+await digest(identity);
 const existing=read(runKey);
 const run=typeof existing==='string'&&/^[a-f0-9-]{36}$/.test(existing)?existing:crypto.randomUUID();
 write(runKey,run);
 const runPrefix=group+'output:'+run+':',sourcePrefix=group+'source:';
 const timedRequest=withExamDeadline(request);
 const wrapped:Request=async(input,decode,signal)=>{
  if(signal?.aborted)return {status:'cancelled'};
  const source=input.system.startsWith('You are a specialist Irish examination source analyst.');
  const key=(source?sourcePrefix:runPrefix)+await digest(JSON.stringify(input));
  if(signal?.aborted)return {status:'cancelled'};
  const cached=read(key);
  if(cached!==undefined){
   try{const value=decode(cached);if(value!==undefined)return {status:'ready',value};}catch{/* Revalidate before reuse. */}
  }
  let raw:unknown;
  const result=await timedRequest(input,value=>{const parsed=decode(value);if(parsed!==undefined)raw=value;return parsed;},signal);
  if(result.status==='ready'&&raw!==undefined&&!signal?.aborted)write(key,raw);
  return result;
 };
 function complete(){
  try{
   const keys:string[]=[];
   for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith(runPrefix))keys.push(key);}
   for(const key of keys)localStorage.removeItem(key);
   localStorage.removeItem(runKey);
  }catch{/* PDF pair has already been saved. */}
 }
 return {request:wrapped,complete};
}
