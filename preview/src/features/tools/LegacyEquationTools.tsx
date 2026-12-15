import {useId,useState,type ReactNode} from 'react';
import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import {acidity,molarity,numberValue,optionalNumber,quadratic,significantFigures,simultaneous,solveMotion,solveTriangle} from './legacy-calculations';
import './legacy-equation-tools.css';

type Format='fraction'|'decimal';
type Field={name:string;label:string;unit?:string};
const fractions=[{name:'a',label:'a'},{name:'b',label:'b'},{name:'c',label:'c'}];
const equations=['₁','₂'].map((subscript,index)=>fractions.map(field=>({name:field.name+(index+1),label:field.label+subscript})));
const motionKeys=['u','v','a','t','s'] as const;
const motionUnits={u:'m/s',v:'m/s',a:'m/s²',t:'s',s:'m'};
const motionLabels={u:'u — initial velocity',v:'v — final velocity',a:'a — acceleration',t:'t — time',s:'s — displacement'};
const motionFields=motionKeys.map(name=>({name,label:name,unit:motionUnits[name]}));
const triangleFields=[{name:'opp',label:'Opposite',unit:'units'},{name:'adj',label:'Adjacent',unit:'units'},{name:'hyp',label:'Hypotenuse',unit:'units'},{name:'angle',label:'Angle θ',unit:'°'}];
const empty=(message:string)=><p className="empty">{message}</p>;
const decimal=(value:number)=>Number.isFinite(value)?String(Math.round(value*1e6)/1e6):'—';

function InputRow({fields,values,change,wide=false,placeholder='0'}:{fields:readonly Field[];values:Record<string,string>;change:(name:string,value:string)=>void;wide?:boolean;placeholder?:string}){
 const prefix=useId();
 return <div className={'form-grid equation-inputs'+(wide?' equation-inputs-wide':'')}>{fields.map(({name,label,unit})=>{
  const id=prefix+name;
  return <div className="field" key={name}><label htmlFor={id}>{label}{unit&&<> <span className="small">({unit})</span></>}</label>
   <NativeInput id={id} type="text" inputMode={name==='a'||name==='b'||name==='c'?undefined:'decimal'} autoComplete="off" placeholder={placeholder} maxLength={60}
    value={values[name]??''} onChange={event=>change(name,event.currentTarget.value)}/></div>;
 })}</div>;
}

function ToolPage({title,subtitle,description,children,result,graph,toolbar}:{title:string;subtitle:string;description?:string;children:ReactNode;result:ReactNode;graph?:ReactNode;toolbar?:ReactNode}){
 return <div className="parity-tool-page legacy-equation-tool"><div className="page-header"><div><h1>{title}</h1><p className="muted">{subtitle}</p></div></div>
  {toolbar}<section className="card section">{description&&<p className="small">{description}</p>}{children}</section>
  <section className="card section" aria-live="polite">{result}</section>{graph}</div>;
}

function FormatButtons({format,change}:{format:Format;change:(format:Format)=>void}){
 return <div className="row equation-format" role="group" aria-label="Answer format">{(['fraction','decimal'] as const).map(option=>
  <NativeButton unstyled key={option} type="button" className={'button '+(format===option?'primary':'ghost')} aria-pressed={format===option} onClick={()=>change(option)}>{option==='fraction'?'Fractions':'Decimals'}</NativeButton>)}</div>;
}

function Fraction({value}:{value:string}){
 const [numerator,denominator]=value.split('/');
 if(!denominator||!numerator||!/^[-+]?\d+$/.test(numerator)||!/^\d+$/.test(denominator))return value;
 return <>{numerator.startsWith('-')?'−':''}<span className="quad-frac"><span className="quad-frac-num">{numerator.replace(/^-/,'')}</span><span className="quad-frac-den">{denominator}</span></span></>;
}

function Chips({rows}:{rows:readonly (readonly [string,ReactNode])[]}){
 return <div className="cao-subjects-row">{rows.map(([label,value])=><div className="cao-subject-chip" key={label}><strong>{label}</strong><span className="small">{value}</span></div>)}</div>;
}

function useInputs(){
 const [values,setValues]=useState<Record<string,string>>({});
 return {values,change:(name:string,value:string)=>setValues(previous=>({...previous,[name]:value}))};
}

