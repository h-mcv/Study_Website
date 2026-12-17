import {useEffect,useRef,useState} from 'react';
import {Button,Checkbox,RadioGroup,TextInput,TextArea} from '../../ui/controls';
import {preferredAnswerMode} from './saved-practice';
import {LocalPracticeAudio} from './LocalPracticeAudio';
import {usePracticeDraft,type PracticeDraftBinding} from './usePracticeDraft';
import {assessReviewedRubric,rubricLabel,type RubricOrigin} from './reviewed-rubric';
import type {SourceQuestion} from './study-materials';
import type {SavePlanner} from '../planner/PlannerWorkspace';

export function ReviewedRubricActivity({question,save,sessionId,draftBinding,uncertainRecovery=false,onExitWarning}:{onExitWarning?:((warning:string|undefined)=>void)|undefined;question:SourceQuestion;save:SavePlanner|undefined;sessionId:string;draftBinding?:PracticeDraftBinding|undefined;uncertainRecovery?:boolean}){
 const {draft,update,restored,failed}=usePracticeDraft(draftBinding,'',uncertainRecovery,preferredAnswerMode(question.prompt));
 const [ready,setReady]=useState(false),[scores,setScores]=useState<Record<string,string>>({}),[origin,setOrigin]=useState<RubricOrigin>('self-rubric'),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false),attemptId=useRef('');
 const warning=busy?'These marks are still being saved. Leave this activity anyway?':!saved&&(!draftBinding&&draft.response.trim()||Object.values(scores).some(v=>v.trim()))?'Your entered marks have not been saved. Leave this activity anyway?':undefined;
 useEffect(()=>{onExitWarning?.(warning);return()=>onExitWarning?.(undefined);},[onExitWarning,warning]);
 const rubric=question.rubric;
 if(!rubric)return <p role="status">This reviewed rubric is unavailable.</p>;
 const result=assessReviewedRubric(rubric,rubric.criteria.map(c=>({id:c.id,awarded:scores[c.id]!==undefined&&scores[c.id]!.trim()!==''?Number(scores[c.id]):null})));
 const eligible=draft.submitted&&(draft.assistance==='none'||draft.assistance==='cue')&&!failed;
 async function record(){
  if(!save||!result||!eligible||!confirmed||pending.current||saved)return;
  pending.current=true;setBusy(true);setMessage('');
  if(!attemptId.current)attemptId.current=crypto.randomUUID();
  try{
   if(await save({kind:'record-material-rubric-attempt',questionId:question.id,questionReviewedAt:question.reviewedAt,expectedSections:[...question.sectionIds],attemptId:attemptId.current,sessionId,assistance:draft.assistance==='cue'?'cue':'none',origin,scores:result.scores,confirmedSameResponse:true})){setSaved(true);setMessage('Rubric result saved.');}
   else setMessage('Save not confirmed. Check account status before retrying.');
  }catch{setMessage('Save not confirmed. Your awards are still available for review.');}
  finally{pending.current=false;setBusy(false);}
 }
 return <section className="sl-card sl-stack" aria-label="Reviewed rubric practice">
 <h4>{rubric.modality==='speaking'?'Oral practice':rubric.modality.charAt(0).toUpperCase()+rubric.modality.slice(1)+' practice'}</h4>
 <p style={{whiteSpace:'pre-wrap'}}>{question.prompt}</p>
 <p>{question.maxMarks} marks available</p>
 {restored&&<p className="sl-help">Local submission state restored. Awards and recordings must be entered again if not saved.</p>}
 {failed&&<p role="status">Draft storage failed. You can compare the criteria, but saving assessment evidence is disabled for this activity.</p>}
 {draft.assistance==='unknown'&&<p role="status">The earlier assistance state could not be established. You may self-check but cannot save an assessment from this recovered attempt.</p>}
 {rubric.modality==='listening'&&<LocalPracticeAudio locked={draft.submitted||ready} review={draft.submitted} onChange={()=>setReady(false)}/>}
 {!draft.submitted?<>
 <p>{rubric.modality==='practical'?'Use the teacher-approved procedure and supervision. Do not carry out an experiment unsupervised.':rubric.modality==='speaking'||rubric.modality==='performance'?'Complete the task aloud or using your instrument or other appropriate materials.':'Complete the task using the reviewed prompt and appropriate authorised materials.'}</p>
 {rubric.modality==='written'&&<><Button variant="outline" onClick={()=>{update({mode:draft.mode==='paper'?'online':'paper'});setReady(false);}}>{draft.mode==='paper'?'Type answer instead':'Answer on paper instead'}</Button>{draft.mode==='online'?<TextArea label="Answer and workings" rows={6} maxLength={10000} value={draft.response} onChange={e=>{update({response:e.target.value});setReady(false);}}/>:<p>Complete the question on paper.</p>}</>}
 {draft.assistance==='none'&&<Checkbox label="I used additional hints or a model during this attempt" checked={false} onChange={v=>{if(v)update({assistance:'cue'});}}/>}
 {draft.assistance==='cue'&&<p>Hints or notes used.</p>}
 <Checkbox label="I have completed the attempt and am ready to compare it with the scoring criteria" checked={ready} onChange={setReady}/>
 <Button disabled={!ready||rubric.modality==='written'&&draft.mode==='online'&&!draft.response.trim()} onClick={()=>update({submitted:true})}>Submit attempt and open criteria</Button>
 </>:<>
 {rubric.modality==='written'&&draft.mode==='online'&&draft.response&&<details><summary>Your response</summary><p style={{whiteSpace:'pre-wrap'}}>{draft.response}</p></details>}
 <h5>Reviewed scoring criteria</h5>
 {rubric.criteria.map(c=><div key={c.id} className="sl-card sl-stack"><strong>{c.label} · {c.available} available</strong><p>{c.guidance}</p><TextInput label={'Award for '+c.label} type="number" min={0} max={c.available} step={1} value={scores[c.id]??''} disabled={busy||saved} onChange={e=>{setScores(old=>({...old,[c.id]:e.target.value}));setConfirmed(false);}}/></div>)}
 <RadioGroup label="Who awarded these marks?" value={origin} disabled={busy||saved} options={[{id:'self-rubric',label:'My own self-assessment'},{id:'teacher-reported',label:'Actual teacher-awarded marks for this response'}]} onChange={v=>{if(v==='self-rubric'||v==='teacher-reported'){setOrigin(v);setConfirmed(false);}}}/>
 {result&&<div className="sl-card sl-stack"><strong>{rubricLabel(origin)}: {result.feedback.earned}/{result.feedback.max}</strong><p><strong>Next step:</strong> {result.feedback.next}</p>{result.feedback.points.filter(p=>p.awarded<p.available).map(p=><p key={p.criterion}>{p.criterion}: {p.feedback}</p>)}</div>}
 <Checkbox label={origin==='teacher-reported'?'My teacher assessed this exact completed response using these same criteria and awards':'I compared this exact completed response with the reviewed criteria and entered each award'} checked={confirmed} disabled={busy||saved} onChange={setConfirmed}/>
 {save&&<Button disabled={!eligible||!confirmed||!result||busy||saved} onClick={()=>void record()}>{saved?'Rubric result saved':'Save rubric result'}</Button>}
 <p className="sl-help">Only your reported marks are saved, not the recording or performance.</p>
 </>}
 {message&&<p role="status">{message}</p>}
 </section>;
}
