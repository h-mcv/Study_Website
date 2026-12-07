import { useState } from 'react';
import { MathExpression, MathText } from './math-input';
import type { ReactNode } from 'react';
import { Button, Checkbox, RadioGroup, TextInput } from '../../src/ui/controls';
import { Card, ErrorState, Grid, Notice, Progress, Row, Stack } from './layout';
import { QuadraticExplorer, ProjectileExplorer, MarketExplorer } from './education';
import type { Quadratic, ProjectileParameters, MarketParameters } from './education';

export type FlashcardView={id:string;front:ReactNode;back:ReactNode};
export function FlashcardViewer({card,index,total,revealed,onReveal,onPrevious,onNext,onGrade}:{card:FlashcardView;index:number;total:number;revealed:boolean;onReveal:()=>void;onPrevious:()=>void;onNext:()=>void;onGrade?:(grade:'again'|'hard'|'good'|'easy')=>void}){
 if(!Number.isInteger(total)||total<1||!Number.isInteger(index)||index<0||index>=total)return <ErrorState description="Invalid card position."/>;
 return <section className="sl-stack" aria-label="Flashcard practice"><Progress label={'Card '+(index+1)+' of '+total} value={index+1} max={total} showValue={false}/><div className="sl-flashcard"><span className="sl-help">{revealed?'Answer':'Question'}</span><div key={card.id+(revealed?'-back':'-front')} className="sl-flashcard-content">{revealed?card.back:card.front}</div></div><Button full onClick={onReveal}>{revealed?'Show question':'Reveal answer'}</Button>{revealed&&onGrade&&<Grid minWidth={95}>{(['again','hard','good','easy'] as const).map(g=><Button key={g} variant="outline" onClick={()=>onGrade(g)}>{g[0].toUpperCase()+g.slice(1)}</Button>)}</Grid>}<Row><Button variant="ghost" disabled={index===0} onClick={onPrevious}>Previous</Button><span className="sl-grow"/><Button variant="ghost" disabled={index===total-1} onClick={onNext}>Next</Button></Row></section>;
}

type Option={id:string;label:string};
export type Question=
 | {id:string;kind:'single'|'multiple';prompt:string;options:readonly Option[];answer:readonly string[];explanation?:string;hint?:string}
 | {id:string;kind:'text';prompt:string;answers:readonly string[];explanation?:string;hint?:string}
 | {id:string;kind:'number';prompt:string;answer:number;absoluteTolerance:number;explanation?:string;hint?:string}
 | {id:string;kind:'order';prompt:string;options:readonly Option[];answer:readonly string[];explanation?:string;hint?:string};
