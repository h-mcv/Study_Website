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
export type CourseSpecReview=Readonly<{record:CachedCourseSpec;specId:string;sourceSha:string}>;
type PrepareResult=Result|{status:'review';review:CourseSpecReview};
type PrivateReview={owner:string;spec:CourseSpec;payload:string;stop:()=>void;control:AbortController};
const invalid=(message:string):Result=>({status:'error',message});

/** The user must review the exact extracted, source-verified record before
 * a cache save. Handles are session-owned, not serializable write commands. */
export function createCourseSpecImporter(client:Client,session:Pick<ReturnType<typeof createStudySession>,'getSnapshot'|'subscribe'>,reader:CourseSpecReader,request:ReturnType<typeof createStudyAiJson>,analyse=analyseCourseSpec){
 const reviews=new WeakMap<CourseSpecReview,PrivateReview>();
 let active:CourseSpecReview|null=null;
 let inFlight=false;
 function discard(review:CourseSpecReview){
  const found=reviews.get(review);if(!found)return;
  found.control.abort();found.stop();reviews.delete(review);if(active===review)active=null;
 }
 function ownerCurrent(owner:string){const s=session.getSnapshot();return s.status==='account'&&s.accountId===owner;}
 async function prepare(spec:CourseSpec,signal:AbortSignal,progress:(message:string)=>void):Promise<PrepareResult>{
  const account=session.getSnapshot();
  if(inFlight||active)return invalid('Save or discard the current specification review first.');
  if(account.status!=='account'||!courseSpecs.includes(spec)||signal.aborted)return invalid('Verified account required.');
  inFlight=true;
  const owner=account.accountId,control=new AbortController(),cancel=()=>control.abort();
  let review:CourseSpecReview|null=null;
  const stop=session.subscribe(()=>{if(!ownerCurrent(owner)){cancel();if(review)discard(review);}});
  signal.addEventListener('abort',cancel,{once:true});
  const current=()=>!control.signal.aborted&&!signal.aborted&&ownerCurrent(owner);
  try{
   const existing=await reader(spec,control.signal);
   if(!current())return invalid('Import cancelled.');
   if(existing.status==='ready')return existing;
   if(existing.status!=='missing')return invalid('The existing cache could not be verified. No changes were made.');
   const analysed=await analyse(spec,request,control.signal,progress);
   if(!current())return invalid('Import cancelled.');
   const record=readCachedCourseSpec({user_id:owner,spec_id:spec.id,source_path:spec.file,source_sha:spec.sha,parser_version:parserVersion,page_count:analysed.pageCount,analysed_pages:analysed.analysedPages,outcomes:analysed.outcomes},spec,owner);
   if(!record)return invalid('The extracted specification could not be verified. No cache was saved.');
   const payload=JSON.stringify(record);
   if(payload.length>1900000)return invalid('The extracted specification exceeds the cache size.');
   review=Object.freeze({specId:spec.id,sourceSha:spec.sha,record});
   reviews.set(review,{owner,spec,payload,stop,control});active=review;
   return {status:'review',review};
  }catch(error){return invalid(current()&&error instanceof Error?error.message:'Import cancelled or unavailable.');}
  finally{inFlight=false;signal.removeEventListener('abort',cancel);if(!review)stop();}
 }
 async function save(review:CourseSpecReview,signal:AbortSignal,progress:(message:string)=>void):Promise<Result>{
  const found=reviews.get(review);
  if(inFlight||!found||active!==review||signal.aborted||found.control.signal.aborted||!ownerCurrent(found.owner))return invalid('The reviewed analysis is unavailable. Reopen and analyse the specification.');
  if(JSON.stringify(review.record)!==found.payload){discard(review);return invalid('The reviewed analysis changed. No cache save submitted.');}
  inFlight=true;
  const {owner,spec,payload}=found,control=new AbortController(),cancel=()=>control.abort();
  signal.addEventListener('abort',cancel,{once:true});found.control.signal.addEventListener('abort',cancel,{once:true});
  const current=()=>!control.signal.aborted&&!signal.aborted&&!found.control.signal.aborted&&reviews.get(review)===found&&ownerCurrent(owner);
  try{
   const existing=await reader(spec,control.signal);
   if(!current())return invalid('Import cancelled.');
   if(existing.status==='ready'){discard(review);return existing;}
   if(existing.status!=='missing')return invalid('The cache changed or could not be verified. Your review is retained.');
   const token=await client.auth.getSession(),auth=token.data.session;
   if(token.error||!auth||auth.user.id!==owner||!auth.access_token||!current())return invalid('Account identity changed. No cache save submitted.');
   const record=JSON.parse(payload) as CachedCourseSpec;
   progress('Saving the reviewed specification…');
   const {data,error}=await client.functions.invoke('course-spec-cache',{headers:{Authorization:'Bearer '+auth.access_token},body:{action:'save',record:{specId:spec.id,subjectName:spec.name,sourcePath:spec.file,sourceSha:spec.sha,parserVersion,pageCount:record.pageCount,analysedPages:record.analysedPages,outcomes:record.outcomes}}});
   if(!current())return invalid('Import cancelled. A submitted save may have completed for the original account.');
   if(error||!isRecord(data)||data.error)return invalid('The cache save was not confirmed. Your review is retained; check the saved cache before retrying.');
   const saved=readCachedCourseSpec(data.record,spec,owner);
   if(!saved)return invalid('The saved cache could not be verified. Your review is retained; check the saved cache.');
   discard(review);return {status:'ready',record:saved};
  }catch(error){return invalid(current()&&error instanceof Error?error.message:'Import cancelled or unavailable.');}
  finally{inFlight=false;signal.removeEventListener('abort',cancel);found.control.signal.removeEventListener('abort',cancel);}
 }
 return {prepare,save,discard};
}
export type CourseSpecImporter=ReturnType<typeof createCourseSpecImporter>;
