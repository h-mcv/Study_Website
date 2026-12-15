import type {SupabaseClient} from '@supabase/supabase-js';
import type {VerifiedStudySession} from './verified-study-read.ts';

export type AutomaticSignal='invalid-response'|'unavailable'|'rate-limited'|'render-error'|'runtime-error'|'unhandled-rejection';
export type ImprovementRequest=
 | {kind:'feature';area:'dashboard'|'feedback';detail:string}
 | {kind:'course_research';area:'course';course_code:string}
 | {kind:'error';area:'ai'|'runtime'|'dashboard';signal:AutomaticSignal}
 | {kind:'error';area:'ai'|'runtime'|'dashboard';signal:'user-report';detail:string};
export type SubmitResult='submitted'|'sign-in'|'invalid'|'limited'|'unavailable';
type Sender=(row:ImprovementRequest)=>Promise<SubmitResult>;
let sender:Sender|null=null;
const subscribers=new Set<()=>void>();
export const subscribeImprovementReporter=(callback:()=>void)=>{subscribers.add(callback);return ()=>{subscribers.delete(callback);};};
export const improvementReporterReady=()=>sender!==null;
const notify=()=>{for(const callback of subscribers)callback();};
const courseCode=/^[A-Z0-9]{3,12}$/;
export function validImprovementRequest(row:ImprovementRequest){
 if(row.kind==='course_research')return courseCode.test(row.course_code);
 if('detail' in row)return row.detail.trim().length>=10&&row.detail.trim().length<=1000;
 return true;
}
export async function submitImprovementRequest(row:ImprovementRequest):Promise<SubmitResult>{
 if(!validImprovementRequest(row))return 'invalid';
 const send=sender;
 if(!send)return 'sign-in';
 try{return await send('detail' in row?{...row,detail:row.detail.trim()}:row);}catch{return 'unavailable';}
}
/** Register against the existing verified account; never create a second auth client. */
export function installImprovementReporter(client:SupabaseClient,session:VerifiedStudySession,owner:string){
 const send:Sender=async row=>{
  const current=session.getSnapshot();
  if(current.status!=='account'||current.accountId!==owner)return 'sign-in';
  const {error}=await client.from('study_improvement_queue').insert(row);
  if(session.getSnapshot().status!=='account'||session.getSnapshot()!==current)return 'unavailable';
  if(!error)return 'submitted';
  return error.message==='Daily request limit reached'?'limited':'unavailable';
 };
 sender=send;notify();
 const runtime=()=>reportImprovementError('runtime','runtime-error');
 const rejection=()=>reportImprovementError('runtime','unhandled-rejection');
 window.addEventListener('error',runtime);
 window.addEventListener('unhandledrejection',rejection);
 return ()=>{
  window.removeEventListener('error',runtime);
  window.removeEventListener('unhandledrejection',rejection);
  if(sender===send){sender=null;notify();}
 };
}
/** A bounded, metadata-only diagnostic. No messages, prompts, URLs, stacks or personal records. */
const recent=new Map<string,number>();
export function reportImprovementError(area:'ai'|'runtime',signal:AutomaticSignal){
 if(!sender)return;
 const key=area+':'+signal,now=Date.now();
 if(now-(recent.get(key)??0)<60_000)return;
 recent.set(key,now);
 void submitImprovementRequest({kind:'error',area,signal}).catch(()=>{});
}
