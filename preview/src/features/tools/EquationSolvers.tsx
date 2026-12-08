import { useState } from 'react';
import { Button, Segmented, TextInput } from '../../ui/controls';
import { LineChart } from '../../../design-system/react-ui/charts';
import { displayNumber } from './legacy-calculators';
import { fractionNumber, fractionText, parseFraction, quadratic, simultaneous } from './exact-equations';

function Coefficients({labels,values,change}:{labels:readonly string[];values:readonly string[];change:(i:number,v:string)=>void}){
 return <div className="planner-fields">{labels.map((label,i)=><TextInput key={label} label={label} value={values[i]??''} maxLength={49} onChange={e=>change(i,e.target.value)}/>)}</div>;
}
function OutputFormat({value,onChange}:{value:string;onChange:(v:string)=>void}){
 return <Segmented label="Output format" value={value} onChange={onChange} options={[{id:'exact',label:'Exact'},{id:'decimal',label:'Decimals'}]}/>;
}
export function QuadraticSolver(){
 const [values,setValues]=useState(['1','-5','6']),[mode,setMode]=useState('exact');
 let result:ReturnType<typeof quadratic>|null=null,error='',points:{x:number;y:number}[]=[];
 if(values.every(v=>v.trim()))try{
  const a=parseFraction(values[0]!),b=parseFraction(values[1]!),c=parseFraction(values[2]!);
  result=quadratic(a,b,c);
  if(result.kind==='roots'){
   const [an,bn,cn]=[a,b,c].map(fractionNumber);
   const relevant=[0,...result.roots.filter(r=>r.imaginary===0).map(r=>r.real)];
   if(an!==0)relevant.push(-bn!/(2*an!));
   const min=Math.min(...relevant),max=Math.max(...relevant),padding=Math.max(2,(max-min)*.3),lo=min-padding,hi=max+padding;
   points=Array.from({length:101},(_,i)=>{const x=lo+(hi-lo)*i/100;return {x,y:an!*x*x+bn!*x+cn!};});
   if(points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))points=[];
  }
 }catch(e){error=e instanceof Error?e.message:'Check the coefficients.';}
 return <><h1>Quadratic solver</h1><section className="study-panel sl-stack"><p>Solve ax² + bx + c = 0. Coefficients may be decimals or fractions.</p><Coefficients labels={['a','b','c']} values={values} change={(i,v)=>setValues(old=>old.map((n,j)=>i===j?v:n))}/><OutputFormat value={mode} onChange={setMode}/><Button variant="outline" onClick={()=>setValues(['','',''])}>Clear coefficients</Button></section>{error&&<p role="status" className="sl-error">{error}</p>}{result&&<section className="study-panel sl-stack" aria-label="Equation results" aria-live="polite">{result.kind==='all'?<p>Every real number is a solution.</p>:result.kind==='none'?<p>No solution.</p>:<>{result.discriminant!==null&&<p>Discriminant: {fractionText(result.discriminant)}</p>}{result.roots.map((root,i)=><div className="sl-card" key={i}><strong>x = {mode==='exact'?root.exact:displayNumber(root.real)+(root.imaginary!==0?(root.imaginary<0?' − ':' + ')+displayNumber(Math.abs(root.imaginary))+'i':'')}</strong></div>)}{result.roots.some(r=>r.imaginary!==0)&&<p>No real roots.</p>}{points.length>0&&<LineChart title="Graph of y = ax² + bx + c" series={[{id:'equation',label:'y',points}]} references={[{id:'zero',label:'y = 0',value:0}]} inspectable/>}</>}</section>}</>;
}
export function SimultaneousSolver(){
 const [values,setValues]=useState(['2','1','5','1','-1','1']),[mode,setMode]=useState('exact');
 let r:ReturnType<typeof simultaneous>|null=null,error='';
 if(values.every(v=>v.trim()))try{r=simultaneous(...values.map(parseFraction) as [ReturnType<typeof parseFraction>,ReturnType<typeof parseFraction>,ReturnType<typeof parseFraction>,ReturnType<typeof parseFraction>,ReturnType<typeof parseFraction>,ReturnType<typeof parseFraction>]);}catch(e){error=e instanceof Error?e.message:'Check the coefficients.';}
 const change=(i:number,v:string)=>setValues(old=>old.map((n,j)=>i===j?v:n));
 return <><h1>Simultaneous equation solver</h1><section className="study-panel sl-stack"><p>Enter the coefficients of two linear equations a₁x + b₁y = c₁ and a₂x + b₂y = c₂.</p><h2>Equation 1</h2><Coefficients labels={['a₁','b₁','c₁']} values={values.slice(0,3)} change={change}/><h2>Equation 2</h2><Coefficients labels={['a₂','b₂','c₂']} values={values.slice(3)} change={(i,v)=>change(i+3,v)}/><OutputFormat value={mode} onChange={setMode}/></section>{error&&<p role="status" className="sl-error">{error}</p>}{r&&<section className="study-panel sl-stack" aria-label="Equation results" aria-live="polite">{r.kind==='point'?<><strong>x = {mode==='exact'?fractionText(r.x):displayNumber(fractionNumber(r.x))}</strong><strong>y = {mode==='exact'?fractionText(r.y):displayNumber(fractionNumber(r.y))}</strong></>:<p>{r.kind==='all'?'Infinitely many solutions.':'No solution.'}</p>}</section>}</>;
}
