import { useEffect, useId, useRef, useState } from 'react';
import { Button, Segmented } from '../../src/ui/controls';
import { Card, Row, Stack } from './layout';
import { inspectLatex, splitMathText, replaceSelection, MATH_KEYS } from '../subject-models/math-notation';
import type { MathKey } from '../subject-models/math-notation';
import type { MathfieldElement } from 'mathlive';
import 'katex/dist/katex.min.css';
import 'mathlive/fonts.css';

type RenderState = 'loading'|'ready'|'invalid'|'unavailable';
export function MathExpression({latex,display=false}:{latex:string;display?:boolean}){
 const ref=useRef<HTMLSpanElement>(null);
 const [state,setState]=useState<RenderState>('loading');
 useEffect(()=>{
  let cancelled=false;
  const node=ref.current;
  if(!node)return;
  node.replaceChildren();
  const inspection=inspectLatex(latex);
  if(!inspection.ok||!inspection.balanced){setState('invalid');return;}
  if(!latex.trim()){setState('ready');return;}
  setState('loading');
  void import('katex').then(({default:katex})=>{
   if(cancelled)return;
   try{
    katex.render(latex,node,{displayMode:display,output:'htmlAndMathml',trust:false,strict:'error',throwOnError:true,maxSize:10,maxExpand:500,macros:{}});
    setState('ready');
   }catch{node.replaceChildren();setState('invalid');}
  }).catch(()=>{if(!cancelled)setState('unavailable');});
  return ()=>{cancelled=true;node.replaceChildren();};
 },[latex,display]);
 return <span className={'sl-math'+(display?' sl-math-display':'')}><span ref={ref} hidden={state!=='ready'}/>{state!=='ready'&&<span className="sl-math-fallback">{latex}{state==='invalid'&&<span className="sl-help"> (notation not supported or incomplete)</span>}{state==='unavailable'&&<span className="sl-help"> (math renderer unavailable)</span>}</span>}</span>;
}
export function MathText({text}:{text:string}){
 try{
  return <span className="sl-math-text">{splitMathText(text).map((part,i)=>part.kind==='text'?<span key={i}>{part.text}</span>:<MathExpression key={i} latex={part.latex} display={part.display}/>)}</span>;
 }catch{return <span className="sl-help">Content exceeds the mathematical preview limit.</span>;}
}

