import {browserLegacyPreviewLink} from '../../ui/legacy-preview-link';
import { useContext,useEffect, useRef, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Button, Segmented, SelectField, Slider, TextArea } from '../../ui/controls';
import {ImprovementRequestButton} from '../feedback/ImprovementRequestButton';
import { type createStudyAiJson, type StudyAiImage } from '../../data/study-ai-json';
import {ParityContext} from '../../parity/presentation';
import {LegacyEquationDialog} from './LegacyEquationDialog';
import { NativeButton,NativeInput,NativeSelect,NativeTextArea } from '../../ui/native-controls';
import { compressMathsPhoto } from './maths-photo';
import type {NotebookMathsDraft} from '../classes/NotebookOutput';
import { buildMathsRequest, buildMathsStepQuestion, decodeMathsAnswer, equationKeys, mathsModeDescriptions, mathsModeLabels, mathsModes, mathsSubjects, mathsLevelAvailable, type MathsCourse, type MathsLevel, type MathsMode, type MathsExchange } from './maths-helper-model';

type Request=ReturnType<typeof createStudyAiJson>;
type DisplayExchange=MathsExchange&{photo?:StudyAiImage};
const photoSrc=(photo:StudyAiImage)=>'data:image/jpeg;base64,'+photo.data;
function Equation({value,display=false}:{value:string;display?:boolean}){
 const ref=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  const node=ref.current;
  if(!node)return;
  const formula=value.trim().replace(/^\$\$([\s\S]*)\$\$$/,'$1').replace(/^\\\[([\s\S]*)\\\]$/,'$1').replace(/^\\\(([\s\S]*)\\\)$/,'$1').replace(/^\$([^$]*)\$$/,'$1');
  try{katex.render(formula,node,{displayMode:display,throwOnError:true,trust:false,maxExpand:200,maxSize:10,strict:'ignore'});}
  catch{node.textContent=value;}
 },[value,display]);
 return <span ref={ref} style={{display:display?'block':'inline',overflowX:display?'auto':undefined,maxWidth:'100%',whiteSpace:'pre-wrap'}}>{value}</span>;
}
function Prose({value}:{value:string}){
 const pieces=value.split(/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$)/g);
 return <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{pieces.map((part,index)=>/^(\\\(|\\\[|\$\$)/.test(part)?<Equation key={index} value={part}/>:part)}</p>;
}
const errorMessages:Record<string,string>={
 blocked:'Sign in to a verified study account before sending.',
 'rate-limited':'The AI service is busy. Try again later.',
 'invalid-request':'This question is too large or could not be sent.',
 'invalid-response':'The AI did not return valid structured mathematics. Try asking again.',
 cancelled:'Request cancelled.',
 unavailable:'The AI service is unavailable. Try again later.'
};
const levels=[{id:'higher',label:'Higher Level'},{id:'ordinary',label:'Ordinary Level'},{id:'foundation',label:'Foundation Level'}];
const keypadGroups=[{id:'structures',label:'Structures',from:0,to:30},{id:'functions',label:'Functions',from:30,to:41},{id:'constants',label:'Constants',from:41,to:equationKeys.length}];
export default function MathsHelper({initialCourse,request,originalUrl,initialDraft}:{initialCourse:MathsCourse;request?:Request;originalUrl:string;initialDraft?:NotebookMathsDraft}){
 const parity=!!useContext(ParityContext);
 const fallback=browserLegacyPreviewLink(originalUrl);
 const [course,setCourse]=useState<MathsCourse>(initialCourse),[level,setLevel]=useState<MathsLevel>(initialCourse==='jc'?'common':'higher'),[mode,setMode]=useState<MathsMode>('help');
 const [subject,setSubject]=useState('maths');
 const [question,setQuestion]=useState(()=>initialDraft?.question.slice(0,6000)??''),[history,setHistory]=useState<DisplayExchange[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [equationOpen,setEquationOpen]=useState(false),[equation,setEquation]=useState(''),[keypad,setKeypad]=useState('structures');
 const composer=useRef<HTMLTextAreaElement>(null),threadEnd=useRef<HTMLDivElement>(null);
 const pending=useRef<AbortController|null>(null);
 const [photo,setPhoto]=useState<StudyAiImage|null>(null),[imageBusy,setImageBusy]=useState(false),[imageError,setImageError]=useState('');
 const imageGeneration=useRef(0);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;imageGeneration.current++;},[]);
 // A notebook handoff prepares a local attachment only. Sending still requires
 // the explicit form submission and the verified AI request port.
 useEffect(()=>{
  const file=initialDraft?.image;if(!file)return;
  const generation=++imageGeneration.current;
  setImageBusy(true);setImageError('');
  void compressMathsPhoto(file).then(image=>{if(imageGeneration.current===generation)setPhoto(image);},error=>{if(imageGeneration.current===generation)setImageError(error instanceof Error?error.message:'Could not prepare the notebook crop.');}).finally(()=>{if(imageGeneration.current===generation)setImageBusy(false);});
  return()=>{if(imageGeneration.current===generation)imageGeneration.current++;};
 },[initialDraft]);
 useEffect(()=>{
  if(parity&&(busy||history.length))threadEnd.current?.scrollIntoView?.({block:'nearest'});
 },[history,busy,parity]);
 function removePhoto(){imageGeneration.current++;setPhoto(null);setImageBusy(false);setImageError('');}
 async function choosePhoto(file:File){
  removePhoto();const generation=imageGeneration.current;setImageBusy(true);
  try{const image=await compressMathsPhoto(file);if(imageGeneration.current===generation)setPhoto(image);}
  catch(e){if(imageGeneration.current===generation)setImageError(e instanceof Error?e.message:'Could not prepare this photo.');}
  finally{if(imageGeneration.current===generation)setImageBusy(false);}
 }
 function cancel(){pending.current?.abort();pending.current=null;setBusy(false);}
 function clear(){cancel();removePhoto();setHistory([]);setError('');setQuestion('');setEquation('');setEquationOpen(false);}
 function changeCourse(next:MathsCourse,nextLevel:MathsLevel,nextSubject=subject){
  const subjects=mathsSubjects(next);
  const studySubject=subjects.some(item=>item.id===nextSubject)?nextSubject:subjects[0]?.id??'maths';
  if(busy||!mathsLevelAvailable(next,nextLevel)||(next===course&&nextLevel===level&&studySubject===subject))return;
  if(history.length&&!window.confirm('Start a new conversation for this course or level?'))return;
  setHistory([]);setError('');setCourse(next);setLevel(nextLevel);setSubject(studySubject);
 }
 async function send(followup?:string){
  const attached=followup===undefined?photo:null;
  const text=(followup??question).trim()||(attached?'Please solve the attached mathematics question.':'');
  if(!request||pending.current||imageBusy||!text)return false;
  const selectedMode=followup!==undefined&&(mode==='solve'||mode==='normal')?'help':mode;
  let input:ReturnType<typeof buildMathsRequest>;
  try{input=buildMathsRequest(text,course,level,selectedMode,history,subject);}
  catch(e){setError(e instanceof Error?e.message:'Check the question.');return false;}
  const controller=new AbortController();pending.current=controller;setBusy(true);setError('');
  try{
   let images:StudyAiImage[]=[];
   if(parity){
    const {mathsReferences}=await import('./maths-references');
    const refs=await mathsReferences(text,course,subject,level,attached,controller.signal);
    images=refs.images;
    const available=23_800-input.system.length-input.text.length;
    if(refs.guidance&&refs.guidance.length+1<=available)input.system+='\n'+refs.guidance;
   }
   if(controller.signal.aborted)return false;
   const result=await request({...input,...(attached?{image:attached}:images.length?{images}:{})},value=>decodeMathsAnswer(value,selectedMode),controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return false;
   if(result.status==='ready'){
    setHistory(old=>[...old,{question:text,answer:result.value,mode:selectedMode,...(attached?{photo:attached}:{})}].slice(-30));
    if(followup===undefined){setQuestion('');removePhoto();}
    return true;
   }else setError(errorMessages[result.status]??errorMessages.unavailable!);
  }catch{if(pending.current===controller&&!controller.signal.aborted)setError(errorMessages.unavailable!);}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
  return false;
 }
 const group=keypadGroups.find(item=>item.id===keypad)??keypadGroups[0]!;
 if(parity)return <section className="parity-maths" aria-label="Maths Helper workspace">
  <a className="subject-page-back" href="/tools">← Back to Tools</a>
  <header className="page-header"><div><h1>Maths Helper</h1><p className="muted">An exam-focused AI tutor for Mathematics, Applied Mathematics, Physics, Chemistry, DCG and other mathematical subjects.</p></div></header>
  <div className="mh-top-controls">
   <div className="mh-toolbar">
    <label className="field">Course<NativeSelect id="mh-programme" aria-label="Course" value={course} disabled={busy} onChange={event=>{
     const next=event.currentTarget.value;if(next==='lc'||next==='jc')changeCourse(next,next==='jc'?'common':level==='common'?'higher':level);
    }}><option value="lc">Leaving Certificate</option><option value="jc">Junior Cycle</option></NativeSelect></label>
    <label className="field">Subject<NativeSelect id="mh-subject" aria-label="Subject" value={subject} disabled={busy} onChange={event=>changeCourse(course,level,event.currentTarget.value)}>
     {mathsSubjects(course).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
    </NativeSelect></label>
    <label className="field">{course==='jc'?'Assessment':'Exam level'}<NativeSelect id="mh-exam-level" aria-label={course==='jc'?'Assessment':'Exam level'} value={level} disabled={busy} onChange={event=>changeCourse(course,event.currentTarget.value as MathsLevel)}>
     {(course==='jc'?[{id:'common',label:'Common Level'}]:levels).map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
    </NativeSelect></label>
   </div>
   <div className="mh-mode-control">
    <div className="mh-mode-top"><label htmlFor="mh-mode-slider">Mode</label><strong>{mathsModeLabels[mode]}</strong></div>
    <NativeInput className="mh-mode-range" id="mh-mode-slider" type="range" min={0} max={3} step={1} value={mathsModes.indexOf(mode)} aria-label="Explanation level"
     aria-valuetext={mathsModeLabels[mode]} title={mathsModeDescriptions[mode]} disabled={busy} onChange={event=>{const next=mathsModes[Number(event.currentTarget.value)];if(next)setMode(next);}}/>
    <div className="mh-mode-labels">{mathsModes.map(item=><span key={item} className={item===mode?'active':''}>{mathsModeLabels[item]}</span>)}</div>
   </div>
  </div>
  {!request&&<p className="empty">Sign in to use the AI Maths Helper.</p>}
  <div className="mh-chat" aria-label="Maths conversation">
   {!history.length&&<div className="mh-empty"><div className="mh-empty-symbol">∑</div><h3>What are you working on?</h3><p className="small">Type a question or use the Equations button to build a properly formatted expression. The helper will follow the selected subject’s exam methods.</p></div>}
   {history.map((exchange,index)=><div key={index} className="mh-exchange">
    <article className="mh-message user"><div className="mh-message-head">You</div><div className="mh-message-body">
     <Prose value={exchange.question}/>{exchange.photo&&<img className="mh-user-image" src={photoSrc(exchange.photo)} alt="Submitted question photo"/>}
    </div></article>
    <article className="mh-message assistant"><div className="mh-message-head"><span>∑ Maths Helper</span><span>{mathsModeLabels[exchange.mode]}</span></div><div className="mh-message-body">
     {exchange.answer.summary&&<Prose value={exchange.answer.summary}/>}
     {exchange.answer.finalAnswer&&<div className="mh-final">{/[\\=^_{}0-9]/.test(exchange.answer.finalAnswer)?<Equation value={exchange.answer.finalAnswer} display/>:<Prose value={exchange.answer.finalAnswer}/>}</div>}
     {!!exchange.answer.steps.length&&<div className="mh-steps">{exchange.answer.steps.map((step,i)=><LegacyMathStep
      key={i} index={i} step={step} disabled={busy||!request} ask={text=>send(buildMathsStepQuestion(exchange,i,text))}/>)}</div>}
     {exchange.answer.note&&<div className="mh-reference-note"><Prose value={exchange.answer.note}/></div>}
      <ImprovementRequestButton aiReport/>
    </div></article>
   </div>)}
   {busy&&<article className="mh-message assistant" role="status"><div className="mh-message-head"><span>∑ Maths Helper</span><span>Thinking…</span></div><p className="small">Working through the question…</p></article>}
   <div ref={threadEnd}/>
  </div>
  <form className="mh-composer" onSubmit={event=>{event.preventDefault();void send();}}>
   <div className="mh-composer-tools"><NativeButton type="button" className="button ghost" disabled={busy} onClick={()=>setEquationOpen(true)}>∑ Equations</NativeButton>
    <span className="mh-reference-note">{mathsSubjects(course).find(item=>item.id===subject)?.name} · {mathsModeLabels[mode]} mode</span>
    {busy&&<NativeButton type="button" className="button ghost" onClick={cancel}>Cancel</NativeButton>}
   </div>
   {initialDraft&&<p className="small">Question prepared from your notebook. Review the selected area and question before sending.</p>}
   {imageBusy&&<p role="status">Preparing photo locally…</p>}{imageError&&<p role="alert">{imageError}</p>}
   {photo&&<div><img className="mh-prepared-photo" src={photoSrc(photo)} alt="Prepared question photo"/>
    <NativeButton type="button" className="button ghost" disabled={busy} onClick={removePhoto}>Remove photo</NativeButton></div>}
   <div className="mh-compose-row">
    <NativeTextArea ref={composer} aria-label="Maths question" value={question} onChange={event=>setQuestion(event.currentTarget.value)} maxLength={6000} rows={2}
     placeholder="Ask a question… use Shift + Enter for a new line" disabled={busy||!request} onKeyDown={event=>{
      if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();void send();}
     }}/>
    <NativeButton type="submit" className="button primary" aria-label="Send question" disabled={!request||busy||imageBusy||(!question.trim()&&!photo)}>{busy?'Working…':'Send ↗'}</NativeButton>
   </div>
   {error&&<p role="alert">{error}</p>}
  </form>
  {equationOpen&&<LegacyEquationDialog close={()=>setEquationOpen(false)} insert={latex=>{
   const field=composer.current,from=field?.selectionStart??question.length,to=field?.selectionEnd??from;
   const snippet=' \\('+latex+'\\) ',next=question.slice(0,from)+snippet+question.slice(to);
   if(next.length>6000)return false;
   setQuestion(next);setEquationOpen(false);
   requestAnimationFrame(()=>{field?.focus();field?.setSelectionRange(from+snippet.length,from+snippet.length);});
   return true;
  }}/>}
 </section>;
 return <section className="sl-card sl-stack" aria-label="Maths Helper workspace">
  <h2>Maths Helper</h2>
  <p>An exam-focused Mathematics tutor. Choose your course and how much working you want to see.</p>
  {initialDraft&&<p className="sl-help">Question prepared from your notebook. Review the text and selected image before sending.</p>}
  {!request&&<p className="sl-help">AI requests require a verified study account. You can try the equation editor here.{fallback&&<> Alternatively, <a href={fallback}>open the original Maths Helper</a>.</>}</p>}
  {request&&<p className="sl-help">Sending shares the question, an attached photo if selected, and text from up to two recent exchanges with the AI service. Photos are processed locally before sending and are not resent automatically. Do not include private information. Conversations are kept only in this view.</p>}
  <div className="planner-fields">
   <SelectField label="Course" options={[{id:'lc',label:'Leaving Certificate'},{id:'jc',label:'Junior Cycle'}]} value={course} disabled={busy} onChange={v=>{if(v==='lc'||v==='jc')changeCourse(v,v==='jc'?'common':'higher');}}/>
   <SelectField label="Exam level" options={course==='jc'?[{id:'common',label:'Common Level'}]:levels} value={level} disabled={busy} onChange={v=>changeCourse(course,v as MathsLevel)}/>
  </div>
  <Slider label="Explanation level" min={0} max={3} step={1} value={mathsModes.indexOf(mode)} onChange={v=>{const next=mathsModes[v];if(next)setMode(next);}} formatValue={v=>mathsModeLabels[mathsModes[v]??'help']} disabled={busy}/>
  <p className="sl-help">{mathsModeDescriptions[mode]}</p>
  <div className="sl-stack" aria-label="Maths conversation">
   {history.length===0&&<p>What are you working on? Type a question or build an expression using the equation editor.</p>}
   {history.map((exchange,index)=><article className="sl-card sl-stack" key={index}>
    <h3>You</h3><Prose value={exchange.question}/>{exchange.photo&&<img src={photoSrc(exchange.photo)} alt="Submitted question photo" style={{maxWidth:'100%',maxHeight:320,objectFit:'contain',alignSelf:'start'}}/>}
    <h3>Maths Helper · {mathsModeLabels[exchange.mode]}</h3>
    {exchange.answer.summary&&<Prose value={exchange.answer.summary}/>}
    {exchange.answer.steps.length>0&&<ol className="sl-stack">{exchange.answer.steps.map((step,i)=><li className="sl-stack" key={i}>
     <strong>{exchange.mode==='normal'?'Step '+(i+1):step.title||'Step '+(i+1)}</strong>
     {step.math&&<Equation value={step.math} display/>}
     {step.explanation&&<Prose value={step.explanation}/>}
     {step.why&&<Prose value={'Why: '+step.why}/>}
     {step.rule&&<Prose value={'Rule: '+step.rule}/>}
     {step.check&&<Prose value={'Check: '+step.check}/>}
     <Button variant="outline" disabled={busy} onClick={()=>{const next=buildMathsStepQuestion(exchange,i);if(question.trim()&&!window.confirm('Replace the current question draft?'))return;setQuestion(next);if(mode==='solve'||mode==='normal')setMode('help');}}>Ask about step {i+1}</Button>
    </li>)}</ol>}
    {exchange.answer.finalAnswer&&<div className="sl-notice" data-tone="info"><strong>Final answer</strong>{/[\\=^_{}0-9]/.test(exchange.answer.finalAnswer)?<Equation value={exchange.answer.finalAnswer} display/>:<Prose value={exchange.answer.finalAnswer}/>}</div>}
    {exchange.answer.note&&<Prose value={exchange.answer.note}/>}
     <ImprovementRequestButton aiReport/>
   </article>)}
  </div>
  <form className="sl-stack" onSubmit={event=>{event.preventDefault();void send();}}>
   <TextArea label="Maths question" value={question} onChange={event=>setQuestion(event.target.value)} maxLength={6000} rows={4} disabled={busy} showCount/>
   <label className="sl-field"><span className="sl-label">Attach a question photo (optional)</span><NativeInput type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||imageBusy} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void choosePhoto(file);}}/></label>
   {imageBusy&&<p role="status">Preparing photo locally…</p>}
   {imageError&&<p role="alert">{imageError}</p>}
   {photo&&<div className="sl-stack"><img src={photoSrc(photo)} alt="Prepared question photo" style={{maxWidth:'100%',maxHeight:260,objectFit:'contain',alignSelf:'start'}}/><p className="sl-help">Check that all text and diagram details are readable before sending.</p><Button variant="outline" disabled={busy} onClick={removePhoto}>Remove photo</Button></div>}
   <div className="sl-row"><Button variant="outline" aria-expanded={equationOpen} disabled={busy} onClick={()=>setEquationOpen(v=>!v)}>{equationOpen?'Close equation editor':'Equations'}</Button><Button type="submit" disabled={!request||busy||imageBusy||(!question.trim()&&!photo)}>{busy?'Working…':'Send question'}</Button>{busy&&<Button variant="outline" onClick={cancel}>Cancel request</Button>}</div>
  </form>
  {equationOpen&&<section className="sl-card sl-stack" aria-label="Equation editor">
   <p>Choose an equation template and replace its example variables. The preview uses LaTeX.</p>
   <Segmented label="Equation keypad category" options={keypadGroups.map(({id,label})=>({id,label}))} value={keypad} onChange={setKeypad}/>
   <div className="app-tool-grid">{equationKeys.slice(group.from,group.to).map(([label,latex])=><Button variant="outline" key={label} disabled={busy} onClick={()=>setEquation(old=>(old+latex).slice(0,2000))}>{label}</Button>)}</div>
   <TextArea label="Equation LaTeX" value={equation} maxLength={2000} rows={3} onChange={e=>setEquation(e.target.value)} disabled={busy}/>
   {equation&&<Equation value={equation} display/>}
   <div className="sl-row"><Button variant="outline" disabled={busy} onClick={()=>setEquation('')}>Clear equation</Button><Button disabled={busy||!equation.trim()||question.length+equation.trim().length+6>6000} onClick={()=>{setQuestion(old=>(old?old+' ':'')+'\\('+equation.trim()+'\\)');setEquation('');setEquationOpen(false);}}>Insert into question</Button></div>
  </section>}
  {busy&&<p role="status">Working through the question…</p>}{error&&<p role="alert">{error}</p>}
  <Button variant="outline" onClick={()=>{if(!history.length||window.confirm('Clear this conversation?'))clear();}}>Clear conversation</Button>
  <p className="sl-help">AI answers may contain mistakes. Check solutions independently. Automatic reference-document ingestion remains in the original editor for now.</p>
 </section>;
}

