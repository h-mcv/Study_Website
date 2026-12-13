import {useEffect,useRef,useState} from 'react';
import {Button,Checkbox,SelectField,TextArea,TextInput} from '../../ui/controls';
import {NativeInput} from '../../ui/native-controls';
import type {StudyAiImage,createStudyAiJson} from '../../data/study-ai-json.ts';
import {compressMathsPhoto} from '../assistant/maths-photo';
import {requestPracticeMark,validateMarkInput,type MarkFeedback} from './practice-marking.ts';
import {readSchemePage,type MarkingSource} from './marking-source.ts';
import {documentUrl} from './paper-catalogue.ts';
import {archiveSelection,type ArchiveSelection,type MarkCapture} from '../learning/exam-evidence.ts';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {defaultPrepYear,prepSubjects,type ExamPrepSave} from '../exam-prep/exam-prep-history.ts';

export function PracticeMarking({request,onPendingChange,source,snapshot,save}:{request?:ReturnType<typeof createStudyAiJson>;onPendingChange?:((pending:boolean)=>void)|undefined;source?:MarkingSource;snapshot?:LegacyStudySnapshot;save?:ExamPrepSave}){
 const [question,setQuestion]=useState(''),[scheme,setScheme]=useState(''),[answer,setAnswer]=useState(''),[maximum,setMaximum]=useState('20');
 const [image,setImage]=useState<StudyAiImage|null>(null),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false),[feedback,setFeedback]=useState<MarkFeedback|null>(null),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null),generation=useRef(0);
 const [capture,setCapture]=useState<MarkCapture|null>(null);
 const loadedArchive=useRef<ArchiveSelection|null>(null),hasFeedback=useRef(false);
 const subjects=snapshot?prepSubjects(snapshot):[];
 const [subjectId,setSubjectId]=useState(subjects.find(row=>row.key===source?.paper.subjectId)?.id??''),[topic,setTopic]=useState(''),[year,setYear]=useState(String(snapshot?defaultPrepYear(snapshot):2027));
 const [saving,setSaving]=useState(false),[saved,setSaved]=useState(false),[saveMessage,setSaveMessage]=useState('');const savePending=useRef(false);
 const [schemeId,setSchemeId]=useState(source?.preferred??''),[schemePage,setSchemePage]=useState('1'),[reading,setReading]=useState(false),[loadedExcerpt,setLoadedExcerpt]=useState(false),[reviewed,setReviewed]=useState(false);
 const reader=useRef<AbortController|null>(null);
 const chosenScheme=source?.schemes.find(doc=>doc.id===schemeId);
 useEffect(()=>()=>{pending.current?.abort();reader.current?.abort();generation.current++;},[]);
 const dirty=!!(question||scheme||answer||maximum!=='20'||image||feedback||busy||preparing||reading||saving||topic||subjectId&&subjectId!==subjects.find(row=>row.key===source?.paper.subjectId)?.id);
 useEffect(()=>{onPendingChange?.(dirty);return()=>onPendingChange?.(false);},[dirty,onPendingChange]);
 const locked=busy||preparing||reading||saving||feedback!==null;
 const input={question,scheme,answer,max:Number(maximum),...(image?{image}:{})};
 async function choose(file:File){
  const current=++generation.current;setImage(null);setPreparing(true);setMessage('');
  try{const photo=await compressMathsPhoto(file);if(current===generation.current)setImage(photo);}
  catch(error){if(current===generation.current)setMessage(error instanceof Error?error.message:'Could not prepare photo.');}
  finally{if(current===generation.current)setPreparing(false);}
 }
 async function loadExcerpt(){
  if(!chosenScheme||locked||reader.current)return;
  if(scheme.trim()&&!window.confirm('Replace the current excerpt with text from this scheme page?'))return;
  const controller=new AbortController();reader.current=controller;setReading(true);setMessage('');
  try{
   const result=await readSchemePage(chosenScheme,Number(schemePage),controller.signal);
   if(reader.current!==controller||controller.signal.aborted)return;
   loadedArchive.current=source?archiveSelection(source.paper,chosenScheme,Number(schemePage),source.page):null;
   setScheme(result.text);setLoadedExcerpt(true);setReviewed(false);
   setMessage(result.truncated?'Page text truncated to 3,500 characters. Edit or replace it with the relevant complete excerpt.':'Scheme page loaded. Check and edit the excerpt for the question before requesting feedback.');
  }catch(error){if(!controller.signal.aborted)setMessage(error instanceof Error?error.message:'Could not read the scheme page.');}
  finally{if(reader.current===controller){reader.current=null;setReading(false);}}
 }
 async function mark(){
  if(!request||pending.current||locked||loadedExcerpt&&!reviewed)return;
  const invalid=validateMarkInput(input);if(invalid){setMessage(invalid);return;}
  const archive=loadedArchive.current;
  const linked=reviewed&&archive&&source?.paper.id===archive.paperId&&chosenScheme?.id===archive.schemeId&&Number(schemePage)===archive.schemePage?archive:null;
  const markCapture:MarkCapture={attemptId:crypto.randomUUID(),repeated:hasFeedback.current,...(linked?{archive:linked}:{})};
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{
   const result=await requestPracticeMark(input,request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'){setCapture(markCapture);hasFeedback.current=true;setFeedback(result.feedback);}
   else if(result.status==='invalid')setMessage(result.message);
   else setMessage(result.status==='invalid-response'?'The AI returned an inconsistent or unsupported mark breakdown. Check the scheme excerpt and try again.':result.status==='rate-limited'?'The AI service is busy. Try again later.':'Feedback could not be completed.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Feedback could not be completed.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 async function record(){
  if(!save||!feedback||saved||savePending.current||!subjects.some(row=>row.id===subjectId)||!topic.trim())return;
  savePending.current=true;setSaving(true);setSaveMessage('');
  const savedCapture=capture?{attemptId:capture.attemptId,repeated:capture.repeated,...(capture.archive&&subjects.find(row=>row.id===subjectId)?.key===capture.archive.subjectKey?{archive:capture.archive}:{})}:null;
  try{if(await save({kind:'record-mark',subjectId,topic,year:Number(year),question,feedback:{...feedback,points:feedback.points.map(({schemeExcerpt:unusedScheme,answerExcerpt:unusedAnswer,...point})=>{void unusedScheme;void unusedAnswer;return point;})},...(savedCapture?{capture:savedCapture}:{})})){setSaved(true);setSaveMessage('Practice result saved to your history.');}else setSaveMessage('Save not confirmed. Review account status before retrying.');}
  catch{setSaveMessage('Practice result could not be saved.');}finally{savePending.current=false;setSaving(false);}
 }
 function reset(){if(savePending.current)return;setCapture(null);loadedArchive.current=null;hasFeedback.current=false;setYear(String(snapshot?defaultPrepYear(snapshot):2027));setSaved(false);setSaveMessage('');setTopic('');setSubjectId(subjects.find(row=>row.key===source?.paper.subjectId)?.id??'');pending.current?.abort();pending.current=null;reader.current?.abort();reader.current=null;setReading(false);setLoadedExcerpt(false);setReviewed(false);generation.current++;setBusy(false);setPreparing(false);setQuestion('');setScheme('');setAnswer('');setMaximum('20');setImage(null);setFeedback(null);setMessage('');}
 return <section className="sl-card sl-stack" aria-label="AI practice marking">
  <h3>AI answer correction</h3><p>Get an estimated practice mark against the relevant official marking scheme. Results are formative feedback, not official grades, and are not automatically saved.</p>
  {!request?<p>Sign in to a verified account to request AI marking.</p>:<>
   {source&&<section className="sl-card sl-stack" aria-label="Selected marking source"><strong>{source.paper.subjectName} · {source.paper.year} · {source.paper.label}</strong><a href={documentUrl(source.paper)+(source.page?'#page='+source.page:'')} target="_blank" rel="noopener noreferrer">Open source exam paper{source.page?' (page '+source.page+')':''}</a><p className="sl-help">Enter the exact question, including its number. Choose and verify the corresponding marking scheme and its own PDF page number; these may differ from the exam paper.</p>{source.schemes.length>0?<><SelectField label="Source marking scheme" options={[{id:'',label:'Choose a scheme'},...source.schemes.map(doc=>({id:doc.id,label:doc.label+' · '+doc.language+' · '+doc.id.split('/').at(-1)}))]} value={schemeId} disabled={locked} onChange={value=>{setSchemeId(value);setReviewed(false);}}/>{chosenScheme&&<a href={documentUrl(chosenScheme)} target="_blank" rel="noopener noreferrer">Open chosen marking scheme</a>}<TextInput label="Marking scheme PDF page" type="number" min={1} max={1000} step={1} value={schemePage} disabled={locked} onChange={event=>{setSchemePage(event.target.value);setReviewed(false);}}/><Button variant="outline" disabled={!chosenScheme||locked||!Number.isInteger(Number(schemePage))||Number(schemePage)<1||Number(schemePage)>1000} onClick={()=>void loadExcerpt()}>Read selected scheme page</Button>{reading&&<Button variant="outline" onClick={()=>{reader.current?.abort();reader.current=null;setReading(false);setMessage('Scheme reading cancelled.');}}>Cancel scheme reading</Button>}</>:<p>No compatible scheme was found in the archive. Paste the relevant marking scheme excerpt below.</p>}</section>}
   <form className="sl-stack" onSubmit={event=>{event.preventDefault();void mark();}}>
    <TextArea label="Question including number" value={question} onChange={event=>{setQuestion(event.target.value);setReviewed(false);}} maxLength={2200} rows={4} disabled={locked} required/>
    <TextArea label="Relevant marking scheme excerpt" value={scheme} onChange={event=>{setScheme(event.target.value);setReviewed(false);}} maxLength={3500} rows={5} disabled={locked} required/>
    {loadedExcerpt&&<Checkbox label="I checked that the excerpt contains the complete relevant marking scheme" checked={reviewed} disabled={locked} onChange={setReviewed}/>}
    <TextInput label="Available marks" value={maximum} onChange={event=>setMaximum(event.target.value)} type="number" min={1} max={400} step={1} disabled={locked} required/>
    <TextArea label="Your typed answer" value={answer} onChange={event=>setAnswer(event.target.value)} maxLength={3000} rows={5} disabled={locked}/>
    <label className="sl-field"><span className="sl-label">Choose answer photo (optional)</span><NativeInput type="file" accept="image/jpeg,image/png,image/webp" disabled={locked} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void choose(file);}}/></label>
    {image&&<><img src={'data:image/jpeg;base64,'+image.data} alt="Prepared answer photo" style={{maxWidth:'100%',maxHeight:280,objectFit:'contain',alignSelf:'start'}}/><Button variant="outline" disabled={locked} onClick={()=>setImage(null)}>Remove photo</Button></>}
    <p className="sl-help">Your question, excerpt, answer and selected photo are sent to the AI service only when you request feedback. Crop out names and personal details.</p>
    <div className="sl-row"><Button type="submit" disabled={locked||loadedExcerpt&&!reviewed||!!validateMarkInput(input)}>Get estimated feedback</Button>{busy&&<Button variant="outline" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);setMessage('Marking cancelled.');}}>Cancel marking</Button>}<Button variant="outline" disabled={busy||preparing||reading||saving||!dirty} onClick={()=>{if(window.confirm('Discard this question, answer and any feedback?'))reset();}}>Clear marking form</Button></div>
   </form>
   {busy&&<p role="status">Checking the answer against the marking scheme…</p>}{preparing&&<p role="status">Preparing photo locally…</p>}
   {message&&<p role="status">{message}</p>}
   {feedback&&<section className="sl-stack" aria-label="Estimated marking feedback"><h4>Estimated mark: {feedback.earned} / {feedback.max} ({Math.round(100*feedback.earned/feedback.max)}%)</h4>
    {feedback.points.map(point=><article className="sl-card sl-stack" key={point.criterion}><strong>{point.criterion} · {point.awarded} / {point.available}</strong><p>{point.feedback}</p>{point.schemeExcerpt&&<p className="sl-help">Marking guidance: “{point.schemeExcerpt}”</p>}{point.answerExcerpt&&<p className="sl-help">Your answer: “{point.answerExcerpt}”</p>}</article>)}
    {capture?.archive&&<p className="sl-help">Archive context recorded from the selected, reviewed marking scheme page. The typed question and excerpt are not independently verified, and this result will not establish unaided exam mastery.</p>}
    <h4>Worked answer</h4><p style={{whiteSpace:'pre-wrap'}}>{feedback.workedAnswer}</p><h4>What to practise next</h4><p>{feedback.next}</p><p className="sl-help">Exact text quotations are checked for typed-only assessments; image-based assessments are provisional visual interpretations. Check each award against the original scheme. This estimate is not an official grade.</p>
    {save&&snapshot&&<section className="sl-card sl-stack" aria-label="Record practice result"><h4>Save reviewed practice result</h4><p>Record the estimated mark in the original practice history. If marks were lost, also add or update the matching mistake in your notebook. Your official grade records will not change.</p><SelectField label="Practice result subject" options={[{id:'',label:'Choose an active subject'},...subjects.map(row=>({id:row.id,label:row.name}))]} value={subjectId} onChange={setSubjectId} disabled={saving||saved}/><TextInput label="Practice topic" value={topic} maxLength={150} onChange={event=>setTopic(event.target.value)} disabled={saving||saved}/><SelectField label="Practice result exam year" options={Array.from({length:10},(_,i)=>({id:String(2026+i),label:String(2026+i)}))} value={year} onChange={setYear} disabled={saving||saved}/><Button disabled={saving||saved||!subjectId||!topic.trim()} onClick={()=>void record()}>{saved?'Practice result saved':'Save practice result'}</Button>{saveMessage&&<p role="status">{saveMessage}</p>}</section>}
    <Button variant="outline" disabled={saving||saved} onClick={()=>setFeedback(null)}>Edit answer and try again</Button>
   </section>}
  </>}
 </section>;
}
