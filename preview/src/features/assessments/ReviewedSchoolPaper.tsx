import {useCallback,useState} from 'react';
import {Button} from '../../ui/controls';
import {MaterialQuestionActivity} from '../learning/MaterialQuestionActivity';
import {materialQuestionEligible,readStudyMaterials,type Material,type SourceQuestion} from '../learning/study-materials';
import {readClassCoverage} from '../learning/class-coverage';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import type {createStudyAiJson} from '../../data/study-ai-json';
import type {SavePlanner} from '../planner/PlannerWorkspace';

function PaperQuestion({onWarning,...props}:Parameters<typeof MaterialQuestionActivity>[0]&{onWarning:(id:string,warning:string|undefined)=>void}){
 const id=props.question?.id??'';
 const onExitWarning=useCallback((warning:string|undefined)=>onWarning(id,warning),[id,onWarning]);
 return <MaterialQuestionActivity {...props} onExitWarning={onExitWarning}/>;
}
function PaperAttempt({material,questions,subjectName,request,save,snapshot,onClose}:{material:Material;questions:SourceQuestion[];subjectName:string;request?:ReturnType<typeof createStudyAiJson>|undefined;save?:SavePlanner|undefined;snapshot:LegacyStudySnapshot;onClose:()=>void}){
 const [index,setIndex]=useState(0),[visited,setVisited]=useState([0]),[sessionId]=useState(()=>crypto.randomUUID());
 const [warnings,setWarnings]=useState<Record<string,string>>({});
 const coverage=readClassCoverage(snapshot);
 const warningChange=useCallback((id:string,warning:string|undefined)=>setWarnings(old=>{if(old[id]===warning)return old;const next={...old};if(warning)next[id]=warning;else delete next[id];return next;}),[]);
 function go(n:number){if(n<0||n>=questions.length)return;setIndex(n);setVisited(old=>old.includes(n)?old:[...old,n]);}
 function close(){if(Object.keys(warnings).length&&!window.confirm('Some answers or feedback have not been saved. Close this practice paper anyway?'))return;onClose();}
 const marks=questions.reduce((sum,q)=>sum+(q.maxMarks??0),0);
 const attempts=readStudyMaterials(snapshot)?.attempts.filter(a=>a.sessionId===sessionId)??[];
 const latest=new Map(attempts.map(a=>[a.questionId,a]));
 return <section className="sl-stack" aria-label="Interactive uploaded exam paper">
  <div className="row" style={{justifyContent:'space-between'}}><h3>{material.title}</h3><Button variant="outline" onClick={close}>Close paper</Button></div>
  <p>{questions.length} questions · {marks}{questions.some(q=>q.maxMarks===null)?' known':''} marks available</p>
  <div className="row" style={{flexWrap:'wrap'}} aria-label="Paper questions">{questions.map((q,i)=><Button key={q.id} variant={index===i?'primary':'outline'} onClick={()=>go(i)}>{i+1}{latest.has(q.id)?' ✓':''}</Button>)}</div>
  {questions.map((q,i)=>visited.includes(i)&&<div key={q.id} hidden={i!==index}>
   <p className="muted">{q.reference} · Question {i+1} of {questions.length}</p>
   <PaperQuestion question={q} subjectName={subjectName} request={request} save={materialQuestionEligible(q,material,coverage)?save:undefined} sessionId={sessionId} onWarning={warningChange}/>
  </div>)}
  <div className="row"><Button variant="outline" disabled={index===0} onClick={()=>go(index-1)}>Previous question</Button><Button disabled={index===questions.length-1} onClick={()=>go(index+1)}>Next question</Button></div>
  {latest.size>0&&<p role="status">{latest.size} of {questions.length} results saved · {Array.from(latest.values()).reduce((n,a)=>n+a.feedback.earned,0)}/{Array.from(latest.values()).reduce((n,a)=>n+a.feedback.max,0)} estimated marks on saved responses</p>}
  {questions.some(q=>!materialQuestionEligible(q,material,coverage))&&<p className="sl-help">All reviewed questions can be practised manually. Results only enter the learning record once their taught topics are confirmed.</p>}
 </section>;
}
export function ReviewedSchoolPaper({snapshot,material,request,save}:{snapshot:LegacyStudySnapshot;material:Material;request?:ReturnType<typeof createStudyAiJson>|undefined;save?:SavePlanner|undefined}){
 const [open,setOpen]=useState(false);
 const questions=readStudyMaterials(snapshot)?.questions.filter(q=>q.materialId===material.id)??[];
 const subject=Array.isArray(snapshot.subjects)?snapshot.subjects.find(s=>isRecord(s)&&s.id===material.subjectId):undefined;
 const subjectName=isRecord(subject)&&typeof subject.name==='string'?subject.name:'';
 if(!questions.length)return null;
 return <section className="sl-stack" aria-label="Reviewed exam paper">
  {!open?<div className="row"><span>{material.title} · {questions.length} questions</span><Button variant="outline" onClick={()=>setOpen(true)}>Practise interactive paper</Button></div>:<PaperAttempt material={material} questions={questions} subjectName={subjectName} snapshot={snapshot} request={request} save={save} onClose={()=>setOpen(false)}/>}
 </section>;
}
