import {useState,type ReactNode} from 'react';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {calculatePracticeExpression,needsPracticeCalculator} from './practice-calculator';
import './practice-calculator.css';

const keys=[['AC','Clear'],['⌫','Backspace'],['(', 'Open parenthesis'],[')', 'Close parenthesis'],['√','Square root'],['^','Power'],['%','Percent'],['÷','Divide'],['7','7'],['8','8'],['9','9'],['×','Multiply'],['4','4'],['5','5'],['6','6'],['−','Subtract'],['1','1'],['2','2'],['3','3'],['+','Add'],['π','Pi'],['0','0'],['.','Decimal point'],['=','Equals']] as const;

export function PracticeCalculator(){
 const [expression,setExpression]=useState(''),[error,setError]=useState(''),[evaluated,setEvaluated]=useState(false),[open,setOpen]=useState(true);
 function calculate(){const value=calculatePracticeExpression(expression);if(value===null){setError('Check your calculation.');return;}setExpression(value);setError('');setEvaluated(true);}
 function press(key:string){
  setError('');
  if(key==='AC'){setExpression('');setEvaluated(false);return;}
  if(key==='⌫'){setExpression(old=>old.slice(0,-1));setEvaluated(false);return;}
  if(key==='='){calculate();return;}
  const token=key==='√'?'sqrt(':key;
  setExpression(old=>(evaluated&&/^[\d.(π√]/.test(key)?token:old+token).slice(0,160));setEvaluated(false);
 }
 return <aside className="practice-calculator" aria-label="Calculator">
  <NativeButton unstyled type="button" className="practice-calculator-toggle" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><span>Calculator</span><span aria-hidden="true">{open?'−':'+'}</span></NativeButton>
  {open&&<div className="practice-calculator-body">
   <NativeInput unstyled type="text" aria-label="Calculator expression" autoComplete="off" spellCheck={false} inputMode="text" maxLength={160} placeholder="0" value={expression} onChange={e=>{setExpression(e.currentTarget.value);setError('');setEvaluated(false);}} onKeyDown={e=>{if(e.key==='Enter'||e.key==='='){e.preventDefault();e.stopPropagation();calculate();}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setExpression('');setError('');setEvaluated(false);}}}/>
   {error&&<p role="status">{error}</p>}
   <div className="practice-calculator-keys">{keys.map(([key,label])=><NativeButton unstyled type="button" className={key==='='?'practice-calculator-equals':undefined} aria-label={label} key={key} onClick={()=>press(key)}>{key}</NativeButton>)}</div>
  </div>}
 </aside>;
}

export function PracticeCalculatorLayout({question,enabled=true,children}:{question:{id?:unknown;question?:unknown;type?:unknown;taskData?:unknown};enabled?:boolean;children:ReactNode}){
 if(!enabled||!needsPracticeCalculator(question))return <>{children}</>;
 return <div className="practice-calculator-container"><div className="practice-calculator-layout"><div className="practice-calculator-question">{children}</div><PracticeCalculator key={String(question.id??question.question)}/></div></div>;
}
