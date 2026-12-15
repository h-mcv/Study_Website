import { useContext,useState } from 'react';
import {ParityContext} from '../../parity/presentation';
import {NativeInput} from '../../ui/native-controls';
import { Button, Segmented, TextInput } from '../../ui/controls';
import { evaluateScientific, displayScientific, type AngleMode } from './scientific-calculator';
import { gtx, cw } from './scientific-keys';
const inverses:Record<string,string>={'sin(':'asin(','cos(':'acos(','tan(':'atan(','log(':'10^(','ln(':'exp('};
export function ScientificCalculator(){
 const parity=!!useContext(ParityContext);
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
  if(['mode','home','settings','up','optn','tools'].includes(key)){if(parity)setShift(v=>!v);else setMode(v=>v==='DEG'?'RAD':'DEG');return;}
  if(shift&&Object.hasOwn(inverses,key)){key=inverses[key]!;setShift(false);}
  if(key==='neg')key='-';if(key==='fraction')key='/';if(key==='ans')key='Ans';
  const startsNew=/^(?:\d|\.|Ans|pi|e|[a-z]+\(|\()/.test(key);
  setExpr(old=>((evaluated&&startsNew?'':old)+key).slice(0,500));setResult('');setEvaluated(false);
 }
 const keys=model==='cw'?cw:gtx;
 if(parity)return <div className="parity-tool-page"><div className="page-header"><div><h1>Scientific Calculator</h1><p className="muted">Choose the calculator layout and use the keys or your keyboard.</p></div></div><div className="sl-row parity-scientific-select"><Segmented label="Calculator layout" options={[{id:'gtx',label:'Casio fx-85GTX'},{id:'cw',label:'Casio fx-85GT CW'}]} value={model} onChange={setModel}/><Button variant="outline" aria-label="Angle mode" onClick={()=>setMode(value=>value==='DEG'?'RAD':'DEG')}>{mode} mode</Button></div>
 <div className="mh-calculator-layout"><form className={'mh-calculator '+(model==='cw'?'fx85-gtcw':'fx85-gtx')} onSubmit={event=>{event.preventDefault();calculate();}}><div className="mh-calc-brand">CASIO · SCIENTIFIC CALCULATOR</div><div className="mh-calc-model">{model==='cw'?'fx-85GT CW':'fx-85GTX'}</div><div className="mh-calc-screen"><div className="mh-calc-screen-meta"><span>{shift?'SHIFT':''}</span><span>{mode}</span></div><NativeInput className="mh-calc-expression" aria-label="Calculator expression" placeholder="0" value={expr} onChange={event=>{setExpr(event.target.value);setError('');setResult('');setEvaluated(false);}} maxLength={500} autoComplete="off" spellCheck={false}/><div className="mh-calc-result" aria-live="polite">{error?<span role="alert">{error}</span>:<output>{result}</output>}</div></div><div className="mh-calc-keys" style={{gridTemplateColumns:'repeat('+(model==='cw'?6:5)+',minmax(0,1fr))'}}>{keys.map(([label,key,kind],index)=><Button key={index} size="sm" type="button" className={'mh-calc-key '+kind} variant="outline" aria-pressed={key==='shift'||key==='alpha'?shift:undefined} onClick={()=>press(key!)}>{label}</Button>)}</div><p className="mh-calculator-note">Independent digital calculator. It does not store anything in your study records.</p></form>
 <aside className="card section sl-stack"><div className="section-title"><h3>History</h3><Button variant="ghost" onClick={()=>setHistory([])}>Clear</Button></div><div className="mh-calc-history">{history.length?history.map((item,index)=><Button className="mh-calc-history-item" key={index} variant="ghost" aria-label={'Reuse calculation '+(index+1)} onClick={()=>{setExpr(item.expression);setResult('');setError('');setEvaluated(false);}}><span>{item.expression}</span><strong>{item.result}</strong></Button>):<p className="small">Your recent calculations will appear here.</p>}</div><p className="small">Functions include trigonometry, inverse trigonometry, logarithms, powers, roots, factorials, combinations, permutations and modulus.</p></aside></div>
 <section className="card section"><h2>How to use this scientific calculator</h2><p>Enter a calculation using the on-screen keys or your keyboard, then press equals or Enter. Choose the fx-85GTX or fx-85GT CW layout to match the calculator style you are familiar with.</p><h3>Scientific calculator functions</h3><p>Use SHIFT for inverse trigonometric functions. This calculator also supports logarithms, powers, roots, factorials, combinations, permutations and modulus.</p><h3>Degrees and radians</h3><p>Select DEG for degrees or RAD for radians. Check the displayed angle mode before calculating.</p><h3>Frequently asked questions</h3><h4>Can I use this as an online scientific calculator?</h4><p>Yes. It runs in your browser without a separate download.</p><h4>Does it support trigonometry?</h4><p>Yes, with degree and radian modes.</p><h4>Can I see previous calculations?</h4><p>Recent calculations appear in History. Use Clear to reset the list.</p></section></div>;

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
