import {useCallback,useEffect,useRef,useState} from 'react';
import {Button,Checkbox,RadioGroup,TextArea} from '../../ui/controls';
import {NativeInput} from '../../ui/native-controls';
import {ArchiveQuestionPage} from './ArchiveQuestionPage';
import {ReviewedRubricActivity} from './ReviewedRubricActivity';
import {ObjectiveTaskActivity} from './ObjectiveTaskActivity';
import {indexedPaperComponent} from './exam-question-index';
import {type MaterialSelfCheck} from './material-self-check';
import {ArchiveSchemeReview} from './ArchiveSchemeReview';
import {type SourceQuestion} from './study-materials';
import {usePracticeDraft,type PracticeDraftBinding} from './usePracticeDraft';
import {MAX_STUDY_AI_IMAGE_BASE64,type createStudyAiJson,type StudyAiImage} from '../../data/study-ai-json';
import {type SavePlanner} from '../planner/PlannerWorkspace';
import {compressMathsPhoto} from '../assistant/maths-photo';
import {requestPracticeMark,markFeedbackForStorage,type MarkFeedback} from '../papers/practice-marking';
import {requestExtendedFeedback,type ExtendedResponseFeedback} from './extended-response-feedback';
function WrittenMaterialQuestionActivity({question,request,save,sessionId,draftBinding,uncertainRecovery=false,onSelfCheck}:{onSelfCheck?:(result:MaterialSelfCheck|undefined)=>void;question:SourceQuestion|undefined;request:ReturnType<typeof createStudyAiJson>|undefined;save:SavePlanner|undefined;sessionId:string;draftBinding?:PracticeDraftBinding|undefined;uncertainRecovery?:boolean}){
 const {draft,update,restored,failed,enabled}=usePracticeDraft(draftBinding,'',uncertainRecovery);
 const {mode,response,submitted,assistance}=draft;
 const [paperReady,setPaperReady]=useState(false);
 const setSubmitted=(value:boolean)=>update({submitted:value});
 const [image,setImage]=useState<StudyAiImage|null>(null),[busy,setBusy]=useState(false),[feedback,setFeedback]=useState<MarkFeedback|null>(null),[attemptId,setAttemptId]=useState(''),[saved,setSaved]=useState(false),[message,setMessage]=useState('');
 const [writtenFeedback,setWrittenFeedback]=useState<ExtendedResponseFeedback|null>(null);
 const [disputed,setDisputed]=useState(false);
 const [archiveReady,setArchiveReady]=useState(false),[archiveContext,setArchiveContext]=useState(false),[questionImage,setQuestionImage]=useState<StudyAiImage|null>(null);
 const changeReference=useCallback((value:StudyAiImage|null)=>{setQuestionImage(value);setArchiveContext(false);},[]);
 const pending=useRef<AbortController|null>(null),generation=useRef(0);
 useEffect(()=>()=>{pending.current?.abort();generation.current++;},[]);
 const multiPage=question?.archive?.paperEndPage!==undefined;
 const referenceOnly=question?.referenceOnly===true;
 const markSupported=!referenceOnly&&!multiPage&&!!request&&!!question?.solution.trim()&&question.prompt.length<=2200&&question.solution.length<=3500&&question.maxMarks!==null&&question.maxMarks<=400;
 const imagesFit=(questionImage?.data.length??0)+(image?.data.length??0)<=MAX_STUDY_AI_IMAGE_BASE64;
 const canMark=assistance!=='unknown'&&markSupported&&(!question?.archive||archiveReady&&archiveContext)&&(mode==='online'||imagesFit);
 const writtenSupported=!referenceOnly&&!multiPage&&!!request&&!!question?.solution.trim();
 const canWritten=assistance!=='unknown'&&writtenSupported&&mode==='online'&&(!question?.archive||archiveReady&&archiveContext&&!questionImage);
 useEffect(()=>{onSelfCheck?.(referenceOnly&&submitted&&assistance==='none'?draft.materialCheck:undefined);return()=>onSelfCheck?.(undefined);},[onSelfCheck,referenceOnly,submitted,assistance,draft.materialCheck]);
 const ready=mode==='paper'?paperReady:!!response.trim();
 function reveal(){update({assistance:'revealed',submitted:true});}
 async function choose(file:File){
  const current=++generation.current;setBusy(true);setMessage('');setImage(null);
  try{const photo=await compressMathsPhoto(file,questionImage?MAX_STUDY_AI_IMAGE_BASE64-questionImage.data.length:MAX_STUDY_AI_IMAGE_BASE64);if(current===generation.current)setImage(photo);}
  catch(e){if(current===generation.current)setMessage(e instanceof Error?e.message:'Could not prepare answer photo.');}
  finally{if(current===generation.current)setBusy(false);}
 }
 async function mark(){
  if(!question||!request||!canMark||question.maxMarks===null||busy||submitted||assistance==='revealed'||!ready||mode==='paper'&&!image||mode==='online'&&response.length>3000||pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{
   const result=await requestPracticeMark({question:question.prompt,scheme:question.solution,answer:mode==='online'?response:'',max:question.maxMarks,...(questionImage?{questionImage}:{}),...(mode==='paper'&&image?{image}:{})},request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'&&'feedback' in result&&result.feedback){setFeedback(result.feedback);setAttemptId(crypto.randomUUID());setSubmitted(true);}
   else setMessage('message' in result?String(result.message):'Marking unavailable. Try again or use self-check.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Marking unavailable. Your original question is unchanged.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 async function written(){
  if(!question||!request||!canWritten||!ready||busy||submitted||assistance==='revealed'||pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{
   const result=await requestExtendedFeedback({question:question.prompt,reference:question.solution,answer:response},request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'&&'feedback' in result&&result.feedback){setWrittenFeedback(result.feedback);setSubmitted(true);}
   else setMessage('message' in result?String(result.message):'Written feedback unavailable. Try again or use self-check.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Written feedback unavailable. Your original response is unchanged.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 async function record(){
  if(!question||referenceOnly||!save||!feedback||!attemptId||saved||busy||assistance==='revealed')return;
  setBusy(true);setMessage('');
  try{if(await save({kind:'record-material-attempt',questionId:question.id,questionReviewedAt:question.reviewedAt,expectedSections:[...question.sectionIds],attemptId,sessionId,mode,assistance:assistance==='cue'?'cue':'none',feedback:markFeedbackForStorage(feedback)}))setSaved(true);else setMessage('Save not confirmed. Check the planner status before continuing.');}
  catch{setMessage('Save not confirmed. Your result remains available for review.');}
  finally{setBusy(false);}
 }
 async function changeDispute(){
  if(!question||!save||!saved||busy||!attemptId)return;
  const desired=!disputed;
  setBusy(true);setMessage('');
  try{
   if(await save({kind:'set-material-attempt-disputed',questionId:question.id,attemptId,disputed:desired})){setDisputed(desired);setMessage(desired?'Estimate retained in history but excluded from independent learning decisions.':'Estimate restored to eligible practice evidence; it remains AI-estimated.');}
   else setMessage('Change not confirmed. Check the planner status.');
  }catch{setMessage('Change not confirmed. Your original estimate is unchanged.');}
  finally{setBusy(false);}
 }
 if(!question)return <p role="status">This question is no longer available. Skip this activity.</p>;
 return <section className="sl-card sl-stack" aria-label="Reviewed material question">
  {enabled&&<p className="sl-help">{failed?'Draft storage unavailable; keep a copy before leaving.':restored?'Local answer restored. Photos, previous AI feedback and unsaved estimated marks are not restored.':'Typed answers and assistance status are kept temporarily in this browser tab until you finish or skip the activity.'}</p>}
  {assistance==='unknown'&&<p role="status">The previous assistance state could not be recovered. Use self-check for this resumed question; AI marking and written feedback are disabled. Choose a fresh activity for independent assessment.</p>}
  <h4>Question</h4>{referenceOnly&&<p className="sl-help">Original-paper practice. Complete the selected question before opening the marking scheme. No transcription or AI marking is needed.</p>}<p style={{whiteSpace:'pre-wrap'}}>{question.prompt}</p>
  {question.maxMarks!==null&&<p>{question.maxMarks} marks</p>}
  {question.archive&&<ArchiveQuestionPage key={question.archive.paperId+':'+question.archive.paperPage} archive={question.archive} onReady={setArchiveReady} questionImage={questionImage} onQuestionImage={changeReference} disabled={busy||submitted} allowReferenceImage={!referenceOnly&&(markSupported||writtenSupported)}/>}
  {!submitted?<><RadioGroup label="Answer method" options={[{id:'paper',label:'On paper'},{id:'online',label:'Type your answer'}]} value={mode} disabled={busy} onChange={v=>{if(v==='paper'||v==='online')update({mode:v});}}/>
   {mode==='paper'?<><Checkbox label="I finished my attempt on paper" checked={paperReady} disabled={busy} onChange={setPaperReady}/>
    {markSupported&&<><label className="sl-field"><span className="sl-label">Photograph your completed answer</span><NativeInput type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void choose(file);}}/></label>{image&&<><img src={'data:image/jpeg;base64,'+image.data} alt="Prepared answer" style={{maxWidth:'100%',maxHeight:280,objectFit:'contain'}}/><Button variant="outline" disabled={busy} onClick={()=>setImage(null)}>Remove photo</Button></>}</>}
   </>:<TextArea label="Answer and workings" rows={6} maxLength={10000} disabled={busy} value={response} onChange={e=>update({response:e.target.value})}/>}
   {(markSupported||writtenSupported)&&question.archive&&<><p className="sl-help">Compare the saved question text with the original page. Optionally include the original page as visual context using the control above. If a necessary diagram or table is missing or illegible in the supplied text and selected image, use self-check rather than estimated marking.</p><Checkbox label="The reviewed question text and any selected reference image contain all the data needed to assess my answer" checked={archiveContext} disabled={busy||!archiveReady} onChange={setArchiveContext}/></>}
   {mode==='paper'&&!imagesFit&&<p role="status">The two images exceed the combined budget. Re-select your answer photo to compress it with the reference, or remove the reference if the text is sufficient.</p>}
   {markSupported&&<><p className="sl-help">AI marking sends the selected response, any selected original question page and reviewed marking guidance to the existing AI service. Crop names and personal details. Marks are estimates, not teacher-awarded marks.</p><Button disabled={!canMark||busy||!ready||mode==='paper'&&!image||mode==='online'&&response.length>3000} onClick={()=>void mark()}>Mark my attempt</Button></>}
   {markSupported&&mode==='online'&&response.length>3000&&<p className="sl-help">This answer exceeds the 3,000-character marking limit. Use written feedback or self-check instead.</p>}
   {writtenSupported&&mode==='online'&&<><p className="sl-help">Optional formative written feedback sends your typed answer, reviewed question and reference text to the existing AI service. Remove personal details. It does not award marks or change your learning history. Any required visual information must be available in the reviewed text.</p><Button variant="outline" disabled={!canWritten||busy||!ready} onClick={()=>void written()}>Request written feedback</Button></>}
   {question.losses.length>0&&assistance==='none'&&<Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Show a reminder of previous mistake types? This changes the attempt to guided practice.'))update({assistance:'cue'});}}>Show previous mistake reminder</Button>}
   {assistance==='cue'&&<div className="sl-card sl-stack"><p><strong>Guided practice</strong> — a reminder is visible; marks will be recorded as assisted practice.</p><ul>{[...new Set(question.losses.map(l=>l.category))].map(category=><li key={category}>{category==='slip'?'Check arithmetic, signs, units and transcription carefully.':category==='forgotten'?'Check every requirement in the question before submitting.':category==='incorrect'?'Recall the relevant principle and choose your method before calculating.':category==='not-attempted'?'Make a genuine start and show what you know.':'Review each part of the question carefully.'}</li>)}</ul></div>}
   <Button variant="outline" disabled={busy||!ready} onClick={()=>setSubmitted(true)}>Submit for self-check</Button>
   {(question.solution||question.archive)&&<Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Reveal the solution for guided learning instead of an independent attempt?'))reveal();}}>Show solution for help</Button>}
   {busy&&pending.current&&<Button variant="outline" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);}}>Cancel marking</Button>}
  </>:<>
   {assistance==='revealed'?<p>Guided learning — solution revealed before submission.</p>:feedback?<p>{assistance==='cue'?'Guided practice — estimated mark:':'Estimated practice mark:'} {feedback.earned}/{feedback.max}</p>:writtenFeedback?<p>{assistance==='cue'?'Guided written feedback':'Formative written feedback'} — no marks awarded.</p>:<p>{restored?'Recovered submitted attempt — review the solution below; any unsaved AI feedback is unavailable.':'Attempt submitted for self-check.'}</p>}
   {mode==='online'&&response&&<details className="sl-disclosure"><summary>Your response</summary><p style={{whiteSpace:'pre-wrap'}}>{response}</p></details>}
   {feedback&&<><p><strong>Next step:</strong> {feedback.next}</p><details className="sl-disclosure"><summary>Full marking breakdown</summary><ul>{feedback.points.map(p=><li key={p.criterion}>{p.criterion}: {p.awarded}/{p.available} · {p.feedback}{p.schemeExcerpt&&<p className="sl-help">Marking guidance: “{p.schemeExcerpt}”</p>}{p.answerExcerpt&&<p className="sl-help">Your answer: “{p.answerExcerpt}”</p>}</li>)}</ul></details>{save&&<Button disabled={busy||saved} onClick={()=>void record()}>{saved?'Practice result saved':'Save estimated practice result'}</Button>}{save&&saved&&<Button variant="outline" disabled={busy} onClick={()=>void changeDispute()}>{disputed?'Restore estimate eligibility':'Dispute saved estimate'}</Button>}{disputed&&<p role="status">Disputed estimate — not used as independent evidence.</p>}<p className="sl-help">If the estimate appears inaccurate, leave it unsaved or dispute it here after saving. Saved disputes can also be managed in Study materials. Exact text quotations are checked for typed-only assessments. Image-based estimates remain provisional. This is not a teacher-verified mark.</p></>}
   {writtenFeedback&&<section className="sl-card sl-stack" aria-label="Written feedback"><h5>Feedback on your writing</h5>{writtenFeedback.observations.map(o=><div key={o.criterion} className="sl-stack"><strong>{o.kind==='strength'?'Strength':'Improvement'} · {o.criterion}</strong><p>{o.feedback}</p><p className="sl-help">Reference: “{o.referenceExcerpt}”</p>{o.answerExcerpt&&<p className="sl-help">Your answer: “{o.answerExcerpt}”</p>}<p>{o.revision}</p></div>)}<p><strong>Next revision task:</strong> {writtenFeedback.next}</p><p className="sl-help">AI-generated feedback may be mistaken even when quotations are checked. Compare it with your reviewed materials or teacher advice. No grade or mastery result is saved.</p></section>}
   {!referenceOnly&&<details className="sl-disclosure" open={!feedback&&!writtenFeedback}><summary>Reviewed solution</summary><p style={{whiteSpace:'pre-wrap'}}>{question.solution||'No solution saved. Check your original resource or ask your teacher.'}</p></details>}
   {question.archive&&<ArchiveSchemeReview archive={question.archive}/>}
   {referenceOnly&&assistance==='none'&&<div className="sl-card sl-stack"><p>After comparing your completed attempt with the full marking scheme, choose when you need to revisit this question.</p><RadioGroup label="After self-check" options={[{id:'compared',label:'I compared and corrected my work; revisit in three days'},{id:'retry',label:'I compared my work and need another attempt tomorrow'}]} value={draft.materialCheck??''} onChange={v=>{if(v==='compared'||v==='retry')update({materialCheck:v});}}/><Button variant="outline" disabled={!draft.materialCheck} onClick={()=>update({materialCheck:undefined})}>Clear self-check choice</Button><p className="sl-help">This is a self-reported next-step preference, not a score. Finish and save the study session to record it.</p></div>}
   <p>Source reference: {question.archive&&indexedPaperComponent(question.archive.paperId)?`${indexedPaperComponent(question.archive.paperId)} · `:''}{question.reference}</p>
   {question.teacherMarks!==null&&<p>Original teacher-awarded marks: {question.teacherMarks}/{question.maxMarks}</p>}
   {question.losses.length>0&&<details className="sl-disclosure"><summary>Previous lost marking points</summary><ul>{question.losses.map((l,i)=><li key={i}>{l.marks} marks · {l.category} · {l.description}</li>)}</ul></details>}
   <p className="sl-help">Self-checks, qualitative written feedback and revealed solutions are not saved as marked evidence. Guided reminders are stored as assisted practice; they do not increase the independent repeat interval. An AI-marked repeat does not establish independent mastery of a new question.</p>
  </>}
  {busy&&<p role="status">Processing your attempt…</p>}{message&&<p role="status">{message}</p>}
 </section>;
}


export function MaterialQuestionActivity(props:Parameters<typeof WrittenMaterialQuestionActivity>[0]){
 return props.question?.objectiveTask?<ObjectiveTaskActivity question={props.question} save={props.save} sessionId={props.sessionId} draftBinding={props.draftBinding} uncertainRecovery={props.uncertainRecovery??false}/>:props.question?.rubric?<ReviewedRubricActivity question={props.question} save={props.save} sessionId={props.sessionId} draftBinding={props.draftBinding} uncertainRecovery={props.uncertainRecovery??false}/>:<WrittenMaterialQuestionActivity {...props}/>;
}
