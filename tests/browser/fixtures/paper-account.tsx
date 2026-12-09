import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PaperAnswers } from '../../../preview/src/features/papers/PaperAnswers';
import { createPaperAnswerService, type PaperAnswerClient } from '../../../preview/src/data/paper-answer-service';
import { type StudySessionState } from '../../../preview/src/data/study-session';
import { type PaperDocument } from '../../../preview/src/features/papers/paper-catalogue';
import { type PaperDraft } from '../../../preview/src/features/papers/paper-workspace';
const paper:PaperDocument={id:'lc/maths/2026/fixture.pdf',cycle:'lc',kind:'paper',subjectId:'maths',subjectName:'Maths',year:2026,label:'Paper 1 Higher Level',language:'english',level:'higher',bytes:1000};
type Row={user_id:string;exam_file:string;updated_at:string;answers:PaperDraft['data']};
const state={status:'account',accountId:'fixture-a'} as StudySessionState;
let row:Row={user_id:'fixture-a',exam_file:paper.id,updated_at:'2026-01-01T10:00:00.123456Z',answers:{pageOrder:['pdf-1'],boxes:[{id:'a',page:'pdf-1',type:'text',value:'Original answer',extra:true}],strokes:[],detV:3}};
let writes=0;
const client:PaperAnswerClient={from(){
 let action='read',payload:Partial<Row>={};const filters:[string,string][]=[];
 const query={eq(column:string,value:string){filters.push([column,value]);return query;},select(){return query;},async maybeSingle(){
  if(!filters.every(([k,v])=>row[k as keyof Row]===v))return {data:null,error:null};
  if(action==='update'){writes++;row={...row,...payload};}
  return {data:structuredClone(row),error:null};
 }};
 return {select(){return query;},insert(value:Row){payload=value;action='insert';return query;},update(value:Pick<Row,'answers'|'updated_at'>){payload=value;action='update';return query;}};
}};
const service=createPaperAnswerService(client,{getSnapshot:()=>state});
export const inspect=()=>({row:structuredClone(row),writes});
export function compete(){row={...row,updated_at:'2026-01-02T10:00:00Z',answers:{...row.answers,boxes:[{...row.answers.boxes[0],value:'Other device answer'}]}};}
function Fixture(){const [dirty,setDirty]=useState(false);return <PaperAnswers document={paper} dirty={dirty} onDirty={setDirty} account={service}/>;}
export function mount(container:HTMLElement){createRoot(container).render(<Fixture/>);}
