import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type LegacyStudySnapshot } from '../../../preview/src/data/legacy-snapshot';
import { AssessmentsView } from '../../../preview/src/features/assessments/AssessmentsView';
import { applyCourseworkCommand } from '../../../preview/src/features/assessments/coursework-model';
import { applyTestCommand } from '../../../preview/src/features/assessments/test-model';
import { applyResultCommand, applyTopicOutcomeCommand, deleteAssessment } from '../../../preview/src/features/assessments/assessment-model';
import { applyExamSetup } from '../../../preview/src/features/assessments/exam-setup-model';
import { type createStudyAiJson } from '../../../preview/src/data/study-ai-json';
import { Button } from '../../../preview/src/ui/controls';

let snapshot:LegacyStudySnapshot={settings:{},subjects:[{id:'p',name:'Physics',taxonomyId:'physics'},{id:'m',name:'Mathematics',taxonomyId:'maths'}],classTopics:[{id:'forces',subjectId:'p',label:'Forces',status:'done'}],events:[{id:'class-p',name:'Physics',type:'class',subjectId:'p',slots:[{days:[1],start:'10:00',end:'11:00'}]}],tasks:[{id:'keep',type:'project',title:'Unrelated project',subjectId:'p',done:false}],unrelated:{keep:true}};
export function read(){return snapshot;}
let requests=0;
export function requestCount(){return requests;}
const photoRequest:ReturnType<typeof createStudyAiJson>=async(input,decode,signal)=>{requests++;if(signal?.aborted)return {status:'cancelled'};if(!input.image||input.image.mimeType!=='image/jpeg')return {status:'invalid-request'};const value=decode({rows:[{subject:'Physics',date:'2027-01-05',start:'09:30',end:'11:30',notes:'Bring calculator'},{subject:'External subject',date:'',start:'',end:'',notes:''}]});return value===undefined?{status:'invalid-response'}:{status:'ready',value};};
function Fixture(){
 const [current,setCurrent]=useState(snapshot),[readOnly,setReadOnly]=useState(false);
 async function apply(result:ReturnType<typeof applyCourseworkCommand>){if('error' in result)return false;snapshot=result.snapshot;setCurrent(snapshot);return true;}
 return <><Button onClick={()=>setReadOnly(v=>!v)}>Toggle read-only</Button><AssessmentsView snapshot={current} {...(!readOnly?{saveCoursework:command=>apply(applyCourseworkCommand(snapshot,command)),saveTest:command=>apply(applyTestCommand(snapshot,command,'2026-12-08')),saveResult:command=>apply(applyResultCommand(snapshot,command,'2026-12-08')),saveTopicOutcome:command=>apply(applyTopicOutcomeCommand(snapshot,command,'2026-12-08')),saveExamSetup:command=>apply(applyExamSetup(snapshot,command,'2026-12-08')),removeAssessment:id=>apply(deleteAssessment(snapshot,id,'2026-12-08')),photoRequest}:{})}/></>;
}
createRoot(document.getElementById('app')!).render(<Fixture/>);
