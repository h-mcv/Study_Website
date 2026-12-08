import { useEffect, useRef, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Button, Segmented, SelectField, Slider, TextArea } from '../../ui/controls';
import { type createStudyAiJson } from '../../data/study-ai-json';
import { buildMathsRequest, buildMathsStepQuestion, decodeMathsAnswer, equationKeys, mathsModeDescriptions, mathsModeLabels, mathsModes, mathsLevelAvailable, type MathsCourse, type MathsLevel, type MathsMode, type MathsExchange } from './maths-helper-model';

type Request=ReturnType<typeof createStudyAiJson>;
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
 blocked:'Sign in to a verified staging account before sending.',
 'rate-limited':'The AI service is busy. Try again later.',
 'invalid-request':'This question is too large or could not be sent.',
 'invalid-response':'The AI did not return valid structured mathematics. Try asking again.',
 cancelled:'Request cancelled.',
 unavailable:'The staging AI service is unavailable. Try again later or use the original site.'
};
const levels=[{id:'higher',label:'Higher Level'},{id:'ordinary',label:'Ordinary Level'},{id:'foundation',label:'Foundation Level'}];
const keypadGroups=[{id:'structures',label:'Structures',from:0,to:30},{id:'functions',label:'Functions',from:30,to:41},{id:'constants',label:'Constants',from:41,to:equationKeys.length}];
export default function MathsHelper({initialCourse,request,originalUrl}:{initialCourse:MathsCourse;request?:Request;originalUrl:string}){
 const [course,setCourse]=useState<MathsCourse>(initialCourse),[level,setLevel]=useState<MathsLevel>(initialCourse==='jc'?'common':'higher'),[mode,setMode]=useState<MathsMode>('help');
 const [question,setQuestion]=useState(''),[history,setHistory]=useState<MathsExchange[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [equationOpen,setEquationOpen]=useState(false),[equation,setEquation]=useState(''),[keypad,setKeypad]=useState('structures');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[]);
 function cancel(){pending.current?.abort();pending.current=null;setBusy(false);}
 function clear(){cancel();setHistory([]);setError('');setQuestion('');setEquation('');setEquationOpen(false);}
 function changeCourse(next:MathsCourse,nextLevel:MathsLevel){
  if(busy||!mathsLevelAvailable(next,nextLevel)||(next===course&&nextLevel===level))return;
  if(history.length&&!window.confirm('Start a new conversation for this course or level?'))return;
  setHistory([]);setError('');setCourse(next);setLevel(nextLevel);
 }
 async function send(){
  if(!request||pending.current||!question.trim())return;
  const text=question.trim(),selectedMode=mode;
  let input:ReturnType<typeof buildMathsRequest>;
  try{input=buildMathsRequest(text,course,level,selectedMode,history);}
  catch(e){setError(e instanceof Error?e.message:'Check the question.');return;}
  const controller=new AbortController();pending.current=controller;setBusy(true);setError('');
  try{
   const result=await request(input,value=>decodeMathsAnswer(value,selectedMode),controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'){
    setHistory(old=>[...old,{question:text,answer:result.value,mode:selectedMode}].slice(-30));
    setQuestion('');
   }else setError(errorMessages[result.status]??errorMessages.unavailable!);
  }catch{if(pending.current===controller&&!controller.signal.aborted)setError(errorMessages.unavailable!);}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 const group=keypadGroups.find(item=>item.id===keypad)??keypadGroups[0]!;
 return <section className="sl-card sl-stack" aria-label="Maths Helper workspace">
  <h2>Maths Helper</h2>
  <p>An exam-focused Mathematics tutor. Choose your course and how much working you want to see.</p>
  {!request&&<p className="sl-help">AI requests require a verified staging account. You can try the equation editor here, or <a href={originalUrl}>open the original Maths Helper</a>.</p>}
  {request&&<p className="sl-help">Sending a question shares that question and up to two recent exchanges with the staging AI service. Do not include private information. Conversations are kept only in this view.</p>}
  <div className="planner-fields">
   <SelectField label="Course" options={[{id:'lc',label:'Leaving Certificate'},{id:'jc',label:'Junior Cycle'}]} value={course} disabled={busy} onChange={v=>{if(v==='lc'||v==='jc')changeCourse(v,v==='jc'?'common':'higher');}}/>
   <SelectField label="Exam level" options={course==='jc'?[{id:'common',label:'Common Level'}]:levels} value={level} disabled={busy} onChange={v=>changeCourse(course,v as MathsLevel)}/>
  </div>
  <Slider label="Explanation level" min={0} max={3} step={1} value={mathsModes.indexOf(mode)} onChange={v=>{const next=mathsModes[v];if(next)setMode(next);}} formatValue={v=>mathsModeLabels[mathsModes[v]??'help']} disabled={busy}/>
  <p className="sl-help">{mathsModeDescriptions[mode]}</p>
  <div className="sl-stack" aria-label="Maths conversation">
   {history.length===0&&<p>What are you working on? Type a question or build an expression using the equation editor.</p>}
   {history.map((exchange,index)=><article className="sl-card sl-stack" key={index}>
    <h3>You</h3><Prose value={exchange.question}/>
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
   </article>)}
  </div>
  <form className="sl-stack" onSubmit={event=>{event.preventDefault();void send();}}>
   <TextArea label="Maths question" value={question} onChange={event=>setQuestion(event.target.value)} maxLength={6000} rows={4} disabled={busy} showCount/>
   <div className="sl-row"><Button variant="outline" aria-expanded={equationOpen} disabled={busy} onClick={()=>setEquationOpen(v=>!v)}>{equationOpen?'Close equation editor':'Equations'}</Button><Button type="submit" disabled={!request||busy||!question.trim()}>{busy?'Working…':'Send question'}</Button>{busy&&<Button variant="outline" onClick={cancel}>Cancel request</Button>}</div>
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
  <p className="sl-help">AI answers may contain mistakes. Check solutions independently. Official reference documents and image questions remain in the original editor for now.</p>
 </section>;
}