export type Answer={selected:readonly string[];text:string;order:readonly string[]};
const normalise=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('en');
const numericPattern=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
function questionValid(q:Question){
 if(!q.id||!q.prompt||q.prompt.length>5000)return false;
 if(q.kind==='number')return Number.isFinite(q.answer)&&Number.isFinite(q.absoluteTolerance)&&q.absoluteTolerance>=0;
 if(q.kind==='text')return q.answers.length>0&&q.answers.length<=100&&q.answers.every(a=>a.length<=1000&&normalise(a).length>0);
 const ids=q.options.map(o=>o.id);
 return ids.length>=2&&ids.length<=30&&new Set(ids).size===ids.length&&q.answer.length>0&&new Set(q.answer).size===q.answer.length&&q.answer.every(a=>ids.includes(a))&&(q.kind!=='single'||q.answer.length===1)&&(q.kind!=='order'||q.answer.length===ids.length);
}
export function checkAnswer(question:Question,answer:Answer):boolean{
 if(!questionValid(question))throw Error('Invalid question');
 switch(question.kind){
  case 'single':case 'multiple':return new Set(answer.selected).size===answer.selected.length&&answer.selected.length===question.answer.length&&question.answer.every(x=>answer.selected.includes(x));
  case 'text':return answer.text.length<=1000&&question.answers.some(a=>normalise(a)===normalise(answer.text));
  case 'number':{const text=answer.text.trim(),n=Number(text);return text.length<=100&&numericPattern.test(text)&&Number.isFinite(n)&&Math.abs(n-question.answer)<=question.absoluteTolerance;}
  case 'order':return answer.order.length===question.answer.length&&question.answer.every((x,i)=>answer.order[i]===x);
 }
}
export function QuestionView({question,onResult}:{question:Question;onResult?:(result:{questionId:string;correct:boolean;answer:Answer})=>void}){
 return <QuestionInstance key={question.id} question={question} onResult={onResult}/>;
}
function QuestionInstance({question:q,onResult}:{question:Question;onResult?:(result:{questionId:string;correct:boolean;answer:Answer})=>void}){
 const [selected,setSelected]=useState<readonly string[]>([]),[text,setText]=useState(''),[order,setOrder]=useState<readonly string[]>(()=>q.kind==='order'?q.options.map(o=>o.id):[]),[result,setResult]=useState<boolean|null>(null),[hint,setHint]=useState(false);
 if(!questionValid(q))return <ErrorState description="Invalid practice question."/>;
 const locked=result!==null;
 const ready=q.kind==='single'||q.kind==='multiple'?selected.length>0:q.kind==='order'?true:text.trim().length>0;
 const move=(i:number,d:number)=>setOrder(old=>{const next=[...old];if(i+d>=0&&i+d<next.length)[next[i],next[i+d]]=[next[i+d],next[i]];return next;});
 function submit(){if(locked||!ready)return;const answer={selected,text,order};const correct=checkAnswer(q,answer);setResult(correct);onResult?.({questionId:q.id,correct,answer});}
 const expected=q.kind==='text'?q.answers.join(' / '):q.kind==='number'?String(q.answer):q.answer.map(id=>q.options.find(o=>o.id===id)?.label??id).join(q.kind==='order'?' → ':', ');
 return <Stack><strong>{q.prompt}</strong>{q.kind==='single'?<RadioGroup label="Choose one answer" options={q.options} value={selected[0]??''} onChange={id=>{if(!locked)setSelected([id]);}} disabled={locked}/>:q.kind==='multiple'?<Stack>{q.options.map(o=><Checkbox key={o.id} label={o.label} checked={selected.includes(o.id)} disabled={locked} onChange={v=>setSelected(s=>v?[...s,o.id]:s.filter(id=>id!==o.id))}/>)}</Stack>:q.kind==='order'?<ol className="sl-order-list">{order.map((id,i)=><li key={id}><Row><span className="sl-grow">{q.options.find(o=>o.id===id)?.label}</span><Button variant="outline" disabled={locked||i===0} aria-label={'Move item '+(i+1)+' up'} onClick={()=>move(i,-1)}>↑</Button><Button variant="outline" disabled={locked||i===order.length-1} aria-label={'Move item '+(i+1)+' down'} onClick={()=>move(i,1)}>↓</Button></Row></li>)}</ol>:<TextInput label="Your answer" value={text} readOnly={locked} onChange={e=>setText(e.target.value)}/>}
 {q.hint&&!locked&&<Button variant="ghost" onClick={()=>setHint(v=>!v)}>{hint?'Hide hint':'Show hint'}</Button>}{hint&&!locked&&<p>{q.hint}</p>}<Button full disabled={!ready||locked} onClick={submit}>Check answer</Button>{locked&&<Notice tone={result?'success':'info'} title={result?'Correct':'Review your answer'}><p>Expected: {expected}</p>{q.explanation&&<p>{q.explanation}</p>}</Notice>}</Stack>;
}

// Text-only, explicitly typed content. No HTML injection, URLs or dynamic code.
export type RichBlock={kind:'heading'|'paragraph'|'equation'|'code'|'definition';text:string;label?:string}|{kind:'list';items:readonly string[]}|{kind:'table';headers:readonly string[];rows:readonly (readonly string[])[]};
export function EducationalContent({blocks}:{blocks:readonly RichBlock[]}){
 if(blocks.length>100)return <ErrorState description="Content is too long."/>;
 return <Stack>{blocks.map((b,i)=>{
  switch(b.kind){
   case 'heading':return <h3 key={i} className="sl-card-heading">{b.text}</h3>;
   case 'paragraph':return <p key={i}><MathText text={b.text}/></p>;
   case 'equation':return <div key={i} className="sl-equation" aria-label={b.label}><MathExpression latex={b.text} display/></div>;
   case 'code':return <pre key={i} className="sl-code"><code>{b.text}</code></pre>;
   case 'definition':return <Card key={i} title={b.label??'Definition'}>{b.text}</Card>;
   case 'list':return <ul key={i}>{b.items.slice(0,100).map((text,j)=><li key={j}>{text}</li>)}</ul>;
   case 'table':return <div key={i} className="sl-table-scroll"><table className="sl-data-table"><thead><tr>{b.headers.slice(0,30).map((h,j)=><th key={j} scope="col">{h}</th>)}</tr></thead><tbody>{b.rows.slice(0,100).map((r,j)=><tr key={j}>{r.slice(0,30).map((c,k)=><td key={k}>{c}</td>)}</tr>)}</tbody></table></div>;
  }
 })}</Stack>;
}

