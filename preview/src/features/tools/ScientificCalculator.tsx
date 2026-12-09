import { useState } from 'react';
import { Button, Segmented, TextInput } from '../../ui/controls';
import { evaluateScientific, displayScientific, type AngleMode } from './scientific-calculator';
import { gtx, cw } from './scientific-keys';
const inverses:Record<string,string>={'sin(':'asin(','cos(':'acos(','tan(':'atan(','log(':'10^(','ln(':'exp('};
export function ScientificCalculator(){
 const [model,setModel]=useState('gtx'),[mode,setMode]=useState<AngleMode>('DEG'),[shift,setShift]=useState(false),[expr,setExpr]=useState(''),[answer,setAnswer]=useState(0),[result,setResult]=useState(''),[error,setError]=useState(''),[evaluated,setEvaluated]=useState(false),[history,setHistory]=useState<{expression:string;result:string}[]>([]);
 function calculate(){
  try{const value=evaluateScientific(expr,mode,answer),formatted=displayScientific(value);setAnswer(value);setResult(formatted);setHistory(old=>[{expression:expr,result:formatted},...old].slice(0,12));setExpr(formatted);setEvaluated(true);setError('');}
  catch(e){setError(e instanceof Error?e.message:'Invalid calculation');setResult('');setEvaluated(false);}
 }
 function press(raw:string){
  let key=raw.trim();setError('');
  if(key==='='){calculate();return;}
  if(key==='ac'){setExpr('');setResult('');setEvaluated(false);return;}
  if(key==='del'){setExpr(old=>old.slice(0,-1));setResult('');setEvaluated(false);return;}
  if(key==='shift'||key==='alpha'){setShift(v=>!v);return;}
  if(['mode','home','settings','up','optn','tools'].includes(key)){setMode(v=>v==='DEG'?'RAD':'DEG');return;}
  if(shift&&Object.hasOwn(inverses,key)){key=inverses[key]!;setShift(false);}
  if(key==='neg')key='-';if(key==='fraction')key='/';if(key==='ans')key='Ans';
  const startsNew=/^(?:\d|\.|Ans|pi|e|[a-z]+\(|\()/.test(key);
  setExpr(old=>((evaluated&&startsNew?'':old)+key).slice(0,500));setResult('');setEvaluated(false);
 }
 const keys=model==='cw'?cw:gtx;
 return <><h1>Scientific calculator</h1><p>Use your keyboard or the on-screen keypad. Independent calculator with layouts inspired by the fx-85GTX and fx-85GT CW.</p>
  <div className="study-panel sl-stack">
   <Segmented label="Calculator layout" options={[{id:'gtx',label:'fx-85GTX'},{id:'cw',label:'fx-85GT CW'}]} value={model} onChange={setModel}/>
   <Segmented label="Angle mode" options={[{id:'DEG',label:'DEG'},{id:'RAD',label:'RAD'}]} value={mode} onChange={v=>{if(v==='DEG'||v==='RAD')setMode(v);}}/>
   <form className="sl-card sl-stack" onSubmit={event=>{event.preventDefault();calculate();}}>
    <div className="sl-row"><span className="sl-help">{shift?'SHIFT · ':''}{mode}</span><span className="sl-grow"/><span className="sl-help">Ans = {displayScientific(answer)}</span></div>
    <TextInput label="Calculator expression" value={expr} onChange={event=>{setExpr(event.target.value);setError('');setResult('');setEvaluated(false);}} maxLength={500} autoComplete="off" spellCheck={false}/>
    <div aria-live="polite">{error?<p role="alert">{error}</p>:<output className="sl-metric">{result}</output>}</div>
    <div className="scientific-keypad" style={{gridTemplateColumns:'repeat('+(model==='cw'?6:5)+', minmax(0, 1fr))'}}>
     {keys.map(([label,key,kind],i)=><Button key={i} size="sm" type="button" variant={kind==='orange'?'primary':'outline'} aria-pressed={key==='shift'||key==='alpha'?shift:undefined} onClick={()=>press(key!)}>{label}</Button>)}
     {['(',')',',','×','%'].map(key=><Button key={key} size="sm" variant="outline" onClick={()=>press(key==='×'?'*':key)}>{key}</Button>)}
    </div>
    <Button type="submit">Calculate</Button>
   </form>
   <div className="sl-row"><h2>History</h2><span className="sl-grow"/><Button variant="outline" onClick={()=>setHistory([])}>Clear history</Button></div>
   {history.length?<ul className="planner-list">{history.map((item,i)=><li key={i}><span>{item.expression}</span><strong>{item.result}</strong><Button variant="ghost" onClick={()=>{setExpr(item.expression);setResult('');setError('');setEvaluated(false);}}>Reuse calculation {i+1}</Button></li>)}</ul>:<p>No recent calculations.</p>}
   <p className="sl-help">Mode-related keys toggle the angle mode in this browser implementation. This is not a hardware emulator. Functions include inverse trigonometry, roots, logarithms, combinations and permutations (use nCr(n,r) and nPr(n,r)). History remains in this page.</p>
  </div></>;
}
