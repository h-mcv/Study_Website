import {preferredAnswerMode} from './saved-practice';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Button,Checkbox,RadioGroup,TextArea} from '../../ui/controls';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import './question.css';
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
export function WrittenMaterialQuestionActivity({question,request,save,sessionId,draftBinding,uncertainRecovery=false,onSelfCheck,onExitWarning,subjectName='',defaultMode,solutionLabel='Reviewed solution',allowModeSwitch=true}:{onExitWarning?:((warning:string|undefined)=>void)|undefined;onSelfCheck?:(result:MaterialSelfCheck|undefined)=>void;subjectName?:string;defaultMode?:'paper'|'online';solutionLabel?:string;allowModeSwitch?:boolean;question:SourceQuestion|undefined;request:ReturnType<typeof createStudyAiJson>|undefined;save:SavePlanner|undefined;sessionId:string;draftBinding?:PracticeDraftBinding|undefined;uncertainRecovery?:boolean}){
 const {draft,update,restored,failed,enabled}=usePracticeDraft(draftBinding,'',uncertainRecovery,defaultMode??preferredAnswerMode(question?.prompt??'',subjectName));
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
 const exitWarning=busy?'This answer is still being processed. Leave this activity anyway?':feedback&&!saved?'This mark has not been saved. Leave this activity anyway?':writtenFeedback?'Your written feedback will be lost. Leave this activity anyway?':image&&!submitted?'Your uploaded answer photo will be lost. Leave this activity anyway?':!enabled&&!submitted&&response.trim()?'Your unsaved answer will be lost if you leave. Continue?':undefined;
 useEffect(()=>{onExitWarning?.(exitWarning);return()=>onExitWarning?.(undefined);},[onExitWarning,exitWarning]);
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
 const aiSupported=markSupported||writtenSupported;
 const canReveal=(!!question.solution||!!question.archive)&&assistance!=='revealed';
 const canRemind=question.losses.length>0&&assistance==='none';
 const ownAnswer=mode==='online'&&response?response:'';
 return <section className="sl-card sl-stack study-question" aria-label="Reviewed material question">
  {enabled&&(failed||restored)&&<p className="study-question-note" role="status">{failed?'Draft storage unavailable. Keep a copy of your work.':'Draft restored. Photos and unsaved feedback are not retained.'}</p>}
  {assistance==='unknown'&&<p className="study-question-note" role="status">The previous assistance state could not be recovered. Use self-check for this resumed question; AI marking and written feedback are disabled. Choose a fresh activity for independent assessment.</p>}
  <div className="study-question-paper">
   <div className="study-question-head"><h4>Question</h4>{question.maxMarks!==null&&<span className="study-question-marks">{question.maxMarks} marks</span>}</div>
   <p className="study-question-text">{question.prompt}</p>
   {referenceOnly&&<p className="sl-help">Complete the question, then check the marking scheme.</p>}
  </div>
  {question.archive&&<ArchiveQuestionPage key={question.archive.paperId+':'+question.archive.paperPage} archive={question.archive} onReady={setArchiveReady} questionImage={questionImage} onQuestionImage={changeReference} disabled={busy||submitted} allowReferenceImage={!referenceOnly&&(markSupported||writtenSupported)}/>}
  {!submitted?<>
   {allowModeSwitch&&<div className="study-answer-mode" role="group" aria-label="How will you answer?">{(['online','paper'] as const).map(id=><NativeButton unstyled type="button" key={id} aria-pressed={mode===id} disabled={busy} onClick={()=>{if(mode!==id)update({mode:id});}}>{id==='online'?'Type it':'On paper'}</NativeButton>)}</div>}
   {mode==='paper'?<div className="study-paper-answer"><p>Complete this question on paper, including any workings or diagrams.</p><Checkbox label="I finished my attempt on paper" checked={paperReady} disabled={busy} onChange={setPaperReady}/>
    {markSupported&&<><label className="sl-field"><span className="sl-label">Photograph your completed answer</span><NativeInput type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void choose(file);}}/></label>{image&&<><img src={'data:image/jpeg;base64,'+image.data} alt="Prepared answer" style={{maxWidth:'100%',maxHeight:280,objectFit:'contain'}}/><Button variant="outline" disabled={busy} onClick={()=>setImage(null)}>Remove photo</Button></>}</>}
   </div>:<TextArea label="Answer and workings" rows={7} maxLength={10000} disabled={busy} value={response} placeholder="Write your answer here" onChange={e=>update({response:e.target.value})}/>}
   {aiSupported&&question.archive&&<><p className="sl-help">If any diagram or data is missing, use self-check instead.</p><Checkbox label="The reviewed question text and any selected reference image contain all the data needed to assess my answer" checked={archiveContext} disabled={busy||!archiveReady} onChange={setArchiveContext}/></>}
   {mode==='paper'&&!imagesFit&&<p role="status">The two images exceed the combined budget. Re-select your answer photo to compress it with the reference, or remove the reference if the text is sufficient.</p>}
   {assistance==='cue'&&<div className="study-question-cue"><p><strong>Guided practice</strong> — a reminder is visible; marks will be recorded as assisted practice.</p><ul>{[...new Set(question.losses.map(l=>l.category))].map(category=><li key={category}>{category==='slip'?'Check arithmetic, signs, units and transcription carefully.':category==='forgotten'?'Check every requirement in the question before submitting.':category==='incorrect'?'Recall the relevant principle and choose your method before calculating.':category==='not-attempted'?'Make a genuine start and show what you know.':'Review each part of the question carefully.'}</li>)}</ul></div>}
   <div className="study-answer-actions">
    {markSupported&&<Button disabled={!canMark||busy||!ready||mode==='paper'&&!image||mode==='online'&&response.length>3000} onClick={()=>void mark()}>Mark my attempt</Button>}
    <Button variant={markSupported?'outline':'primary'} disabled={busy||!ready} onClick={()=>setSubmitted(true)}>Check it myself</Button>
    {writtenSupported&&mode==='online'&&<Button variant="ghost" disabled={!canWritten||busy||!ready} onClick={()=>void written()}>Get written feedback</Button>}
    {busy&&pending.current&&<Button variant="outline" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);}}>Cancel marking</Button>}
   </div>
   {!ready&&<p className="sl-help">{mode==='paper'?'Tick the box once you have finished on paper.':'Write an answer to unlock marking and checking.'}</p>}
   {markSupported&&mode==='online'&&response.length>3000&&<p className="sl-help">This answer exceeds the 3,000-character marking limit. Use written feedback or self-check instead.</p>}
   {aiSupported&&<p className="sl-help study-question-privacy">{markSupported?'Marking and feedback send':'Feedback sends'} your answer, the marking guidance and any images you add to AI. Leave out personal details.{markSupported?' Marks are estimates.':' No mark is awarded.'}</p>}
   {(canRemind||canReveal)&&<details className="study-stuck"><summary>Stuck?</summary><div className="study-answer-actions">
    {canRemind&&<Button variant="outline" size="sm" disabled={busy} onClick={()=>{if(window.confirm('Show a reminder of previous mistake types? This changes the attempt to guided practice.'))update({assistance:'cue'});}}>Show previous mistake reminder</Button>}
    {canReveal&&<Button variant="outline" size="sm" disabled={busy} onClick={()=>{if(window.confirm('Reveal the solution for guided learning instead of an independent attempt?'))reveal();}}>Show solution for help</Button>}
   </div></details>}
  </>:<>
   <div className="study-result">
    {feedback?<p className="study-result-mark"><strong>{feedback.earned}/{feedback.max}</strong><span>{assistance==='cue'?'Guided practice — estimated mark':'Estimated practice mark'}</span></p>
     :<p className="study-result-title">{assistance==='revealed'?'Guided learning — solution revealed before submission.':writtenFeedback?(assistance==='cue'?'Guided written feedback — no marks awarded.':'Formative written feedback — no marks awarded.'):restored?'Recovered submitted attempt — review the solution below; any unsaved AI feedback is unavailable.':'Now compare your answer with the solution, then finish the task.'}</p>}
    {feedback&&<p><strong>Next step:</strong> {feedback.next}</p>}
    {feedback&&save&&<div className="study-answer-actions"><Button disabled={busy||saved} onClick={()=>void record()}>{saved?'Practice result saved':'Save estimated practice result'}</Button>{saved&&<Button variant="outline" disabled={busy} onClick={()=>void changeDispute()}>{disputed?'Restore estimate eligibility':'Dispute saved estimate'}</Button>}</div>}
    {disputed&&<p role="status">Disputed estimate — not used as independent evidence.</p>}
   </div>
   {feedback&&<><details className="sl-disclosure"><summary>Full marking breakdown</summary><ul>{feedback.points.map(p=><li key={p.criterion}>{p.criterion}: {p.awarded}/{p.available} · {p.feedback}{p.schemeExcerpt&&<p className="sl-help">Marking guidance: “{p.schemeExcerpt}”</p>}{p.answerExcerpt&&<p className="sl-help">Your answer: “{p.answerExcerpt}”</p>}</li>)}</ul></details><p className="sl-help">AI estimate, not a teacher mark. Leave an inaccurate result unsaved or dispute it.</p></>}
   {writtenFeedback&&<section className="sl-card sl-stack" aria-label="Written feedback"><h5>Feedback on your writing</h5><p><strong>Next revision task:</strong> {writtenFeedback.next}</p><details className="sl-disclosure"><summary>Detailed feedback</summary>{writtenFeedback.observations.map(o=><div key={o.criterion} className="sl-stack"><strong>{o.kind==='strength'?'Strength':'Improvement'} · {o.criterion}</strong><p>{o.feedback}</p><p className="sl-help">Reference: “{o.referenceExcerpt}”</p>{o.answerExcerpt&&<p className="sl-help">Your answer: “{o.answerExcerpt}”</p>}<p>{o.revision}</p></div>)}</details><p className="sl-help">AI feedback may be inaccurate. No mark is saved.</p></section>}
   {!referenceOnly&&(feedback||writtenFeedback?<>
     {ownAnswer&&<details className="sl-disclosure"><summary>Your response</summary><p className="study-question-text">{ownAnswer}</p></details>}
     <details className="sl-disclosure"><summary>{solutionLabel}</summary><p className="study-question-text">{question.solution||'No solution saved. Check your original resource or ask your teacher.'}</p></details>
    </>:<div className={'study-compare'+(ownAnswer?' two':'')}>
     {ownAnswer&&<div><h5>Your answer</h5><p>{ownAnswer}</p></div>}
     <div className="study-compare-solution"><h5>{solutionLabel}</h5><p>{question.solution||'No solution saved. Check your original resource or ask your teacher.'}</p></div>
    </div>)}
   {referenceOnly&&ownAnswer&&<details className="sl-disclosure" open><summary>Your response</summary><p className="study-question-text">{ownAnswer}</p></details>}
   {question.archive&&<ArchiveSchemeReview archive={question.archive}/>}
   {referenceOnly&&assistance==='none'&&<div className="sl-card sl-stack"><p>When would you like to try this question again?</p><RadioGroup label="After self-check" options={[{id:'compared',label:'I compared and corrected my work; revisit in three days'},{id:'retry',label:'I compared my work and need another attempt tomorrow'}]} value={draft.materialCheck??''} onChange={v=>{if(v==='compared'||v==='retry')update({materialCheck:v});}}/><Button variant="outline" disabled={!draft.materialCheck} onClick={()=>update({materialCheck:undefined})}>Clear self-check choice</Button><p className="sl-help">This is a self-reported next-step preference, not a score. Finish and save the study session to record it.</p></div>}
   <details className="sl-disclosure"><summary>Source and previous results</summary><p>Source reference: {question.archive&&indexedPaperComponent(question.archive.paperId)?`${indexedPaperComponent(question.archive.paperId)} · `:''}{question.reference}</p>
   {question.teacherMarks!==null&&<p>Original teacher-awarded marks: {question.teacherMarks}/{question.maxMarks}</p>}
   {question.losses.length>0&&<details className="sl-disclosure"><summary>Previous lost marking points</summary><ul>{question.losses.map((l,i)=><li key={i}>{l.marks} marks · {l.category} · {l.description}</li>)}</ul></details>}
   </details>
  </>}
  {busy&&<p role="status">Processing your attempt…</p>}{message&&<p role="status">{message}</p>}
 </section>;
}


export function MaterialQuestionActivity(props:Parameters<typeof WrittenMaterialQuestionActivity>[0]){
 return props.question?.objectiveTask?<ObjectiveTaskActivity question={props.question} save={props.save} sessionId={props.sessionId} draftBinding={props.draftBinding} uncertainRecovery={props.uncertainRecovery??false} onExitWarning={props.onExitWarning}/>:props.question?.rubric?<ReviewedRubricActivity question={props.question} save={props.save} sessionId={props.sessionId} draftBinding={props.draftBinding} uncertainRecovery={props.uncertainRecovery??false} onExitWarning={props.onExitWarning}/>:<WrittenMaterialQuestionActivity {...props}/>;
}
