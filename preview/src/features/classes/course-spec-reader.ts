import { isRecord } from '../../data/legacy-snapshot.ts';
import { type createStudySession } from '../../data/study-session.ts';
import { type CourseSpec,parserVersion,courseSpecs } from './course-catalogue.ts';
import { readCachedCourseSpec,type CachedCourseSpec } from './course-progress.ts';

type Client={invoke(name:'course-spec-cache',options:{body:{action:'get';specId:string;sourceSha:string;parserVersion:number}}):PromiseLike<{data:unknown;error:unknown}>};
type Result={status:'ready';record:CachedCourseSpec}|{status:'missing'|'invalid'|'blocked'|'cancelled'|'unavailable'};
export function createCourseSpecReader(client:Client,session:Pick<ReturnType<typeof createStudySession>,'getSnapshot'|'subscribe'>){
 return async function read(spec:CourseSpec,signal?:AbortSignal):Promise<Result>{
  const account=session.getSnapshot();
  if(account.status!=='account'||!courseSpecs.includes(spec))return {status:'blocked'};
  if(signal?.aborted)return {status:'cancelled'};
  const control=new AbortController(),cancel=()=>control.abort();
  const unsubscribe=session.subscribe(()=>{const state=session.getSnapshot();if(state.status!=='account'||state.accountId!==account.accountId)cancel();});
  signal?.addEventListener('abort',cancel,{once:true});
  async function invoke():Promise<Result>{
   try{
    const {data,error}=await client.invoke('course-spec-cache',{body:{action:'get',specId:spec.id,sourceSha:spec.sha,parserVersion}});
    const state=session.getSnapshot();
    if(control.signal.aborted||state.status!=='account'||state.accountId!==account.accountId)return {status:'cancelled'};
    if(error!=null||!isRecord(data)||data.error!=null)return {status:'unavailable'};
    if(data.record===null)return {status:'missing'};
    const record=readCachedCourseSpec(data.record,spec,account.accountId);
    return record?{status:'ready',record}:{status:'invalid'};
   }catch{return {status:control.signal.aborted?'cancelled':'unavailable'};}
  }
  try{
   if(control.signal.aborted||signal?.aborted)return {status:'cancelled'};
   const cancelled=new Promise<Result>(resolve=>control.signal.addEventListener('abort',()=>resolve({status:'cancelled'}),{once:true}));
   return await Promise.race([invoke(),cancelled]);
  }finally{unsubscribe();signal?.removeEventListener('abort',cancel);}
 };
}
export type CourseSpecReader=ReturnType<typeof createCourseSpecReader>;
