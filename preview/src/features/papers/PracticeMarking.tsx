import {useEffect,useRef,useState} from 'react';
import {Button,TextArea,TextInput} from '../../ui/controls';
import {NativeInput} from '../../ui/native-controls';
import type {StudyAiImage,createStudyAiJson} from '../../data/study-ai-json.ts';
import {compressMathsPhoto} from '../assistant/maths-photo';
import {requestPracticeMark,validateMarkInput,type MarkFeedback} from './practice-marking.ts';

export function PracticeMarking({request,onPendingChange}:{request?:ReturnType<typeof createStudyAiJson>;onPendingChange?:((pending:boolean)=>void)|undefined}){
 const [question,setQuestion]=useState(''),[scheme,setScheme]=useState(''),[answer,setAnswer]=useState(''),[maximum,setMaximum]=useState('20');
 const [image,setImage]=useState<StudyAiImage|null>(null),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false),[feedback,setFeedback]=useState<MarkFeedback|null>(null),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null),generation=useRef(0);
 useEffect(()=>()=>{pending.current?.abort();generation.current++;},[]);
 const dirty=!!(question||scheme||answer||maximum!=='20'||image||feedback||busy||preparing);
 useEffect(()=>{onPendingChange?.(dirty);return()=>onPendingChange?.(false);},[dirty,onPendingChange]);
 const locked=busy||preparing||feedback!==null;
 const input={question,scheme,answer,max:Number(maximum),...(image?{image}:{})};
 async function choose(file:File){
  const current=++generation.current;setImage(null);setPreparing(true);setMessage('');
  try{const photo=await compressMathsPhoto(file);if(current===generation.current)setImage(photo);}
  catch(error){if(current===generation.current)setMessage(error instanceof Error?error.message:'Could not prepare photo.');}
  finally{if(current===generation.current)setPreparing(false);}
 }
 async function mark(){
  if(!request||pending.current||locked)return;
  const invalid=validateMarkInput(input);if(invalid){setMessage(invalid);return;}
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{
   const result=await requestPracticeMark(input,request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready')setFeedback(result.feedback);
   else if(result.status==='invalid')setMessage(result.message);
   else setMessage(result.status==='invalid-response'?'The AI returned an inconsistent mark breakdown. Check the scheme excerpt and try again.':result.status==='rate-limited'?'The AI service is busy. Try again later.':'Feedback could not be completed.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Feedback could not be completed.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 function reset(){pending.current?.abort();pending.current=null;generation.current++;setBusy(false);setPreparing(false);setQuestion('');setScheme('');setAnswer('');setMaximum('20');setImage(null);setFeedback(null);setMessage('');}
 return <section className="sl-card sl-stack" aria-label="AI practice marking">
  <h3>AI answer correction</h3><p>Get an estimated practice mark against the relevant official marking scheme. Results are formative feedback, not official grades, and are not automatically saved.</p>
  {!request?<p>Sign in to a verified account to request AI marking.</p>:<>
   <form className="sl-stack" onSubmit={event=>{event.preventDefault();void mark();}}>
    <TextArea label="Question including number" value={question} onChange={event=>setQuestion(event.target.value)} maxLength={2200} rows={4} disabled={locked} required/>
    <TextArea label="Relevant marking scheme excerpt" value={scheme} onChange={event=>setScheme(event.target.value)} maxLength={3500} rows={5} disabled={locked} required/>
    <TextInput label="Available marks" value={maximum} onChange={event=>setMaximum(event.target.value)} type="number" min={1} max={400} step={1} disabled={locked} required/>
    <TextArea label="Your typed answer" value={answer} onChange={event=>setAnswer(event.target.value)} maxLength={3000} rows={5} disabled={locked}/>
    <label className="sl-field"><span className="sl-label">Choose answer photo (optional)</span><NativeInput type="file" accept="image/jpeg,image/png,image/webp" disabled={locked} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void choose(file);}}/></label>
    {image&&<><img src={'data:image/jpeg;base64,'+image.data} alt="Prepared answer photo" style={{maxWidth:'100%',maxHeight:280,objectFit:'contain',alignSelf:'start'}}/><Button variant="outline" disabled={locked} onClick={()=>setImage(null)}>Remove photo</Button></>}
    <p className="sl-help">Your question, excerpt, answer and selected photo are sent to the AI service only when you request feedback. Crop out names and personal details.</p>
    <div className="sl-row"><Button type="submit" disabled={locked||!!validateMarkInput(input)}>Get estimated feedback</Button>{busy&&<Button variant="outline" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);setMessage('Marking cancelled.');}}>Cancel marking</Button>}<Button variant="outline" disabled={busy||preparing||!dirty} onClick={()=>{if(window.confirm('Discard this question, answer and any feedback?'))reset();}}>Clear marking form</Button></div>
   </form>
   {busy&&<p role="status">Checking the answer against the marking scheme…</p>}{preparing&&<p role="status">Preparing photo locally…</p>}
   {message&&<p role="status">{message}</p>}
   {feedback&&<section className="sl-stack" aria-label="Estimated marking feedback"><h4>Estimated mark: {feedback.earned} / {feedback.max} ({Math.round(100*feedback.earned/feedback.max)}%)</h4>
    {feedback.points.map(point=><article className="sl-card sl-stack" key={point.criterion}><strong>{point.criterion} · {point.awarded} / {point.available}</strong><p>{point.feedback}</p></article>)}
    <h4>Worked answer</h4><p style={{whiteSpace:'pre-wrap'}}>{feedback.workedAnswer}</p><h4>What to practise next</h4><p>{feedback.next}</p><p className="sl-help">Check each award against the original scheme. This estimate has not changed your saved grades or mastery.</p><Button variant="outline" onClick={()=>setFeedback(null)}>Edit answer and try again</Button>
   </section>}
  </>}
 </section>;
}