export type MathInputProps={label:string;value:string;onChange:(latex:string)=>void;readOnly?:boolean;description?:string;error?:string};
const GROUPS=[{id:'basic',label:'Basic'},{id:'functions',label:'Functions'},{id:'calculus',label:'Calculus'},{id:'statistics',label:'Statistics'},{id:'vectors',label:'Vectors & units'}];
export function MathInput({label,value,onChange,readOnly=false,description,error}:MathInputProps){
 const id=useId();
 const host=useRef<HTMLDivElement>(null),raw=useRef<HTMLTextAreaElement>(null),field=useRef<MathfieldElement|null>(null);
 const latest=useRef({value,onChange,readOnly});
 latest.current={value,onChange,readOnly};
 const [mode,setMode]=useState('visual'),[group,setGroup]=useState('basic'),[status,setStatus]=useState<'loading'|'ready'|'unavailable'>('loading');
 const [message,setMessage]=useState('');
 const inspection=inspectLatex(value);
 // Preserve exact saved source; only an explicit edit changes it. Incomplete
 // source stays available in source mode and is not normalised on mount.
 const visual=mode==='visual'&&inspection.ok&&inspection.balanced;
 useEffect(()=>{
  if(!visual||!host.current)return;
  let cancelled=false;
  const container=host.current;
  let node:MathfieldElement|undefined;
  const onInput=()=>{
   if(!node||latest.current.readOnly)return;
   const next=node.value;
   const result=inspectLatex(next);
   if(!result.ok){
    setMessage(result.reason);
    node.value=latest.current.value;
    return;
   }
   setMessage('');
   if(next!==latest.current.value)latest.current.onChange(next);
  };
  setStatus('loading');
  void import('mathlive').then(({MathfieldElement})=>{
   if(cancelled)return;
   MathfieldElement.fontsDirectory=null;
   MathfieldElement.soundsDirectory=null;
   node=new MathfieldElement();
   node.mathVirtualKeyboardPolicy='manual';
   node.setAttribute('aria-labelledby',id+'-label');
   node.setAttribute('aria-describedby',id+'-description');
   node.readOnly=latest.current.readOnly;
   node.value=latest.current.value;
   node.addEventListener('input',onInput);
   container.replaceChildren(node);
   field.current=node;
   setStatus('ready');
  }).catch(()=>{if(!cancelled)setStatus('unavailable');});
  return ()=>{
   cancelled=true;
   if(node){node.removeEventListener('input',onInput);node.remove();}
   if(field.current===node)field.current=null;
  };
 },[visual,id]);
 useEffect(()=>{
  if(!field.current)return;
  field.current.readOnly=readOnly;
  if(field.current.value!==value&&inspection.ok&&inspection.balanced)field.current.value=value;
 },[value,readOnly,inspection.ok,inspection.ok&&inspection.balanced]);
 const useRaw=!visual||status==='unavailable';
 const changeSource=(next:string)=>{
  if(readOnly)return;
  if(next.length>4000){setMessage('Formula exceeds 4,000 characters. Existing source was kept.');return;}
  setMessage('');
  onChange(next);
 };
 function insert(key:MathKey){
  if(readOnly)return;
  if(!useRaw&&field.current){
   field.current.focus();
   field.current.executeCommand(['insert',key.template]);
   const next=field.current.value;
   const result=inspectLatex(next);
   if(result.ok){setMessage('');if(next!==latest.current.value)onChange(next);}
   else{field.current.value=latest.current.value;setMessage(result.reason);}
   return;
  }
  const input=raw.current;
  if(!input)return;
  try{
   const next=replaceSelection(value,input.selectionStart,input.selectionEnd,key.template);
   changeSource(next.value);
   requestAnimationFrame(()=>{if(raw.current===input){input.focus();input.setSelectionRange(next.selectionStart,next.selectionEnd);}});
  }catch{setMessage('This insertion exceeds the formula size limit.');}
 }
 return <Stack>
  <div id={id+'-label'} className="sl-label">{label}</div>
  <Segmented label="Math input mode" options={[{id:'visual',label:'Visual'},{id:'source',label:'LaTeX'}]} value={mode} onChange={setMode}/>
  <div id={id+'-description'} className="sl-help">{description??'Type a formula or use the mathematical symbols below.'}</div>
  {visual&&<div ref={host} className="sl-mathfield-host" hidden={useRaw}/>}
  {visual&&status==='loading'&&<p role="status" className="sl-help">Loading visual editor…</p>}
  {useRaw&&<textarea ref={raw} aria-labelledby={id+'-label'} aria-describedby={id+'-description'} aria-invalid={Boolean(error)||!inspection.ok} className="sl-input sl-math-source" readOnly={readOnly} spellCheck={false} value={value} onChange={event=>changeSource(event.target.value)} />}
  {!inspection.ok&&<p role="status" className="sl-error">{inspection.reason} The original source is preserved.</p>}
  {inspection.ok&&!inspection.balanced&&<p className="sl-help">Complete the braces to use visual editing.</p>}
  {status==='unavailable'&&mode==='visual'&&<p className="sl-help">Visual input unavailable. LaTeX source editing remains available.</p>}
  {!readOnly&&<Stack>
   <Segmented label="Math keyboard group" options={GROUPS} value={group} onChange={setGroup}/>
   <div className="sl-math-keyboard" role="group" aria-label="Mathematical symbols">{MATH_KEYS.filter(key=>key.group===group).map(key=><Button key={key.id} variant="outline" aria-label={key.label} title={key.label} disabled={!useRaw&&status!=='ready'} onClick={()=>insert(key)}><span aria-hidden="true"><MathExpression latex={key.preview}/></span></Button>)}</div>
  </Stack>}
  {value.trim()&&<div className="sl-math-preview"><span className="sl-help">Formatted preview</span><MathExpression latex={value} display/></div>}
  {message&&<p role="status" className="sl-error">{message}</p>}
  {error&&<p role="alert" className="sl-error">{error}</p>}
 </Stack>;
}
const EXAMPLES=[
 {id:'quadratic',label:'Quadratic formula',latex:'x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}'},
 {id:'calculus',label:'Calculus',latex:'\\int_0^2 (3x^2+1)\\,dx'},
 {id:'matrix',label:'Matrices',latex:'\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}'},
 {id:'physics',label:'Physics',latex:'v^2=u^2+2as'},
 {id:'statistics',label:'Probability',latex:'P(X=k)=\\binom{n}{k}p^k(1-p)^{n-k}'}
];
export function MathNotationDemo(){
 const [selected,setSelected]=useState(EXAMPLES[0].id),[value,setValue]=useState(EXAMPLES[0].latex),[feedback,setFeedback]=useState('');
 const reset=(id:string)=>{const ex=EXAMPLES.find(e=>e.id===id);if(ex){setSelected(id);setValue(ex.latex);setFeedback('');}};
 async function copy(){try{await navigator.clipboard.writeText(value);setFeedback('LaTeX copied.');}catch{setFeedback('Clipboard unavailable; use the LaTeX source tab.');}}
 return <Stack><Card title="Mathematics input" description="Isolated practice preview. No saved student data is changed.">
 <Segmented label="Example" options={EXAMPLES} value={selected} onChange={reset}/>
 <MathInput label="Edit formula" value={value} onChange={setValue}/>
 <Row><Button variant="outline" onClick={()=>reset(selected)}>Reset example</Button><Button variant="outline" onClick={()=>void copy()}>Copy LaTeX</Button></Row><p role="status" className="sl-help">{feedback}</p>
 </Card><Card title="Mixed text and mathematics"><MathText text={'For constant acceleration, \\(v=u+at\\). The displacement is \\[s=ut+\\frac{1}{2}at^2\\] where time is measured in seconds.'}/></Card></Stack>;
}