function QuadraticGraph({a,b,c}:{a:number;b:number;c:number}){
 const discriminant=b*b-4*a*c;
 const roots=a?(discriminant<0?[]:[(-b+Math.sqrt(discriminant))/(2*a),(-b-Math.sqrt(discriminant))/(2*a)]):b?[-c/b]:[];
 const focus=[0,...roots,...(a?[-b/(2*a)]:[])];
 let left=Math.min(...focus),right=Math.max(...focus);
 if(right-left<1e-6){left-=5;right+=5;}
 const xPad=(right-left)*.3;
 left-=xPad;right+=xPad;
 const samples=Array.from({length:81},(_,i)=>{const x=left+(right-left)*i/80;return {x,y:a*x*x+b*x+c};});
 let bottom=Math.min(0,...samples.map(p=>p.y)),top=Math.max(0,...samples.map(p=>p.y));
 if(top-bottom<1e-6){bottom-=5;top+=5;}
 const yPad=(top-bottom)*.2;
 bottom-=yPad;top+=yPad;
 if(![left,right,bottom,top].every(Number.isFinite))return null;
 const x=(value:number)=>44+536*(value-left)/(right-left);
 const y=(value:number)=>306-286*(value-bottom)/(top-bottom);
 const path=samples.map((p,i)=>(i?'L':'M')+x(p.x).toFixed(1)+','+y(p.y).toFixed(1)).join(' ');
 const points=[{x:0,y:c}];
 for(const root of roots)if(!points.some(point=>Math.abs(point.x-root)<1e-6&&Math.abs(point.y)<1e-6))points.push({x:root,y:0});
 const tick=(value:number)=>Math.round(value*1000)/1000;
 return <section className="card section"><h3 className="quadratic-graph-title">Graph</h3><svg className="quad-graph" viewBox="0 0 600 340" role="img" aria-label="Quadratic graph with axis crossings">
  <line className="quad-graph-axis" x1={44} x2={580} y1={y(0)} y2={y(0)}/><line className="quad-graph-axis" x1={x(0)} x2={x(0)} y1={20} y2={306}/>
  <text className="quad-graph-axis-label" x={580} y={y(0)-6} textAnchor="end">x</text><text className="quad-graph-axis-label" x={x(0)+6} y={30}>y</text>
  <path className="quad-graph-curve" d={path}/>{points.map(point=><g key={point.x+':'+point.y}><circle className="quad-graph-point" cx={x(point.x)} cy={y(point.y)} r={4}/>
   <text className="quad-graph-label" x={x(point.x)} y={y(point.y)+(point.y>=(top+bottom)/2?-8:16)} textAnchor="middle">({tick(point.x)}, {tick(point.y)})</text></g>)}
 </svg></section>;
}

export function LegacyQuadraticSolver(){
 const inputs=useInputs(),[format,setFormat]=useState<Format>('fraction');
 const {a='',b='',c=''}=inputs.values;
 let result:ReactNode=empty('Enter a, b and c to see the roots.'),graph:ReactNode;
 if(a.trim()&&b.trim()&&c.trim()){
  try{
   const solved=quadratic(a,b,c);
   if(solved.kind==='all')result=empty('Every value of x is a solution — a, b and c are all 0.');
   else if(solved.kind==='none')result=empty("No solution — a and b are both 0 but c isn't.");
   else{
    const roots=format==='fraction'?solved.exact:solved.approximate.map(value=>value.replace(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi,number=>decimal(Number(number))));
    const display=format==='fraction'?roots.flatMap(root=>root.includes(' ± ')?[root.replace(' ± ',' + '),root.replace(' ± ',' − ')]:[root]):roots;
    result=<>{solved.kind==='linear'&&<p className="small">a is 0, so this is linear (bx + c = 0):</p>}{display.map(root=><p className="quad-root" key={root}>x = <Fraction value={root}/></p>)}
     {solved.kind==='repeated'&&<p className="small equation-result-note">A repeated (double) root.</p>}
     {solved.kind==='complex'&&<p className="small equation-result-note">No real roots — the discriminant is negative.</p>}</>;
   }
   const [x=0,y=0,z=0]=solved.coefficients;
   if(x||y||z)graph=<QuadraticGraph a={x} b={y} c={z}/>;
  }catch{result=empty('Enter valid numbers or fractions (e.g. 3/4) for a, b and c.');}
 }
 return <ToolPage title="Quadratic Solver" subtitle="Solves ax² + bx + c = 0."
  description="Solves ax² + bx + c = 0 — the roots update automatically as you type. Coefficients can be fractions, e.g. 3/4." result={result} graph={graph}>
  <InputRow fields={fractions} {...inputs}/><FormatButtons format={format} change={setFormat}/></ToolPage>;
}

