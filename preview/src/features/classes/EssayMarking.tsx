import { useEffect,useRef,useState } from 'react';
import { Button,ButtonGroup,Checkbox,TextArea } from '../../ui/controls';
import { NativeInput } from '../../ui/native-controls';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot';
import { type createStudyAiJson,type StudyAiImage } from '../../data/study-ai-json';
import { compressMathsPhoto } from '../assistant/maths-photo';
import { markEssay,readEssayHistory,type EssayCommand,type EssayFeedback } from './essay-marking';
import { type ClassRecord } from './class-records';

export type EssaySave=(command:EssayCommand)=>Promise<boolean>;
function Feedback({feedback}:{feedback:EssayFeedback}){
 return <div className="sl-stack"><section className="sl-card sl-stack"><h4>Overall feedback · {feedback.rating==='good'?'Good':feedback.rating==='ok'?'Developing':'Needs practice'}</h4><p>{feedback.overallComment}</p><p className="sl-help">AI formative feedback, not an official examination mark.</p></section>
 <details className="sl-disclosure"><summary>Original essay / transcription</summary><p style={{whiteSpace:'pre-wrap'}}>{feedback.text}</p></details>
 <section className="sl-card sl-stack"><h4>Spelling and accents ({feedback.spelling.length})</h4>{feedback.spelling.length?feedback.spelling.map((row,i)=><div key={i}><strong>{row.mistake}</strong> → {row.correction}</div>):<p>No spelling corrections returned.</p>}</section>
 <section className="sl-card sl-stack"><h4>Grammar ({feedback.grammar.length})</h4>{feedback.grammar.length?feedback.grammar.map((row,i)=><div key={i}><strong>{row.mistake}</strong> → {row.correction}<p className="sl-help">{row.explanation}</p></div>):<p>No grammar corrections returned.</p>}</section>
 <section className="sl-card sl-stack"><h4>Vocabulary and expression ({feedback.suggestions.length})</h4>{feedback.suggestions.length?feedback.suggestions.map((row,i)=><div key={i}><strong>{row.original}</strong> → {row.suggestion}<p className="sl-help">{row.reason}</p></div>):<p>No alternative expressions returned.</p>}</section></div>;
}
export function EssayMarking({subject,snapshot,request,save}:{subject:ClassRecord;snapshot:LegacyStudySnapshot;request?:ReturnType<typeof createStudyAiJson>;save?:EssaySave}){
 const [mode,setMode]=useState<'text'|'photo'>('text'),[text,setText]=useState(''),[photo,setPhoto]=useState<StudyAiImage|null>(null),[topics,setTopics]=useState<string[]>([]),[feedback,setFeedback]=useState<EssayCommand|null>(null),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null),generation=useRef(0);
 useEffect(()=>()=>{pending.current?.abort();generation.current++;},[]);
 const history=readEssayHistory(snapshot,subject.id);
 const locked=busy||preparing||saving;
 async function choose(file:File){const current=++generation.current;setPhoto(null);setFeedback(null);setConfirmed(false);setPreparing(true);setMessage('');try{const result=await compressMathsPhoto(file);if(current===generation.current)setPhoto(result);}catch(error){if(current===generation.current)setMessage(error instanceof Error?error.message:'Could not prepare photo.');}finally{if(current===generation.current)setPreparing(false);}}
 async function mark(){
  if(!request||locked||pending.current||mode==='text'&&!text.trim()||mode==='photo'&&!photo)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setFeedback(null);setConfirmed(false);setMessage('');
  try{const source=mode==='photo'&&photo?{image:photo}:{text};const result=await markEssay(subject,topics,source,request,controller.signal);if(controller.signal.aborted)return;if(result.status==='ready')setFeedback(result.command);else setMessage(result.message);}catch{if(!controller.signal.aborted)setMessage('Essay feedback was unavailable.');}finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 async function confirm(){
  if(!feedback||!save||locked||feedback.inputMode==='photo'&&!confirmed)return;
  setSaving(true);setMessage('');
  try{if(await save(feedback)){setFeedback(null);setText('');setPhoto(null);setTopics([]);setMode('text');setConfirmed(false);setMessage('Essay feedback saved to history.');}else setMessage('Save not confirmed. Review account status before retrying.');}catch{setMessage('Essay feedback could not be saved.');}finally{setSaving(false);}
 }
 return <section className="sl-stack" aria-label="Essay marking"><h4>Essay marking</h4><p className="sl-help">Review spelling, grammar and expression using your own language wordbank. Feedback is only saved after confirmation. A saved result updates the confidence rating of each selected topic.</p>
 {request&&save?<><ButtonGroup label="Essay input">{(['text','photo'] as const).map(item=><Button key={item} variant={mode===item?'primary':'outline'} disabled={locked||!!feedback} onClick={()=>{setMode(item);setMessage('');}}>{item==='text'?'Type essay':'Photo of essay'}</Button>)}</ButtonGroup>
 {!feedback&&<>{mode==='text'?<TextArea label="Essay text" value={text} onChange={event=>setText(event.target.value)} maxLength={12000} rows={8} disabled={locked} showCount/>:<div className="sl-stack"><p className="sl-help">Choose a clear image; crop out personal details. It is compressed locally and only sent when you request feedback.</p><label className="sl-field"><span className="sl-label">Choose essay photo</span><NativeInput type="file" accept="image/jpeg,image/png,image/webp" disabled={locked} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void choose(file);}}/></label>{photo&&<img src={'data:image/jpeg;base64,'+photo.data} alt="Prepared essay photo" style={{maxWidth:'100%',maxHeight:280,objectFit:'contain',alignSelf:'start'}}/>}</div>}
 {!!subject.topics.length&&<details className="sl-card sl-disclosure"><summary>Related topics (optional) · {topics.length} selected</summary>{subject.topics.map(topic=><Checkbox key={topic.id} label={topic.label} checked={topics.includes(topic.id)} disabled={locked||topics.length>=50&&!topics.includes(topic.id)} onChange={checked=>setTopics(old=>checked?[...old,topic.id]:old.filter(id=>id!==topic.id))}/>)}</details>}
 <div className="sl-row"><Button disabled={locked||mode==='text'&&!text.trim()||mode==='photo'&&!photo} onClick={()=>void mark()}>Mark essay</Button>{busy&&<Button variant="outline" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);setMessage('Marking cancelled.');}}>Cancel marking</Button>}</div></>}
 {busy&&<p role="status">Requesting essay feedback…</p>}{preparing&&<p role="status">Preparing photo locally…</p>}
 {feedback&&<><Feedback feedback={feedback}/>{feedback.inputMode==='photo'&&<div className="sl-card sl-stack"><p style={{whiteSpace:'pre-wrap'}}>{feedback.text}</p><Checkbox label="I checked the transcription against my original photo" checked={confirmed} disabled={saving} onChange={setConfirmed}/><p className="sl-help">If the transcription is incorrect, discard this feedback and submit a clearer image or type the essay.</p></div>}<div className="sl-row"><Button disabled={saving||feedback.inputMode==='photo'&&!confirmed} onClick={()=>void confirm()}>Save essay feedback{feedback.topicIds.length?' and topic ratings':''}</Button><Button variant="outline" disabled={saving} onClick={()=>{setFeedback(null);setConfirmed(false);setMessage('Feedback discarded. Nothing saved.');}}>Discard feedback</Button></div></>}</>:<p className="sl-help">Sign in to a verified account to request and save new feedback.</p>}
 {message&&<p role="status">{message}</p>}
 <section className="sl-stack" aria-label="Essay history"><h4>Essay history</h4>{history.length?history.map(entry=><details className="sl-card sl-disclosure" key={entry.id}><summary>{entry.date} · {entry.rating==='good'?'Good':entry.rating==='ok'?'Developing':'Needs practice'} · {entry.topicIds.map(id=>subject.topics.find(t=>t.id===id)?.label??'Previous topic').join(', ')||'No topic'}</summary><Feedback feedback={entry}/></details>):<p className="sl-help">No readable saved essay feedback for this subject.</p>}</section>
 </section>;
}
