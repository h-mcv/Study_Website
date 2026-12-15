import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {applyPlannerCommand} from '../planner/planner-commands.ts';
import {googleAccountKey} from './google-integrations.ts';

export type TaskDifference={localId:string;sourceId:string;accountKey:string;title:string;remoteTitle:string;localDone:boolean;remoteDone:boolean;etag:string};
type Remote={id?:string;title?:string;status?:string;etag?:string;deleted?:boolean;assignmentInfo?:unknown};
const url=(id:string)=>{
 const parts=id.split(':');if(parts.length!==2||parts.some(part=>!part))throw Error('Invalid linked Google task.');
 return 'https://tasks.googleapis.com/tasks/v1/lists/'+encodeURIComponent(parts[0]! )+'/tasks/'+encodeURIComponent(parts[1]!);
};
function linked(snapshot:LegacyStudySnapshot,key:string){
 return (Array.isArray(snapshot.tasks)?snapshot.tasks:[]).filter(isRecord).flatMap(row=>{
  const source=row.googleSource;
  return isRecord(source)&&source.provider==='tasks'&&source.accountKey===key&&typeof source.id==='string'&&typeof row.id==='string'&&typeof row.title==='string'&&(row.type==='homework'||row.type==='project')?[{localId:row.id,sourceId:source.id,accountKey:key,title:row.title,localDone:row.done===true}]:[];
 });
}
async function remoteTask(token:string,id:string):Promise<Remote|null>{
 const response=await fetch(url(id),{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error'});
 if(response.status===404||response.status===410)return null;
 if(!response.ok)throw Error('Google Tasks could not be read ('+response.status+').');
 const task=await response.json() as Remote;
 return task.deleted||task.assignmentInfo||!task.etag||(task.status!=='completed'&&task.status!=='needsAction')?null:task;
}
export async function compareGoogleTasks(token:string,snapshot:LegacyStudySnapshot,isCurrent:()=>boolean){
 const key=await googleAccountKey(token),local=linked(snapshot,key);
 const differences:TaskDifference[]=[];
 let missing=0;
 for(const row of local.slice(0,100)){
  if(!isCurrent())throw Error('Account changed while reviewing tasks.');
  const remote=await remoteTask(token,row.sourceId);
  if(!remote){missing++;continue;}
  const remoteDone=remote.status==='completed';
  if(remoteDone!==row.localDone)differences.push({...row,remoteTitle:remote.title??'Google task',remoteDone,etag:remote.etag!});
 }
 return {differences,checked:Math.min(local.length,100),missing,limited:local.length>100};
}
export function applyGoogleTaskCompletion(snapshot:LegacyStudySnapshot,review:TaskDifference[]){
 if(!review.length||review.length>100||new Set(review.map(row=>row.localId)).size!==review.length)return {error:'Choose a valid group of linked tasks.'} as const;
 let current=snapshot;
 for(const row of review){
  const found=linked(current,row.accountKey).filter(task=>task.localId===row.localId&&task.sourceId===row.sourceId);
  if(found.length!==1||found[0]?.localDone!==row.localDone||typeof row.remoteDone!=='boolean')return {error:'A local task changed. Compare the accounts again.'} as const;
  const result=applyPlannerCommand(current,{kind:'complete-task',id:row.localId,done:row.remoteDone});
  if('error' in result)return result;
  current=result.snapshot;
 }
 return {snapshot:current};
}
export async function publishGoogleTaskCompletion(token:string,review:TaskDifference[],isCurrent:()=>boolean){
 if(!review.length||review.length>100)throw Error('Choose a valid group of linked tasks.');
 const accountKey=await googleAccountKey(token);
 if(review.some(row=>row.accountKey!==accountKey))throw Error('Google account changed. Compare again.');
 let saved=0;
 for(const row of review){
  if(!isCurrent())break;
  try{
   const fresh=await remoteTask(token,row.sourceId);
   if(!fresh||fresh.etag!==row.etag||(fresh.status==='completed')!==row.remoteDone)break;
   if(!isCurrent())break;
   const response=await fetch(url(row.sourceId),{method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','If-Match':row.etag},body:JSON.stringify(row.localDone?{status:'completed'}:{status:'needsAction',completed:null}),cache:'no-store',credentials:'omit',redirect:'error'});
   if(!response.ok)break;
   const receipt=await response.json() as Remote;
   if(receipt.status!==(row.localDone?'completed':'needsAction'))break;
   saved++;
  }catch{break;}
 }
 return {saved,total:review.length};
}