export type ExperienceConfig={version:1;title:string;description:string;model:'projectile'|'quadratic'|'market';parameters:Record<string,number>};
const schemas={projectile:{speed:[5,50],angle:[0,90],gravity:[1,25]},quadratic:{a:[-10,10],b:[-10,10],c:[-10,10]},market:{demand:[70,130],tax:[-10,30]}} as const;
export function parseExperience(json:string):ExperienceConfig{
 if(json.length>12000)throw Error('Configuration exceeds size limit.');
 const obj:unknown=JSON.parse(json);
 const record=(o:unknown):o is Record<string,unknown>=>!!o&&typeof o==='object'&&!Array.isArray(o);
 if(!record(obj)||Object.keys(obj).some(k=>!['version','title','description','model','parameters'].includes(k))||obj.version!==1||typeof obj.title!=='string'||obj.title.length>160||!obj.title.trim()||typeof obj.description!=='string'||obj.description.length>2000||typeof obj.model!=='string'||!Object.prototype.hasOwnProperty.call(schemas,obj.model)||!record(obj.parameters))throw Error('Invalid experience configuration.');
 const model=obj.model as ExperienceConfig['model'];
 const schema=schemas[model] as Readonly<Record<string,readonly [number,number]>>;
 if(Object.keys(obj.parameters).length!==Object.keys(schema).length)throw Error('Invalid parameter count.');
 const parameters:Record<string,number>={};
 for(const [key,[min,max]] of Object.entries(schema)){const n=obj.parameters[key];if(!Object.prototype.hasOwnProperty.call(obj.parameters,key)||typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)throw Error('Invalid parameter: '+key);parameters[key]=n;}
 return {version:1,title:obj.title,description:obj.description,model,parameters};
}
export function LearningExperience({config,onChange}:{config:ExperienceConfig;onChange?:(config:ExperienceConfig)=>void}){
 let initial:ExperienceConfig;
 try{initial=parseExperience(JSON.stringify(config));}catch{return <ErrorState description="Unsupported learning experience."/>;}
 // A changed initial configuration starts a new isolated experience.
 return <ExperienceInstance key={JSON.stringify(initial)} initial={initial} onChange={onChange}/>;
}
function ExperienceInstance({initial,onChange}:{initial:ExperienceConfig;onChange?:(config:ExperienceConfig)=>void}){
 const [current,setCurrent]=useState(initial),[message,setMessage]=useState('');
 const update=(parameters:Record<string,number>)=>{const next={...current,parameters};setCurrent(next);onChange?.(next);};
 const p=current.parameters;
 async function copy(){try{await navigator.clipboard.writeText(JSON.stringify(current,null,2));setMessage('Configuration copied.');}catch{setMessage('Clipboard unavailable.');}}
 return <Card title={current.title} description={current.description}>{current.model==='projectile'?<ProjectileExplorer value={{speed:p.speed,angle:p.angle,gravity:p.gravity}} onChange={(v:ProjectileParameters)=>update({...v})}/>:current.model==='quadratic'?<QuadraticExplorer value={{a:p.a,b:p.b,c:p.c}} onChange={(v:Quadratic)=>update({...v})}/>:<MarketExplorer value={{demand:p.demand,tax:p.tax}} onChange={(v:MarketParameters)=>update({...v})}/>}<Row><Button variant="outline" onClick={()=>update({...initial.parameters})}>Reset parameters</Button><Button variant="outline" onClick={()=>void copy()}>Copy configuration</Button></Row><p role="status" className="sl-help">{message}</p></Card>;
}
