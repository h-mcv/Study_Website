import {isRecord} from '../../data/legacy-snapshot.ts';
import {type createStudySession} from '../../data/study-session.ts';
import {type CourseSpec} from './course-spec-catalogue.ts';
import {parserVersion,readSpecRecord,type SpecRecord} from './course-spec-model.ts';
type Body={action:'get';specId:string;sourceSha:string;parserVersion:number}|{action:'save';record:SpecRecord};
interface Client{invoke(name:'course-spec-cache',options:{body:Body}):PromiseLike<{data:unknown;error:unknown}>;}
export function createCourseSpecService(client:Client,session:Pick<ReturnType<typeof createStudySession>,'getSnapshot'>){
 async function call(spec:CourseSpec,body:Body,signal?:AbortSignal){
  const before=session.getSnapshot();
  if(before.status!=='account'||signal?.aborted)return {status:'unavailable'} as const;
  try{
   const response=await client.invoke('course-spec-cache',{body});
   const after=session.getSnapshot();
   if(signal?.aborted||after.status!=='account'||after.accountId!==before.accountId||response.error!=null||!isRecord(response.data)||response.data.error!=null)return {status:'unavailable'} as const;
   if(response.data.record===null&&body.action==='get')return {status:'missing'} as const;
   const record=readSpecRecord(response.data.record,spec,before.accountId);
   return record?{status:'ready',record} as const:{status:'unavailable'} as const;
  }catch{return {status:'unavailable'} as const;}
 }
 return {get:(spec:CourseSpec,signal?:AbortSignal)=>call(spec,{action:'get',specId:spec.id,sourceSha:spec.sha,parserVersion},signal),
 save:(spec:CourseSpec,record:SpecRecord,signal?:AbortSignal)=>call(spec,{action:'save',record},signal)};
}
export type CourseSpecService=ReturnType<typeof createCourseSpecService>;