export function LegacySimultaneousSolver(){
 const inputs=useInputs(),[format,setFormat]=useState<Format>('fraction');
 const values=equations.flat().map(field=>inputs.values[field.name]??'');
 let result:ReactNode=empty('Enter all six coefficients to see x and y.');
 if(values.every(value=>value.trim())){
  try{
   if(values.some(value=>value.includes('/')))throw Error('Decimal coefficients required.');
   const solved=simultaneous(values);
   if(solved.kind==='none')result=empty('No solution — these two lines are parallel and never meet.');
   else if(solved.kind==='infinite')result=empty('Infinitely many solutions — these two equations describe the same line.');
   else result=<Chips rows={['x','y'].map((name,i)=>[name,format==='decimal'&&solved.approximate?decimal(solved.approximate[i]!):<Fraction value={solved.exact[i]!}/>])}/>;
  }catch{result=empty('Enter valid numbers for every coefficient.');}
 }
 return <ToolPage title="Simultaneous Equations" subtitle="Solves two linear equations in x and y."
  description="Solves a₁x + b₁y = c₁ and a₂x + b₂y = c₂ — the answer updates automatically as you type." result={result}>
  {equations.map((fields,index)=><div className="equation-group" key={index}><p className="small">Equation {index+1}</p><InputRow fields={fields} {...inputs}/></div>)}
  <FormatButtons format={format} change={setFormat}/></ToolPage>;
}

function readValues<K extends string>(keys:readonly K[],values:Record<string,string>){
 const parsed={} as Record<K,number|null>,invalid:K[]=[];
 for(const key of keys){
  try{parsed[key]=optionalNumber(values[key]??'');}
  catch{invalid.push(key);parsed[key]=null;}
 }
 return {parsed,invalid,missing:keys.filter(key=>parsed[key]===null),count:keys.length-keys.filter(key=>parsed[key]===null).length};
}

export function LegacyMotionSolver(){
 const inputs=useInputs();
 const {parsed,invalid,missing,count}=readValues(motionKeys,inputs.values);
 let result;
 if(invalid.length)result=empty(`Enter a valid number for ${invalid.join(', ')}, or leave it blank if you don't know it.`);
 else if(count<3)result=empty(`Enter any 3 of the 5 values above to solve for the other 2 (${count}/3 so far).`);
 else if(count>3)result=empty('Clear a couple of fields — enter only the 3 you know, and the other 2 will be solved for automatically.');
 else{
  try{
   const answers=solveMotion(parsed);
   result=<div className="equation-solutions">{answers.length>1&&<p className="small">There are two possible answers:</p>}
    {answers.map((answer,index)=><Chips key={index} rows={missing.map(name=>[motionLabels[name],decimal(answer[name])+' '+motionUnits[name]])}/>)}</div>;
  }catch(error){result=empty(error instanceof Error?error.message:'Could not solve — check your numbers.');}
 }
 return <ToolPage title="Motion Solver" subtitle="Solves the SUVAT equations of motion for constant acceleration."
  description="Enter any 3 of the 5 values — the other 2 update automatically. Assumes constant acceleration in a straight line." result={result}>
  <InputRow fields={motionFields} {...inputs} wide placeholder="?"/></ToolPage>;
}

export function LegacyTriangleSolver(){
 const inputs=useInputs();
 const {parsed,invalid,count}=readValues(['opp','adj','hyp','angle'] as const,inputs.values);
 let result;
 if(invalid.length)result=empty(`Enter a valid number for ${invalid.join(', ')}, or leave it blank if you don't know it.`);
 else if(count<2)result=empty(`Enter any 2 of the 4 values above to solve for the rest (${count}/2 so far).`);
 else if(count>2)result=empty('Clear a couple of fields — enter only the 2 you know, and the rest will be solved for automatically.');
 else{
  try{
   const {opp,adj,hyp,angle,otherAngle}=solveTriangle(parsed);
   result=<Chips rows={[[ 'Opposite',decimal(opp)],['Adjacent',decimal(adj)],['Hypotenuse',decimal(hyp)],['Angle θ',decimal(angle)+'°'],['Other angle',decimal(otherAngle)+'°']]}/>;
  }catch{result=empty("Those values can't form a valid right-angled triangle — check a side isn't longer than the hypotenuse, and the angle is between 0° and 90°.");}
 }
 return <ToolPage title="Trigonometry Solver" subtitle="Solves a right-angled triangle using SOHCAHTOA."
  description={'Right-angled triangle — θ is the angle opposite the "opposite" side. Enter any 2 of the 4 values and the rest update automatically.'} result={result}>
  <InputRow fields={triangleFields} {...inputs} wide placeholder="?"/></ToolPage>;
}

const superscript=(number:number)=>String(number).replace(/[-0-9]/g,character=>character==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(character)]!);
function scientific(value:number){
 if(!value)return '0';
 const exponent=Math.floor(Math.log10(Math.abs(value)));
 return decimal(Math.round(value/10**exponent*1000)/1000)+' × 10'+superscript(exponent);
}
const molarityFields=[{name:'c',label:'Concentration',unit:'mol/L'},{name:'v',label:'Volume',unit:'L'},{name:'n',label:'Moles',unit:'mol'}];

