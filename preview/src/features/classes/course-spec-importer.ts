import { isRecord } from '../../data/legacy-snapshot.ts';
import { type createStudySession } from '../../data/study-session.ts';
import { type createStudyAiJson } from '../../data/study-ai-json.ts';
import { courseSpecs,parserVersion,type CourseSpec } from './course-catalogue.ts';
import { readCachedCourseSpec,type CachedCourseSpec } from './course-progress.ts';
import { analyseCourseSpec } from './course-spec-analysis.ts';
import { type CourseSpecReader } from './course-spec-reader.ts';

type Client={
 auth:{getSession():PromiseLike<{data:{session:{user:{id:string};access_token:string}|null};error:unknown}>};
 functions:{invoke(name:'course-spec-cache',options:{headers:Record<string,string>;body:Record<string,unknown>}):PromiseLike<{data:unknown;error:unknown}>};
};
type Result={status:'ready';record:CachedCourseSpec}|{status:'error';message:string};
export function createCourseSpecImporter(client:Client,session:Pick<ReturnType<typeof createStudySession>,'getSnapshot'|'subscribe'>,reader:CourseSpecReader,request:ReturnType<typeof createStudyAiJson>,analyse=analyseCourseSpec){
 return async function run(spec:CourseSpec,signal:AbortSignal,progress:(message:string)=>void):Promise<Result>{
  const account=session.getSnapshot();
  if(account.status!=='account'||!courseSpecs.includes(spec)||signal.aborted)return {status:'error',message:'Verified account required.'};
  const owner=account.accountId;
  const control=new AbortController(),cancel=()=>control.abort();
  const unsubscribe=session.subscribe(()=>{const state=session.getSnapshot();if(state.status!=='account'||state.accountId!==owner)cancel();});
  signal.addEventListener('abort',cancel,{once:true});
  const current=()=>{const state=session.getSnapshot();return !control.signal.aborted&&!signal.aborted&&state.status==='account'&&state.accountId===owner;};
  try{
   const existing=await reader(spec,control.signal);
   if(!current())return {status:'error',message:'Import cancelled.'};
   if(existing.status==='ready')return existing;
   if(existing.status!=='missing')return {status:'error',message:'The existing cache could not be verified. No changes were made.'};
   const record=await analyse(spec,request,control.signal,progress);
   if(!current())return {status:'error',message:'Import cancelled.'};
   const checked=await reader(spec,control.signal);
   if(!current())return {status:'error',message:'Import cancelled.'};
   if(checked.status==='ready')return checked;
   if(checked.status!=='missing')return {status:'error',message:'The cache changed or could not be verified. Reload before trying again.'};
   const token=await client.auth.getSession();
   const auth=token.data.session;
   if(token.error||!auth||auth.user.id!==owner||!auth.access_token||!current())return {status:'error',message:'Account identity changed. No cache save submitted.'};
   progress('Saving the analysed specification…');
   const {data,error}=await client.functions.invoke('course-spec-cache',{headers:{Authorization:'Bearer '+auth.access_token},body:{action:'save',record:{specId:spec.id,subjectName:spec.name,sourcePath:spec.file,sourceSha:spec.sha,parserVersion,pageCount:record.pageCount,analysedPages:record.analysedPages,outcomes:record.outcomes}}});
   if(!current())return {status:'error',message:'Import cancelled. A submitted save may have completed for the original account.'};
   if(error||!isRecord(data)||data.error)return {status:'error',message:'The cache save was not confirmed. Reload before trying again.'};
   const saved=readCachedCourseSpec(data.record,spec,owner);
   return saved?{status:'ready',record:saved}:{status:'error',message:'The saved cache could not be verified. Reload before trying again.'};
  }catch(error){return {status:'error',message:current()&&error instanceof Error?error.message:'Import cancelled or unavailable.'};}
  finally{unsubscribe();signal.removeEventListener('abort',cancel);}
 };
}
export type CourseSpecImporter=ReturnType<typeof createCourseSpecImporter>;
