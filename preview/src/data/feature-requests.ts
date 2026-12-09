import {isRecord} from './legacy-snapshot.ts';
import {type VerifiedStudySession,type StudyReadResponse} from './verified-study-read.ts';

type RpcName='list_study_feature_requests'|'submit_study_feature_request'|'set_study_feature_vote';
export type FeatureRequestClient={rpc(name:RpcName,args:Record<string,unknown>):PromiseLike<StudyReadResponse>};
export type FeatureIdea=Readonly<{id:string;title:string;detail:string;votes:number;voted:boolean}>;
type WriteResult={status:'saved'|'unavailable'|'unconfirmed'|'cancelled'|'invalid';message?:string};
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
export function featureRequestText(title:string,detail:string){
 const t=title.trim(),d=detail.trim();
 return t.length>=5&&t.length<=90&&d.length>=10&&d.length<=500?{p_title:t,p_detail:d}:null;
}
export function readFeatureIdeas(data:unknown):FeatureIdea[]|null{
 if(!Array.isArray(data)||data.length>100)return null;
 const ids=new Set<string>(),ideas:FeatureIdea[]=[];
 for(const raw of data){
  if(!isRecord(raw)||!uuid(raw.id)||ids.has(raw.id)||typeof raw.title!=='string'||typeof raw.detail!=='string'||!featureRequestText(raw.title,raw.detail)||typeof raw.votes!=='number'||!Number.isSafeInteger(raw.votes)||raw.votes<0||typeof raw.voted!=='boolean')return null;
  ids.add(raw.id);ideas.push(Object.freeze({id:raw.id,title:raw.title,detail:raw.detail,votes:raw.votes,voted:raw.voted}));
 }
 return ideas;
}
export function createFeatureRequests(client:FeatureRequestClient,session:VerifiedStudySession){
 const visible=new WeakMap<FeatureIdea,ReturnType<VerifiedStudySession['getSnapshot']>>();
 let pending=false;
 async function write(name:RpcName,args:Record<string,unknown>):Promise<WriteResult>{
  const account=session.getSnapshot();
  if(pending||account.status!=='account')return {status:'unavailable'};
  pending=true;
  try{
   const response=await client.rpc(name,args);
   if(session.getSnapshot()!==account)return {status:'cancelled'};
   if(response.error!=null)return {status:'unconfirmed',message:'The request was not confirmed. Refresh before trying again. Suggestions are limited to three per day.'};
   return {status:'saved'};
  }catch{return {status:'unconfirmed'};}finally{pending=false;}
 }
 return {
  async list(){
   const account=session.getSnapshot();
   if(account.status!=='account'&&account.status!=='guest')return {status:'unavailable'} as const;
   try{
    const response=await client.rpc('list_study_feature_requests',{});
    if(session.getSnapshot()!==account)return {status:'cancelled'} as const;
    const ideas=response.error==null?readFeatureIdeas(response.data):null;
    if(!ideas)return {status:'unavailable'} as const;
    for(const idea of ideas)visible.set(idea,account);
    return {status:'ready',ideas} as const;
   }catch{return {status:'unavailable'} as const;}
  },
  submit(title:string,detail:string):Promise<WriteResult>{
   const input=featureRequestText(title,detail);
   return input?write('submit_study_feature_request',input):Promise.resolve({status:'invalid',message:'Enter a title of 5–90 characters and an explanation of 10–500 characters.'});
  },
  async vote(idea:FeatureIdea,voted:boolean):Promise<WriteResult>{
   const account=session.getSnapshot();
   if(account.status!=='account'||visible.get(idea)!==account||typeof voted!=='boolean'||voted===idea.voted)return {status:'unavailable'};
   visible.delete(idea);
   return write('set_study_feature_vote',{p_id:idea.id,p_voted:voted});
  }
 };
}
