import { useState, type ReactNode } from 'react';
import { Button, Segmented, SelectField, TextArea, TextInput } from '../../ui/controls';
import { acidBase, analyzeWriting, convertUnit, displayNumber as fmt, numberInput, parseStatistics, significantFigures, solveMolarity, solveMotion, solveTriangle, summarizeStatistics, unitCategories, type PHField, type UnitCategory } from './legacy-calculators';

type Cell=readonly [string,ReactNode];
function Results({rows,title='Results'}:{rows:readonly Cell[];title?:string}){
 return <section className="study-panel sl-stack" aria-label={title} aria-live="polite"><h2>{title}</h2><dl className="app-tool-grid">{rows.map(([label,value])=><div className="sl-card sl-stack" key={label}><dt className="sl-help">{label}</dt><dd className="sl-result-number">{value}</dd></div>)}</dl></section>;
}
function calculate<T>(fn:()=>T):{value:T;error:null}|{value:null;error:string}{
 try{return {value:fn(),error:null};}catch(e){return {value:null,error:e instanceof Error?e.message:'Check your values.'};}
}
function ErrorText({message}:{message:string|null}){return message&&<p role="status" className="sl-error">{message}</p>;}
function Inputs<K extends string>({fields,raw,change}:{fields:readonly (readonly [K,string])[];raw:Record<K,string>;change:(key:K,value:string)=>void}){
 return <div className="planner-fields">{fields.map(([id,label])=><TextInput key={id} label={label} value={raw[id]} inputMode="decimal" onChange={e=>change(id,e.target.value)} onClear={()=>change(id,'')}/>)}</div>;
}
export function UnitConverter(){
 const [category,setCategory]=useState<UnitCategory>('length'),[value,setValue]=useState('1'),[from,setFrom]=useState('m'),[to,setTo]=useState('ft');
 const choices=Object.keys(unitCategories[category].units).map(id=>({id,label:({C:'°C',F:'°F',ukPint:'UK pint',ukGallon:'UK gallon',ukFlOz:'UK fl oz'} as Record<string,string>)[id]??id}));
 const result=calculate(()=>{const n=numberInput(value);return n===null?null:convertUnit(n,category,from,to);});
 return <><h1>Unit converter</h1><section className="study-panel sl-stack">
  <SelectField label="Measurement" options={Object.entries(unitCategories).map(([id,c])=>({id,label:c.label}))} value={category} onChange={id=>{if(!Object.hasOwn(unitCategories,id))return;const c=id as UnitCategory;setCategory(c);setFrom(unitCategories[c].pair[0]);setTo(unitCategories[c].pair[1]);}}/>
  <TextInput label="Value" inputMode="decimal" value={value} onChange={e=>setValue(e.target.value)}/>
  <div className="planner-fields"><SelectField label="From" options={choices} value={from} onChange={setFrom}/><SelectField label="To" options={choices} value={to} onChange={setTo}/></div>
  <Button variant="outline" onClick={()=>{setFrom(to);setTo(from);}}>Swap units</Button>
 </section><ErrorText message={result.error}/>{result.value!==null&&<Results rows={[[choices.find(c=>c.id===to)?.label??to,fmt(result.value)]]}/>}</>;
}
export function WordCounter(){
 const [text,setText]=useState('');const r=analyzeWriting(text);
 return <><h1>Word counter and readability</h1><section className="study-panel sl-stack"><TextArea label="Your text" value={text} onChange={e=>setText(e.target.value)} maxLength={100000} rows={10} showCount autoResize/><Button variant="outline" onClick={()=>setText('')}>Clear text</Button><p className="sl-help">Text is processed locally. Readability and time are English-language estimates, not assessment grades.</p></section>{r&&<Results rows={ [['Words',r.wordCount],['Characters',r.charCount],['Sentences',r.sentenceCount],['Paragraphs',r.paragraphCount],['Words per sentence',fmt(r.average)],['Flesch reading ease',fmt(r.flesch)],['Estimated US grade level',fmt(r.grade)],['Reading time',fmt(r.reading)+' min'],['Speaking time',fmt(r.speaking)+' min']]}/>}</>;
}
export function SignificantFigures(){
 const [raw,setRaw]=useState('0.004821'),[count,setCount]=useState('3');const r=calculate(()=>significantFigures(raw,Number(count)));
 return <><h1>Significant figures and scientific notation</h1><section className="study-panel sl-stack"><TextInput label="Number" value={raw} inputMode="decimal" onChange={e=>setRaw(e.target.value)}/><SelectField label="Significant figures" value={count} options={Array.from({length:15},(_,i)=>({id:String(i+1),label:String(i+1)}))} onChange={setCount}/></section><ErrorText message={r.error}/>{r.value&&<Results rows={ [['Rounded value',r.value.decimal],['Scientific notation',<>{r.value.mantissa} × 10<sup>{r.value.exponent}</sup></>]]}/>}</>;
}
export function StatisticsCalculator(){
 const [raw,setRaw]=useState('');const result=calculate(()=>summarizeStatistics(parseStatistics(raw)));const r=result.value;
 return <><h1>Statistics calculator</h1><section className="study-panel sl-stack"><TextArea label="Observations" value={raw} maxLength={100000} rows={5} onChange={e=>setRaw(e.target.value)} description="Separate numbers with spaces, commas, semicolons or new lines."/><p className="sl-help">Population variance and standard deviation; quartiles use median of halves, excluding the middle observation in odd-sized datasets.</p></section><ErrorText message={result.error}/>{r&&<><Results rows={ [['Count',r.n],['Sum',fmt(r.sum)],['Mean',fmt(r.mean)],['Median',fmt(r.median)],['Mode',r.mode.map(fmt).join(', ')||'None'],['Range',fmt(r.range)],['Variance',fmt(r.variance)],['Standard deviation',fmt(r.stdDev)],['Minimum',fmt(r.min)],['Q1',fmt(r.q1)],['Q3',fmt(r.q3)],['Maximum',fmt(r.max)],['IQR',fmt(r.iqr)]]}/>{r.n>=4&&r.q1!==null&&r.q3!==null&&<section className="study-panel"><h2>Box plot</h2><BoxPlot min={r.min} max={r.max} q1={r.q1} q3={r.q3} median={r.median}/></section>}{r.outliers.length>0&&<p>Possible outliers (1.5 × IQR): {r.outliers.map(fmt).join(', ')}</p>}</>}</>;
}
function BoxPlot({min,max,q1,q3,median}:{min:number;max:number;q1:number;q3:number;median:number}){
 const x=(v:number)=>30+(max===min?.5:(v-min)/(max-min))*300;
 return <svg viewBox="0 0 360 110" className="sl-chart-svg" role="img" aria-label={'Box plot: minimum '+fmt(min)+', Q1 '+fmt(q1)+', median '+fmt(median)+', Q3 '+fmt(q3)+', maximum '+fmt(max)}><line x1={x(min)} x2={x(max)} y1={47} y2={47} stroke="currentColor"/>{[min,max].map((v,i)=><line key={i} x1={x(v)} x2={x(v)} y1={34} y2={60} stroke="currentColor"/>)}<rect x={x(q1)} y={26} width={Math.max(1,x(q3)-x(q1))} height={42} fill="var(--sl-chart-1)" fillOpacity=".2" stroke="var(--sl-chart-1)"/><line x1={x(median)} x2={x(median)} y1={26} y2={68} stroke="var(--sl-chart-1)" strokeWidth="2"/><text x={30} y={94} className="sl-chart-label">{fmt(min)}</text><text x={330} y={94} textAnchor="end" className="sl-chart-label">{fmt(max)}</text></svg>;
}
const triangleFields=[['opp','Opposite'],['adj','Adjacent'],['hyp','Hypotenuse'],['angle','Angle θ (°)']] as const;
export function TrigonometrySolver(){
 const [raw,setRaw]=useState({opp:'',adj:'',hyp:'',angle:''});
 const r=calculate(()=>solveTriangle({opp:numberInput(raw.opp),adj:numberInput(raw.adj),hyp:numberInput(raw.hyp),angle:numberInput(raw.angle)}));
 const ready=Object.values(raw).filter(v=>v.trim()).length>=2;
 return <><h1>Trigonometry solver</h1><section className="study-panel sl-stack"><p>Enter any two known values for a right-angled triangle.</p><Inputs fields={triangleFields} raw={raw} change={(key,value)=>setRaw({...raw,[key]:value})}/><svg viewBox="0 0 300 180" className="sl-chart-svg" role="img" aria-label="Right triangle schematic"><path d="M30 150H265V25Z" fill="var(--sl-chart-1)" fillOpacity=".1" stroke="currentColor" strokeWidth="2"/><path d="M250 150V135H265" fill="none" stroke="currentColor"/><text x={140} y={171} textAnchor="middle" className="sl-chart-label">Adjacent</text><text x={270} y={95} className="sl-chart-label">Opp.</text><text x={130} y={69} className="sl-chart-label">Hypotenuse</text><text x={85} y={139} className="sl-chart-label">θ</text></svg><p className="sl-help">Schematic not to scale.</p></section>{ready&&<ErrorText message={r.error}/>} {r.value&&<Results rows={ [['Opposite',fmt(r.value.opp)],['Adjacent',fmt(r.value.adj)],['Hypotenuse',fmt(r.value.hyp)],['Angle θ',fmt(r.value.angle)+'°'],['Other angle',fmt(r.value.otherAngle)+'°']]}/>}</>;
}
const motionFields=[['u','Initial velocity u (m/s)'],['v','Final velocity v (m/s)'],['a','Acceleration a (m/s²)'],['t','Time t (s)'],['s','Displacement s (m)']] as const;
export function SuvatCalculator(){
 const [raw,setRaw]=useState({u:'',v:'',a:'',t:'',s:''});
 const r=calculate(()=>solveMotion({u:numberInput(raw.u),v:numberInput(raw.v),a:numberInput(raw.a),t:numberInput(raw.t),s:numberInput(raw.s)}));
 const ready=Object.values(raw).filter(v=>v.trim()).length>=3;
 return <><h1>SUVAT calculator</h1><section className="study-panel sl-stack"><p>Enter exactly three known values for straight-line motion with constant acceleration.</p><Inputs fields={motionFields} raw={raw} change={(key,value)=>setRaw({...raw,[key]:value})}/><Button variant="outline" onClick={()=>setRaw({u:'',v:'',a:'',t:'',s:''})}>Clear values</Button></section>{ready&&<ErrorText message={r.error}/>} {r.value?.map((row,i)=><Results key={i} title={r.value!.length>1?'Solution '+(i+1):'Results'} rows={motionFields.map(([key,label])=>[label,fmt(row[key])])}/>)}</>;
}
const chemFields=[['ph','pH'],['poh','pOH'],['h','[H⁺] (mol/L)'],['oh','[OH⁻] (mol/L)']] as const;
const molFields=[['c','Concentration (mol/L)'],['v','Volume (L)'],['n','Amount (mol)']] as const;
export function ChemistryCalculator(){
 const [mode,setMode]=useState('ph'),[field,setField]=useState<PHField>('ph'),[raw,setRaw]=useState('7'),[mol,setMol]=useState({c:'',v:'',n:''});
 const p=calculate(()=>{const v=numberInput(raw);return v===null?null:acidBase(field,v);});
 const m=calculate(()=>solveMolarity(numberInput(mol.c),numberInput(mol.v),numberInput(mol.n)));
 return <><h1>Chemistry calculator</h1><section className="study-panel sl-stack"><Segmented label="Calculation" options={[{id:'ph',label:'pH / pOH'},{id:'molarity',label:'Molarity'}]} value={mode} onChange={setMode}/>
 {mode==='ph'?<><p>At 25°C, using K<sub>w</sub> = 10<sup>−14</sup>.</p><SelectField label="Known quantity" options={chemFields.map(([id,label])=>({id,label}))} value={field} onChange={v=>setField(v as PHField)}/><TextInput label="Known value" value={raw} inputMode="decimal" onChange={e=>setRaw(e.target.value)}/></>:<><p>Concentration = amount ÷ volume. Enter any two quantities.</p><Inputs fields={molFields} raw={mol} change={(key,value)=>setMol({...mol,[key]:value})}/></>}</section>
 {mode==='ph'?<><ErrorText message={p.error}/>{p.value&&<Results rows={[...chemFields.map(([key,label])=>[label,fmt(p.value![key])] as const),['Classification',p.value.ph<7?'Acidic':p.value.ph>7?'Alkaline':'Neutral']]}/>}</>:<>{Object.values(mol).filter(v=>v.trim()).length>=2&&<ErrorText message={m.error}/>} {m.value&&<Results rows={molFields.map(([key,label])=>[label,fmt(m.value![key])])}/>}</>}</>;
}
