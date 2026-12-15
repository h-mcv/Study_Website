import { useContext,useEffect,useRef,useState } from 'react';
import { Button,ButtonGroup,Checkbox,TextArea } from '../../ui/controls';
import { NativeInput,NativeTextArea } from '../../ui/native-controls';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot';
import { type createStudyAiJson,type StudyAiImage } from '../../data/study-ai-json';
import { compressMathsPhoto } from '../assistant/maths-photo';
import { markEssay,readEssayHistory,type EssayCommand,type EssayDeleteCommand,type EssayFeedback } from './essay-marking';
import { type ClassRecord } from './class-records';
import {ParityContext} from '../../parity/presentation';
import {LanguageButton,LanguageDialog} from './LanguageControls';

export type EssaySave=(command:EssayCommand|EssayDeleteCommand)=>Promise<boolean>;
function Feedback({feedback}:{feedback:EssayFeedback}){
 return <div className="sl-stack"><section className="sl-card sl-stack"><h4>Overall feedback · {feedback.rating==='good'?'Good':feedback.rating==='ok'?'Developing':'Needs practice'}</h4><p>{feedback.overallComment}</p><p className="sl-help">AI formative feedback, not an official examination mark.</p></section>
 <details className="sl-disclosure"><summary>Original essay / transcription</summary><p style={{whiteSpace:'pre-wrap'}}>{feedback.text}</p></details>
 <section className="sl-card sl-stack"><h4>Spelling and accents ({feedback.spelling.length})</h4>{feedback.spelling.length?feedback.spelling.map((row,i)=><div key={i}><strong>{row.mistake}</strong> → {row.correction}</div>):<p>No spelling corrections returned.</p>}</section>
 <section className="sl-card sl-stack"><h4>Grammar ({feedback.grammar.length})</h4>{feedback.grammar.length?feedback.grammar.map((row,i)=><div key={i}><strong>{row.mistake}</strong> → {row.correction}<p className="sl-help">{row.explanation}</p></div>):<p>No grammar corrections returned.</p>}</section>
 <section className="sl-card sl-stack"><h4>Vocabulary and expression ({feedback.suggestions.length})</h4>{feedback.suggestions.length?feedback.suggestions.map((row,i)=><div key={i}><strong>{row.original}</strong> → {row.suggestion}<p className="sl-help">{row.reason}</p></div>):<p>No alternative expressions returned.</p>}</section></div>;
}
function rating(feedback:EssayFeedback){return <span className={'language-essay-rating '+(feedback.rating==='ok'?'warn':feedback.rating)}>{feedback.rating==='good'?'Good':feedback.rating==='bad'?'Needs work':'OK'}</span>;}
const formatDate=(date:string)=>new Intl.DateTimeFormat('en-IE',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));

function FeedbackSections({feedback}:{feedback:EssayFeedback}){
 return <>
  {!!feedback.spelling.length&&<section className="language-essay-feedback-section"><h3>Spelling &amp; accents</h3><div className="language-list">{feedback.spelling.map((pair,index)=><div className="language-row" key={index}><span>{pair.mistake}</span><span>→ {pair.correction}</span></div>)}</div></section>}
  {!!feedback.grammar.length&&<section className="language-essay-feedback-section"><h3>Grammar</h3><div className="language-list">{feedback.grammar.map((pair,index)=><div className="language-row language-explanation" key={index}><span><strong>{pair.mistake}</strong> → {pair.correction}</span><span className="small">{pair.explanation}</span></div>)}</div></section>}
  {!!feedback.suggestions.length&&<section className="language-essay-feedback-section"><h3>Ways to make it more interesting</h3><div className="language-list">{feedback.suggestions.map((pair,index)=><div className="language-row language-explanation" key={index}><span><strong>{pair.original}</strong> → {pair.suggestion}</span><span className="small">{pair.reason}</span></div>)}</div></section>}
 </>;
}