function LegacyMathStep({index,step,ask,disabled}:{index:number;step:MathsExchange['answer']['steps'][number];ask:(text:string)=>Promise<boolean>;disabled:boolean}){
 const [expanded,setExpanded]=useState(false),[question,setQuestion]=useState('');
 return <div className="mh-step">
  <NativeButton type="button" className="mh-step-toggle" aria-expanded={expanded} onClick={()=>setExpanded(old=>!old)}>
   <span className="mh-step-number">{index+1}</span><span className="mh-step-title">{step.title||'Step '+(index+1)}</span><span aria-hidden="true">{expanded?'▾':'▸'}</span>
  </NativeButton>
  {step.math&&<div className="mh-step-math"><Equation value={step.math} display/></div>}
  {expanded&&<div className="mh-step-detail">
   <Prose value={step.explanation||step.why||'No extra explanation was supplied for this step.'}/>
   {step.explanation&&step.why&&<Prose value={'Why this step? '+step.why}/>}
   {step.rule&&<Prose value={'Rule used: '+step.rule}/>}
   {step.check&&<Prose value={'Check: '+step.check}/>}
   <div className="mh-step-question">
    <NativeTextArea aria-label="Question about this step" rows={2} placeholder="Ask a question about this step…" value={question} maxLength={800}
     disabled={disabled} onChange={event=>setQuestion(event.currentTarget.value)}/>
    <NativeButton type="button" className="button primary" disabled={disabled||!question.trim()} onClick={()=>void ask(question).then(sent=>{if(sent)setQuestion('');})}>Ask</NativeButton>
   </div>
  </div>}
 </div>;
}
