import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { createStudyAiJson } from '../../../preview/src/data/study-ai-json';
import { type StudySessionState } from '../../../preview/src/data/study-session';
import MathsHelper from '../../../preview/src/features/assistant/MathsHelper';

let state:StudySessionState={status:'account',accountId:'maths-fixture',local:{status:'empty'} as Extract<StudySessionState,{status:'account'}>['local'],cloud:{status:'absent'},guestReview:null};
const listeners=new Set<()=>void>();
const session={getSnapshot:()=>state,subscribe:(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};}};
const request=createStudyAiJson({async invoke(name,{body}){
 const response=await fetch('/fixture-'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 return response.ok?{data:await response.json(),error:null}:{data:null,error:{status:response.status}};
}},session);
export function signOut(){
 state={status:'guest',local:{status:'empty'} as Extract<StudySessionState,{status:'guest'}>['local']};
 listeners.forEach(fn=>fn());
}
function Fixture(){
 const snapshot=useSyncExternalStore(session.subscribe,session.getSnapshot);
 return <MathsHelper key={snapshot.status==='account'?snapshot.accountId:'guest'} initialCourse="lc" originalUrl="/legacy" {...(snapshot.status==='account'?{request}:{})}/>;
}
createRoot(document.getElementById('app')!).render(<Fixture/>);
