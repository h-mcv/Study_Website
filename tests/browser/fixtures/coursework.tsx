import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type LegacyStudySnapshot } from '../../../preview/src/data/legacy-snapshot';
import { AssessmentsView } from '../../../preview/src/features/assessments/AssessmentsView';
import { applyCourseworkCommand } from '../../../preview/src/features/assessments/coursework-model';
import { Button } from '../../../preview/src/ui/controls';

let snapshot:LegacyStudySnapshot={settings:{},subjects:[{id:'p',name:'Physics',taxonomyId:'physics'},{id:'m',name:'Mathematics',taxonomyId:'maths'}],tasks:[{id:'keep',type:'project',title:'Unrelated project',subjectId:'p',done:false}],unrelated:{keep:true}};
export function read(){return snapshot;}
function Fixture(){
 const [current,setCurrent]=useState(snapshot),[readOnly,setReadOnly]=useState(false);
 return <><Button onClick={()=>setReadOnly(v=>!v)}>Toggle read-only</Button><AssessmentsView snapshot={current} {...(!readOnly?{saveCoursework:async command=>{const result=applyCourseworkCommand(snapshot,command);if('error' in result)return false;snapshot=result.snapshot;setCurrent(snapshot);return true;}}:{})}/></>;
}
createRoot(document.getElementById('app')!).render(<Fixture/>);