export function LegacyChemistryCalculator(){
 const [mode,setMode]=useState<'ph'|'molarity'>('ph'),[field,setField]=useState('ph'),[value,setValue]=useState('');
 const input=useInputs(),{parsed,invalid,count}=readValues(['c','v','n'] as const,input.values);
 const ph=mode==='ph';
 let result:ReactNode;
 if(ph){
  try{
   if(value.trim()){
    const output=acidity(field,numberValue(value));
    result=<><Chips rows={[[ 'pH',decimal(output.ph)],['pOH',decimal(output.poh)],['[H⁺]',scientific(output.h)+' mol/L'],['[OH⁻]',scientific(output.oh)+' mol/L']]}/>
     <p className="small equation-result-note">{output.ph<7?'Acidic':output.ph>7?'Basic (alkaline)':'Neutral'} at 25°C.</p></>;
   }else result=empty('Enter a value above to see pH, pOH, [H⁺] and [OH⁻].');
  }catch{result=empty('Enter a valid value (pH/pOH between 0–14, concentrations greater than 0).');}
 }else if(invalid.length)result=empty(`Enter a valid number for ${invalid.join(', ')}, or leave it blank if you don't know it.`);
 else if(count<2)result=empty(`Enter any 2 of the 3 values above to solve for the third (${count}/2 so far).`);
 else if(count>2)result=empty('Clear a field — enter only the 2 you know, and the third will be solved for automatically.');
 else{
  try{
   const output=molarity(parsed.c,parsed.v,parsed.n);
   result=<Chips rows={[[ 'Concentration',decimal(output.c)+' mol/L'],['Volume',decimal(output.v)+' L'],['Moles',decimal(output.n)+' mol']]}/>;
  }catch{result=empty('Check the numbers — volume must be greater than zero.');}
 }
 return <ToolPage title="Chemistry Calculator" subtitle="pH, pOH, concentration and molarity conversions."
  description={ph?'Enter any one value — the other three are worked out automatically (assumes 25°C, Kw = 1×10⁻¹⁴).':'Concentration = moles ÷ volume. Enter any 2 of the 3 and the third updates automatically.'}
  result={result} toolbar={<div className="row legacy-chem-tabs" role="group" aria-label="Chemistry calculation">{(['ph','molarity'] as const).map(tab=>
   <NativeButton unstyled key={tab} type="button" className={'button '+(mode===tab?'primary':'ghost')} aria-pressed={mode===tab} onClick={()=>setMode(tab)}>{tab==='ph'?'pH / pOH':'Molarity'}</NativeButton>)}</div>}>
  {ph?<div className="row legacy-chem-value"><NativeSelect aria-label="Known quantity" value={field} onChange={event=>setField(event.currentTarget.value)}>
   <option value="ph">pH</option><option value="poh">pOH</option><option value="h">[H⁺] mol/L</option><option value="oh">[OH⁻] mol/L</option>
  </NativeSelect><NativeInput aria-label="Known value" type="text" inputMode="decimal" autoComplete="off" placeholder="e.g. 7" value={value}
   maxLength={60} onChange={event=>setValue(event.currentTarget.value)}/></div>:<InputRow fields={molarityFields} {...input} wide placeholder="?"/>}
 </ToolPage>;
}

export function LegacySignificantFigures(){
 const [value,setValue]=useState(''),[count,setCount]=useState('3');
 let result:ReactNode=empty('Enter a number above to round it to the chosen number of significant figures.');
 if(value.trim()){
  try{
   numberValue(value);
   const digits=Number(count);
   if(!Number.isInteger(digits)||digits<1||digits>15)result=empty('Choose between 1 and 15 significant figures.');
   else{
    const output=significantFigures(value,digits);
    result=<Chips rows={[[digits+' sig. fig.',output.rounded],['Scientific notation',output.mantissa+' × 10'+superscript(output.exponent)]]}/>;
   }
  }catch{result=empty('Enter a valid number.');}
 }
 return <ToolPage title="Significant Figures" subtitle="Round any number and view it in scientific notation." result={result}>
  <div className="form-grid legacy-sig-inputs">
   <label className="field">Number<NativeInput type="text" inputMode="decimal" autoComplete="off" placeholder="e.g. 0.004821" value={value}
    maxLength={60} onChange={event=>setValue(event.currentTarget.value)}/></label>
   <label className="field">Sig. figures<NativeInput type="number" min={1} max={15} value={count} onChange={event=>setCount(event.currentTarget.value)}/></label>
  </div>
 </ToolPage>;
}
