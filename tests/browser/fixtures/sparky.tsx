import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { createStudyAiJson } from '../../../preview/src/data/study-ai-json';
import { type StudySessionState } from '../../../preview/src/data/study-session';
import { type LegacyStudySnapshot } from '../../../preview/src/data/legacy-snapshot';
import { applyPlannerCommand, type PlannerCommand } from '../../../preview/src/features/planner/planner-commands';
import { readPlannerData } from '../../../preview/src/features/planner/backup-planner';
import { type PlannerWrite } from '../../../preview/src/features/planner/planner-repository';
import Sparky from '../../../preview/src/features/assistant/Sparky';
import {applyAssistantTool,type AssistantToolCall} from '../../../preview/src/features/assistant/assistant-tools';

let state:StudySessionState={status:'account',accountId:'sparky-fixture',local:{status:'absent'},cloud:{status:'absent'},guestReview:null};
let current:LegacyStudySnapshot={settings:{},subjects:[{id:'subject-private',name:'Maths'}],tasks:[]};
let revision='r1',writes=0;
const listeners=new Set<()=>void>();
const session={getSnapshot:()=>state,subscribe:(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};}};
function publish(){state={...state};listeners.forEach(fn=>fn());}
export function revise(){revision='r2';publish();}
export function result(){return {snapshot:current,writes,revision};}
export function signOut(){state={status:'guest',local:{status:'absent'}};publish();}
async function commit(expected:string,command:PlannerCommand):Promise<PlannerWrite>{
 if(state.status!=='account')return {status:'unavailable'};
 if(expected!==revision)return {status:'conflict'};
 const change=applyPlannerCommand(current,command);
 if('error' in change)return {status:'rejected',message:change.error};
 current=change.snapshot;writes++;revision='saved-'+writes;publish();
 return {status:'saved',data:readPlannerData(current),revision};
}
const request=createStudyAiJson({async invoke(name,{body}){
 const response=await fetch('/fixture-'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 return response.ok?{data:await response.json(),error:null}:{data:null,error:{status:response.status}};
}},session);
async function commitTool(expected:string,call:AssistantToolCall,today:string){
 if(state.status!=='account'||expected!==revision)return false;
 const change=applyAssistantTool(current,call,today);
 if('error' in change)return false;
 current=change.snapshot;writes++;revision='saved-'+writes;publish();
 return true;
}
function Fixture(){
 const snapshot=useSyncExternalStore(session.subscribe,session.getSnapshot);
 return <Sparky key={snapshot.status==='account'?snapshot.accountId:'guest'} originalUrl="/legacy" {...(snapshot.status==='account'?{request,source:{snapshot:current,revision,commit,commitTool}}:{})}/>;
}
createRoot(document.getElementById('app')!).render(<Fixture/>);
