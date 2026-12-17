import {useEffect,useRef,useState} from 'react';
import {Button,Checkbox,SelectField,TextInput} from '../../ui/controls';
import {LocalPracticeAudio} from './LocalPracticeAudio';
import {usePracticeDraft,type PracticeDraftBinding} from './usePracticeDraft';
import {assessObjectiveTask,objectiveKeyLabel,type ObjectiveTask} from './objective-task';
import type {SourceQuestion} from './study-materials';
import type {SavePlanner} from '../planner/PlannerWorkspace';

function restoreAnswers(task:ObjectiveTask,response:string){
 try{
  const raw:unknown=JSON.parse(response);
  if(!Array.isArray(raw)||!assessObjectiveTask(task,raw))return null;
  return Object.fromEntries(raw.map(r=>[r.id,r.value])) as Record<string,string>;
 }catch{return null;}
}
export function ObjectiveTaskActivity({question,save,sessionId,draftBinding,uncertainRecovery=false,onExitWarning}:{onExitWarning?:((warning:string|undefined)=>void)|undefined;question:SourceQuestion;save:SavePlanner|undefined;sessionId:string;draftBinding?:PracticeDraftBinding|undefined;uncertainRecovery?:boolean}){
 const {draft,update,restored,failed}=usePracticeDraft(draftBinding,'',uncertainRecovery);
 const task=question.objectiveTask;
 const [initial]=useState(()=>task&&draft.response?restoreAnswers(task,draft.response):null);
 const [values,setValues]=useState<Record<string,string>>(initial??{});
 const [invalidRecovery]=useState(()=>draft.submitted&&initial===null);
 const [paper,setPaper]=useState(false);
 const [confirmed,setConfirmed]=useState(false),[recordingConfirmed,setRecordingConfirmed]=useState(false),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false),attemptId=useRef('');
 const warning=busy?'This result is still being saved. Leave this activity anyway?':draft.submitted&&!saved&&save&&!invalidRecovery?'This result has not been saved. Leave this activity anyway?':undefined;
 useEffect(()=>{onExitWarning?.(warning);return()=>onExitWarning?.(undefined);},[onExitWarning,warning]);
 if(!task)return <p role="status">Reviewed objective task unavailable.</p>;
 const valueFor=(id:string)=>Object.hasOwn(values,id)?values[id]??'':'';
 const responses=task.items.map(i=>({id:i.id,value:valueFor(i.id)}));
 const result=invalidRecovery?null:assessObjectiveTask(task,responses);
 const change=(id:string,value:string)=>{
  const next={...values,[id]:value};
  setValues(next);setConfirmed(false);
  update({response:JSON.stringify(task.items.map(i=>({id:i.id,value:Object.hasOwn(next,i.id)?next[i.id]??'':''})))});
 };
 const eligible=!invalidRecovery&&draft.submitted&&(draft.assistance==='none'||draft.assistance==='cue')&&!failed;
 async function record(){
  if(!save||!result||!eligible||pending.current||saved)return;
  pending.current=true;setBusy(true);setMessage('');
  if(!attemptId.current)attemptId.current=crypto.randomUUID();
  try{
   if(await save({kind:'record-material-objective-attempt',questionId:question.id,questionReviewedAt:question.reviewedAt,expectedSections:[...question.sectionIds],attemptId:attemptId.current,sessionId,assistance:draft.assistance==='cue'?'cue':'none',responses})){setSaved(true);setMessage('Objective result saved.');}
   else setMessage('Save not confirmed. Check account status before retrying.');
  }catch{setMessage('Save not confirmed. Your result remains available.');}
  finally{pending.current=false;setBusy(false);}
 }
 return <section className="sl-card sl-stack" aria-label="Reviewed objective practice">
 <h4>{task.kind==='matching'?'Matching':task.kind==='cloze'?'Fill in the blanks':'Listening'}</h4>
 <p style={{whiteSpace:'pre-wrap'}}>{question.prompt}</p>
 <p>{question.maxMarks} available marks · {task.items.length} items</p>
 {restored&&<p className="sl-help">Local response restored; recordings are not retained.</p>}
 {failed&&<p role="status">Draft storage failed. You can check your responses, but saving assessment evidence is disabled.</p>}
 {draft.assistance==='unknown'&&<p role="status">Earlier assistance state is unknown. This recovered attempt cannot be saved as assessment evidence.</p>}
 {task.kind==='listening'&&<LocalPracticeAudio locked={draft.submitted||Object.values(values).some(v=>!!v)} review={draft.submitted} onChange={()=>{setConfirmed(false);setRecordingConfirmed(false);}}/>}
 {!draft.submitted?<>
 <Button variant="outline" onClick={()=>setPaper(v=>!v)}>{paper?'Answer directly instead':'Answer on paper instead'}</Button>
 {paper&&<p>Complete every item on paper first, then enter your results below to check them against the reviewed answers.</p>}
 <p>{task.kind==='matching'?'Choose one distinct option for each item. Unused options may be distractors.':task.kind==='cloze'?'Complete each blank using your own recall.':'Listen to the appropriate authorised recording and respond to each item.'} Leave unknown answers blank.</p>
 {draft.assistance==='none'&&<Button variant="outline" onClick={()=>update({assistance:'cue'})}>Record that I used hints or notes</Button>}
 {draft.assistance==='cue'&&<p>Hints or notes used.</p>}
 {task.items.map((i,n)=><div key={i.id} className="sl-stack"><p><strong>{n+1}. {i.prompt}</strong> · {i.marks} marks</p>
 {i.kind==='text'?<TextInput label={'Response '+(n+1)} value={valueFor(i.id)} maxLength={250} onChange={e=>change(i.id,e.target.value)}/>:<SelectField label={'Response '+(n+1)} value={valueFor(i.id)} options={[{id:'',label:'Leave blank'},...(i.kind==='match'?(task.options??[]).map(o=>({id:o.id,label:o.label,disabled:task.items.some(other=>other.id!==i.id&&valueFor(other.id)===o.id)})):i.options.map(o=>({id:o,label:o})))]} onChange={v=>change(i.id,v)}/>}
 </div>)}
 {task.kind==='listening'&&<Checkbox label="I used the correct authorised recording for these reviewed questions" checked={recordingConfirmed} onChange={v=>{setRecordingConfirmed(v);setConfirmed(false);}}/>}
 <Checkbox label="I finished this attempt and am ready to check the answers" checked={confirmed} onChange={setConfirmed}/>
 <Button disabled={!confirmed||!result||task.kind==='listening'&&!recordingConfirmed} onClick={()=>update({submitted:true,response:JSON.stringify(responses)})}>Submit and check answers</Button>
 </>:<>
 {result?<><h5>Reviewed key result: {result.feedback.earned}/{result.feedback.max}</h5><p><strong>Next step:</strong> {result.feedback.next}</p>
 <details className="sl-disclosure" open={task.items.length<=3}><summary>Review individual answers</summary>{task.items.map((i,n)=><div className="sl-card sl-stack" key={i.id}><strong>{n+1}. {i.prompt} · {result.outcomes[n]?.correct?i.marks:0}/{i.marks}</strong><p>Your response: {i.kind==='match'?task.options?.find(o=>o.id===valueFor(i.id))?.label??'Blank':valueFor(i.id)||'Blank'}</p><p>Reviewed answer: {objectiveKeyLabel(task,i)}</p>{!result.outcomes[n]?.correct&&<p>{i.repair}</p>}</div>)}</details>
 {save&&<Button disabled={!eligible||busy||saved} onClick={()=>void record()}>{saved?'Objective result saved':'Save objective result'}</Button>}
 </>:<p role="status">Recovered responses are inconsistent. Skip this activity and try a fresh attempt.</p>}
 <p className="sl-help">Checked against the reviewed answers. Spelling, case and accents count.</p>
 </>}
 {message&&<p role="status">{message}</p>}
 </section>;
}