export function EssayMarking({subject,snapshot,request,save,onPendingChange}:{subject:ClassRecord;snapshot:LegacyStudySnapshot;request?:ReturnType<typeof createStudyAiJson>;save?:EssaySave;onPendingChange?:((value:boolean)=>void)|undefined}){
 const legacy=!!useContext(ParityContext);
 const [mode,setMode]=useState<'text'|'photo'>('text'),[text,setText]=useState(''),[photo,setPhoto]=useState<StudyAiImage|null>(null),[topics,setTopics]=useState<string[]>([]),[feedback,setFeedback]=useState<EssayCommand|null>(null),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null),generation=useRef(0);
 const fileInput=useRef<HTMLInputElement>(null);
 const [filename,setFilename]=useState(''),[selected,setSelected]=useState(''),[historyMessage,setHistoryMessage]=useState('');
 const pendingChange=!!(text.trim()||photo||topics.length||feedback||busy||preparing||saving);
 useEffect(()=>{onPendingChange?.(pendingChange);return()=>onPendingChange?.(false);},[onPendingChange,pendingChange]);
 useEffect(()=>()=>{pending.current?.abort();generation.current++;},[]);
 const history=readEssayHistory(snapshot,subject.id);
 const locked=busy||preparing||saving;
 async function choose(file:File){setFilename(file.name);const current=++generation.current;setPhoto(null);setFeedback(null);setConfirmed(false);setPreparing(true);setMessage('');try{const result=await compressMathsPhoto(file);if(current===generation.current)setPhoto(result);}catch(error){if(current===generation.current)setMessage(error instanceof Error?error.message:'Could not prepare photo.');}finally{if(current===generation.current)setPreparing(false);}}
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
 const selectedEntry=history.find(entry=>entry.id===selected);
 function describeTopics(ids:string[]){
  return ids.flatMap(id=>subject.topics.filter(topic=>topic.id===id).map(topic=>topic.label)).join(', ')||'No topic';
 }
 async function deleteHistory(){
  if(!save||!selectedEntry||locked||!window.confirm('Delete this saved essay feedback?'))return;
  setSaving(true);setHistoryMessage('');
  try{
   if(await save({kind:'delete',subjectId:subject.id,id:selectedEntry.id})){setSelected('');setMessage('Essay feedback deleted.');}
   else setHistoryMessage('Deletion was not confirmed. Review the account status before retrying.');
  }catch{setHistoryMessage('Essay feedback could not be deleted.');}finally{setSaving(false);}
 }
 if(legacy)return <section className="legacy-language language-essay" aria-label="Essay marking">
  {feedback?<><div className="language-essay-result-card"><div className="language-essay-result-head"><h3>Result</h3>{rating(feedback)}</div><p className="language-essay-comment">{feedback.overallComment}</p><p className="small">AI formative feedback · Review before saving</p></div>
   <FeedbackSections feedback={feedback}/>
   {feedback.inputMode==='photo'&&<div className="language-essay-feedback-section"><h3>Transcription</h3><p style={{whiteSpace:'pre-wrap'}}>{feedback.text}</p><label className="language-check"><NativeInput type="checkbox" checked={confirmed} disabled={saving} onChange={event=>setConfirmed(event.target.checked)}/>I checked the transcription against my original photo</label></div>}
   <div className="language-row-actions language-essay-submit"><LanguageButton tone="primary" disabled={saving||feedback.inputMode==='photo'&&!confirmed} onClick={()=>void confirm()}>Save to history</LanguageButton><LanguageButton tone="ghost" disabled={saving} onClick={()=>{setFeedback(null);setConfirmed(false);setMessage('');}}>Discard</LanguageButton></div>
  </>:<>
   <p className="small">Type your essay, or attach a photo of it, and the AI will check spelling, grammar, and suggest richer vocab/verbs/tenses from your own word bank.</p>
   {request&&save?<>{!!subject.topics.length&&<section className="language-essay-topics"><h3>Topic (optional)</h3><div className="language-essay-topic-grid">{subject.topics.map(topic=><label className="language-check" key={topic.id}><NativeInput type="checkbox" checked={topics.includes(topic.id)} disabled={locked||topics.length>=50&&!topics.includes(topic.id)} onChange={event=>setTopics(previous=>event.target.checked?[...previous,topic.id]:previous.filter(id=>id!==topic.id))}/>{topic.label}</label>)}</div></section>}
    <div className="language-row-actions language-essay-mode" role="group" aria-label="Essay input">{(['text','photo'] as const).map(item=><LanguageButton key={item} tone={mode===item?'primary':'ghost'} aria-pressed={mode===item} disabled={locked} onClick={()=>{setMode(item);setMessage('');}}>{item==='text'?'Type it':'Attach a photo'}</LanguageButton>)}</div>
    {mode==='text'?<NativeTextArea className="language-input language-essay-text" aria-label="Essay text" placeholder="Write or paste your essay here..." value={text} onChange={event=>setText(event.target.value)} maxLength={12000} disabled={locked}/>:<div className="language-essay-photo">
     <NativeInput ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label="Choose essay photo" disabled={locked} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void choose(file);}}/>
     <div className="language-row-actions"><LanguageButton tone="ghost" disabled={locked} onClick={()=>fileInput.current?.click()}>📷 {photo?'Change photo':'Choose a photo'}</LanguageButton>{photo&&<LanguageButton tone="ghost" disabled={locked} onClick={()=>setPhoto(null)}>Remove photo</LanguageButton>}</div>
     {photo&&<div className="language-essay-attachment"><img src={'data:image/jpeg;base64,'+photo.data} alt="Attached essay photo"/><span className="small">{filename}</span></div>}
     {preparing&&<p role="status">Preparing photo locally…</p>}
    </div>}
    <div className="language-row-actions language-essay-submit"><LanguageButton tone="primary" disabled={locked} onClick={()=>{if(mode==='text'&&!text.trim()||mode==='photo'&&!photo){setMessage(mode==='text'?'Write or paste an essay first.':'Choose an essay photo first.');return;}void mark();}}>{busy?'Marking…':'Mark my work'}</LanguageButton>
     {busy&&<LanguageButton tone="ghost" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);setMessage('Marking cancelled.');}}>Cancel marking</LanguageButton>}
     {!busy&&!!(text.trim()||photo||topics.length)&&<LanguageButton tone="ghost" onClick={()=>{setText('');setPhoto(null);setTopics([]);setMessage('');}}>Clear draft</LanguageButton>}
    </div>
   </>:<p className="small">Sign in to request new feedback.</p>}
   {!!history.length&&<section className="language-essay-history" aria-label="Essay history"><h3>History</h3><div className="language-list">{history.map(entry=><div key={entry.id} className="language-row"><LanguageButton className="language-row-main" tone="ghost" onClick={()=>{setSelected(entry.id);setHistoryMessage('');}}><strong>{formatDate(entry.date)}</strong><span className="small">{describeTopics(entry.topicIds)}</span></LanguageButton>{rating(entry)}</div>)}</div></section>}
  </>}
  {message&&<p className="small" role="status">{message}</p>}
  {selectedEntry&&<LanguageDialog title={'Essay — '+formatDate(selectedEntry.date)} wide locked={saving} close={()=>setSelected('')} footer={<>
   {save&&<LanguageButton tone="danger" disabled={saving} onClick={()=>void deleteHistory()}>Delete</LanguageButton>}
   <LanguageButton disabled={saving} onClick={()=>setSelected('')}>Close</LanguageButton>
  </>}>
   <div className="language-essay-result-head"><span className="small">{describeTopics(selectedEntry.topicIds)}</span>{rating(selectedEntry)}</div>
   <p className="language-essay-comment">{selectedEntry.overallComment}</p>
   <FeedbackSections feedback={selectedEntry}/>
   {historyMessage&&<p role="status">{historyMessage}</p>}
  </LanguageDialog>}
 </section>;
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
