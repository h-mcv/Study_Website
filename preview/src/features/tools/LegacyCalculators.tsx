import { useContext,useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {ParityContext} from '../../parity/presentation';
import { Button, Segmented, SelectField, TextArea, TextInput } from '../../ui/controls';
import { LineChart } from '../../../design-system/react-ui/charts';
import { acidity, convertUnits, ELEMENTS, fleschLabel, molarity, numberValue, optionalNumber, PERIODIC_CATEGORIES, periodicPos, quadratic, readability, significantFigures, simultaneous, solveMotion, solveTriangle, statistics, legacyStatistics, UNIT_CATEGORIES, UNITS_DEFAULT_PAIR, unitOptions, type UnitCategory } from './legacy-calculations';
import {LegacyChemistryCalculator,LegacySignificantFigures,LegacyMotionSolver,LegacyQuadraticSolver,LegacySimultaneousSolver,LegacyTriangleSolver} from './LegacyEquationTools';
const fmt=(n:number|null)=>n===null?'Unavailable':Number(n.toPrecision(8)).toString();
const originalNumber=(n:number|null)=>n===null||!Number.isFinite(n)?'—':String(Math.round(n*1e6)/1e6);
type Field={name:string;label:string;initial?:string};
type Result=readonly (readonly [string,string])[];
function Results({rows}:{rows:Result}){const parity=!!useContext(ParityContext);return <div className={parity?"stats parity-tool-results":"app-tool-grid"} aria-live="polite">{rows.map(([label,value])=><div className={parity?"card stat":"sl-card sl-stack"} key={label}><span className={parity?"label":"sl-help"}>{label}</span><strong className={parity?"value":"sl-metric"}>{value}</strong></div>)}</div>;}
type Format='fraction'|'decimal';
function Calculator({title,legacyTitle,description,fields,calculate,formatChoice=false,formula,minimum=fields.length,legacyInitial={}}:{title:string;legacyTitle?:string;description:string;fields:readonly Field[];calculate:(data:FormData,format:Format)=>ReactNode;formatChoice?:boolean;formula?:string;minimum?:number;legacyInitial?:Record<string,string>}){
 const parity=!!useContext(ParityContext);
 const [result,setResult]=useState<ReactNode>(null),[error,setError]=useState('');
 const [values,setValues]=useState<Record<string,string>>(()=>Object.fromEntries(fields.map(field=>[field.name,legacyInitial[field.name]??''])));
 const [format,setFormat]=useState<Format>('fraction');
 function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();try{setResult(calculate(new FormData(event.currentTarget),format));setError('');}catch(e){setResult(null);setError(e instanceof Error?e.message:'Check the values.');}}
 if(parity){
  let live:ReactNode=null,problem='';
  if(fields.filter(field=>values[field.name]?.trim()).length>=minimum){
   try{const data=new FormData();for(const field of fields)data.set(field.name,values[field.name]??'');live=calculate(data,format);}catch(e){problem=e instanceof Error?e.message:'Check the values.';}
  }
  return <div className="parity-tool-page"><div className="page-header"><div><h1>{legacyTitle??title}</h1><p className="muted">{description}</p></div></div><section className="card section sl-stack">{formula&&<div className="parity-tool-formula">{formula}</div>}<form className="sl-stack" onSubmit={event=>event.preventDefault()}><div className="planner-fields parity-tool-fields">{fields.map(field=><TextInput key={field.name} name={field.name} label={field.label} value={values[field.name]??''} onChange={event=>setValues(previous=>({...previous,[field.name]:event.target.value}))} maxLength={60}/>)}</div>{formatChoice&&<Segmented label="Answer format" options={[{id:'fraction',label:'Exact / Fraction'},{id:'decimal',label:'Decimal'}]} value={format} onChange={value=>setFormat(value as Format)}/>}</form></section><section className="card section sl-stack" aria-live="polite">{problem?<p role="status">{problem}</p>:live??<p className="empty">Enter {minimum===fields.length?'the':'at least '+minimum} known values above to see the result.</p>}</section></div>;
 }
 return <><h1>{title}</h1><p>{description}</p><form className="study-panel sl-stack" onSubmit={submit} onChange={()=>{setResult(null);setError('');}}><div className="planner-fields">{fields.map(field=><TextInput key={field.name} name={field.name} label={field.label} defaultValue={field.initial??''} maxLength={60}/>)}</div><Button type="submit">Calculate</Button></form>{error&&<p role="alert">{error}</p>}{result&&<section className="study-panel sl-stack">{result}</section>}</>;
}
const raw=(data:FormData,key:string)=>String(data.get(key)??'');
const opt=(data:FormData,key:string)=>optionalNumber(raw(data,key));
export function QuadraticSolver(){const parity=!!useContext(ParityContext);return parity?<LegacyQuadraticSolver/>:<Calculator title="Quadratic solver" legacyTitle="Quadratic Solver" formula="ax² + bx + c = 0" formatChoice description="Solve ax² + bx + c = 0. Decimal and fraction coefficients are supported." fields={[{name:'a',label:'Coefficient a',initial:'1'},{name:'b',label:'Coefficient b',initial:'-3'},{name:'c',label:'Coefficient c',initial:'2'}]} calculate={(data,format)=>{
 const r=quadratic(raw(data,'a'),raw(data,'b'),raw(data,'c')), [a,b,c]=r.coefficients as [number,number,number];
 const vertex=a?-b/(2*a):0,span=Math.max(5,Math.abs(vertex)*.5),points=Array.from({length:101},(_,i)=>{const x=vertex-span+2*span*i/100;return {x,y:a*x*x+b*x+c};});
 return <><Results rows={[['Solution',r.kind==='all'?'Every real x':r.kind==='none'?'No solution':(format==='decimal'?r.approximate:r.exact).join(', ')],['Discriminant',r.discriminant??'Not quadratic'],['Approximate roots',r.approximate.join(', ')||'Not applicable']]}/>{(a||b)&&Math.abs(vertex)<1e10&&<LineChart title="Quadratic graph" series={[{id:'f',label:'y = ax² + bx + c',points}]} references={[{id:'zero',label:'x-axis',value:0}]}/>}</>;
 }}/>;}
export function SimultaneousSolver(){const parity=!!useContext(ParityContext);return parity?<LegacySimultaneousSolver/>:<Calculator title="Simultaneous equation solver" legacyTitle="Simultaneous Equations" formula="a₁x + b₁y = c₁     ·     a₂x + b₂y = c₂" formatChoice description="Solve a₁x + b₁y = c₁ and a₂x + b₂y = c₂ using exact fractions." fields={['a1','b1','c1','a2','b2','c2'].map((name,i)=>({name,label:name,initial:['2','1','5','1','3','5'][i]!}))} calculate={(data,format)=>{const r=simultaneous(['a1','b1','c1','a2','b2','c2'].map(key=>raw(data,key)));return <Results rows={r.kind==='unique'?[['x',format==='decimal'&&r.approximate?fmt(r.approximate[0]!):r.exact[0]!],['y',format==='decimal'&&r.approximate?fmt(r.approximate[1]!):r.exact[1]!]]:[['Solution',r.kind==='none'?'No solution':'Infinitely many solutions']]}/>;}}/>;}
const motionFields=[{name:'u',label:'Initial velocity u (m/s)'},{name:'v',label:'Final velocity v (m/s)'},{name:'a',label:'Acceleration a (m/s²)'},{name:'t',label:'Time t (s)'},{name:'s',label:'Displacement s (m)'}];
export function SuvatCalculator(){const parity=!!useContext(ParityContext);return parity?<LegacyMotionSolver/>:<Calculator title="SUVAT calculator" legacyTitle="Motion Solver" minimum={3} formula="v = u + at · s = ut + ½at² · v² = u² + 2as" description="Enter any three known values. Leave two blank. Assumes constant acceleration in one dimension." fields={motionFields} calculate={data=>{const rows=solveMotion({u:opt(data,'u'),v:opt(data,'v'),a:opt(data,'a'),t:opt(data,'t'),s:opt(data,'s')});return <>{rows.map((row,i)=><div className="sl-stack" key={i}><h2>Solution {i+1}</h2><Results rows={motionFields.map(field=>[field.label,fmt(row[field.name as keyof typeof row])])}/></div>)}<p>v = u + at · s = ut + ½at² · v² = u² + 2as</p></>;}}/>;}
export function TrigonometrySolver(){const parity=!!useContext(ParityContext);return parity?<LegacyTriangleSolver/>:<Calculator title="Trigonometry solver" legacyTitle="Trigonometry Solver" minimum={2} description="Enter two known values of a right-angled triangle. Angles are in degrees." fields={[{name:'opp',label:'Opposite'},{name:'adj',label:'Adjacent'},{name:'hyp',label:'Hypotenuse'},{name:'angle',label:'Angle θ (degrees)'}]} calculate={data=>{const r=solveTriangle({opp:opt(data,'opp'),adj:opt(data,'adj'),hyp:opt(data,'hyp'),angle:opt(data,'angle')});const scale=180/Math.max(r.opp,r.adj),w=r.adj*scale,h=r.opp*scale;return <><Results rows={Object.entries(r).map(([key,v])=>[key,fmt(v)])}/><svg viewBox="0 0 260 240" className="sl-edu-svg" role="img" aria-label="Solved right-angled triangle"><path d={`M30 210H${30+w}V${210-h}Z`} fill="var(--sl-chart-1)" fillOpacity=".08" stroke="var(--sl-chart-1)" strokeWidth="2"/><text x={30+w/2} y="228" textAnchor="middle" fill="currentColor">{fmt(r.adj)}</text><text x={40+w} y={210-h/2} fill="currentColor">{fmt(r.opp)}</text><text x={40} y="200" fill="currentColor">{fmt(r.angle)}°</text></svg><p>sin θ = opposite/hypotenuse · cos θ = adjacent/hypotenuse · tan θ = opposite/adjacent</p></>;}}/>;}
export function ChemistryCalculator(){
 const parity=!!useContext(ParityContext);
 const [mode,setMode]=useState('ph'),[field,setField]=useState('ph');
 if(parity)return <LegacyChemistryCalculator/>;
 return <><Segmented label="Chemistry calculation" options={[{id:'ph',label:'pH and pOH'},{id:'moles',label:'Molarity'}]} value={mode} onChange={setMode}/>{mode==='ph'?<><div className="study-panel"><SelectField label="Known quantity" options={[{id:'ph',label:'pH'},{id:'poh',label:'pOH'},{id:'h',label:'Hydrogen ion concentration (mol/L)'},{id:'oh',label:'Hydroxide ion concentration (mol/L)'}]} value={field} onChange={setField}/></div><Calculator key={field} title="Chemistry calculator" legacyTitle="Chemistry Calculator" description="pH and concentration conversion at 25 °C (Kw = 10⁻¹⁴)." fields={[{name:'known',label:'Known value',initial:field==='ph'||field==='poh'?'7':'1e-7'}]} calculate={data=>{const r=acidity(field,numberValue(raw(data,'known')));return <Results rows={[['pH',fmt(r.ph)],['pOH',fmt(r.poh)],['[H⁺] mol/L',fmt(r.h)],['[OH⁻] mol/L',fmt(r.oh)]]}/>;}}/></>:<Calculator key="moles" title="Chemistry calculator" legacyTitle="Chemistry Calculator" minimum={2} description="Concentration = amount ÷ volume. Enter any two." fields={[{name:'c',label:'Concentration (mol/L)'},{name:'v',label:'Volume (L)'},{name:'n',label:'Amount (mol)'}]} calculate={data=>{const r=molarity(opt(data,'c'),opt(data,'v'),opt(data,'n'));return <Results rows={[['Concentration (mol/L)',fmt(r.c)],['Volume (L)',fmt(r.v)],['Amount (mol)',fmt(r.n)]]}/>;}}/>}</>;
}
export function SignificantFiguresCalculator(){const parity=!!useContext(ParityContext);return parity?<LegacySignificantFigures/>:<Calculator title="Significant figures calculator" legacyTitle="Significant Figures" legacyInitial={{sig:"3"}} description="Round to 1–15 significant figures, retaining significant trailing zeros in scientific notation." fields={[{name:'n',label:'Number',initial:'12345.6'},{name:'sig',label:'Significant figures',initial:'3'}]} calculate={data=>{const r=significantFigures(raw(data,'n'),numberValue(raw(data,'sig')));return <Results rows={[['Rounded number',r.rounded],['Scientific notation',r.mantissa+' × 10^'+r.exponent]]}/>;}}/>;}
export function UnitConverter(){
 const parity=!!useContext(ParityContext);
 const [category,setCategory]=useState<UnitCategory>('length'),[from,setFrom]=useState('m'),[to,setTo]=useState('ft'),[value,setValue]=useState(parity?'':'1');
 let result:string;try{result=fmt(convertUnits(numberValue(value),category,from,to));}catch(e){result=e instanceof Error?e.message:'Invalid value';}
 const options=unitOptions(category).map(id=>({id,label:category==='temperature'?(({C:'°C',F:'°F',K:'K'} as Record<string,string>)[id]??id):id}));
 const changeCategory=(id:string)=>{if(!Object.hasOwn(UNIT_CATEGORIES,id))return;const c=id as UnitCategory;setCategory(c);setFrom(UNITS_DEFAULT_PAIR[c][0]!);setTo(UNITS_DEFAULT_PAIR[c][1]!);};
 if(parity){
  const entered=Number.parseFloat(value);
  let converted:number|null=null;
  try{if(Number.isFinite(entered))converted=convertUnits(entered,category,from,to);}catch{/* Invalid values keep the original empty result. */}
  const fromLabel=options.find(option=>option.id===from)?.label,toLabel=options.find(option=>option.id===to)?.label;
  return <div className="parity-tool-page parity-units">
   <div className="page-header"><div><h1>Unit Converter</h1><p className="muted">Convert between common units used across school subjects.</p></div></div>
   <section className="card section">
    <div className="row unit-category-buttons" role="group" aria-label="Category">{Object.entries(UNIT_CATEGORIES).map(([id,item])=>
     <NativeButton type="button" className={'button '+(category===id?'primary':'ghost')} key={id} aria-pressed={category===id} onClick={()=>changeCategory(id)}>{item.label}</NativeButton>)}
    </div>
    <div className="row parity-unit-native">
     <label className="field unit-value">Value<NativeInput value={value} inputMode="decimal" autoComplete="off" maxLength={60} onChange={event=>setValue(event.currentTarget.value)}/></label>
     <label className="field">From<NativeSelect aria-label="From" value={from} onChange={event=>setFrom(event.currentTarget.value)}>
      {options.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
     </NativeSelect></label>
     <NativeButton type="button" className="button ghost" aria-label="Swap from and to units" onClick={()=>{setFrom(to);setTo(from);}}>⇄</NativeButton>
     <label className="field">To<NativeSelect aria-label="To" value={to} onChange={event=>setTo(event.currentTarget.value)}>
      {options.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
     </NativeSelect></label>
    </div>
   </section>
   <section className="card section" aria-live="polite">
    {!Number.isFinite(entered)?<p className="empty">Enter a number to convert.</p>:converted===null?<p className="empty">Choose valid units.</p>:<>
     <div className="cao-calc-total"><strong>{originalNumber(converted)}</strong><span className="small">{toLabel}</span></div>
     <p className="small unit-conversion-result">{originalNumber(entered)} {fromLabel} = {originalNumber(converted)} {toLabel}</p>
    </>}
   </section>
  </div>;
 }
 return <><h1>Unit converter</h1><section className="study-panel sl-stack"><SelectField label="Category" options={Object.entries(UNIT_CATEGORIES).map(([id,d])=>({id,label:d.label}))} value={category} onChange={id=>{if(!Object.hasOwn(UNIT_CATEGORIES,id))return;const c=id as UnitCategory;setCategory(c);setFrom(UNITS_DEFAULT_PAIR[c][0]!);setTo(UNITS_DEFAULT_PAIR[c][1]!);}}/><TextInput label="Value" value={value} onChange={e=>setValue(e.target.value)} maxLength={60}/><div className="planner-fields"><SelectField label="From unit" options={options} value={from} onChange={setFrom}/><SelectField label="To unit" options={options} value={to} onChange={setTo}/></div><Button variant="outline" onClick={()=>{setFrom(to);setTo(from);}}>Swap units</Button><Results rows={[[to,result]]}/><p className="sl-help">Uses the original conversion factors. Pint, gallon and fluid ounce are imperial (UK) units.</p></section></>;
}
export function WordCounter(){
 const parity=!!useContext(ParityContext);
 const [text,setText]=useState(''),r=readability(text);
 if(parity){
  const minutes=(value:number)=>value<1?'< 1 min':Math.round(value)+' min';
  return <div className="parity-tool-page parity-word-counter">
   <div className="page-header"><div><h1>Word Counter &amp; Readability</h1><p className="muted">Paste your essay or answer to check it against a word limit and see how readable it is.</p></div></div>
   <section className="card section"><NativeTextArea unstyled aria-label="Your text" value={text} placeholder="Paste or type your essay or answer here…" onChange={event=>setText(event.currentTarget.value)} maxLength={100000}/></section>
   <section className="card section" aria-live="polite">{r?<>
    <Results rows={[['Words',String(r.wordCount)],['Characters',String(r.charCount)],['Sentences',String(r.sentenceCount)],['Paragraphs',String(r.paragraphCount)]]}/>
    <Results rows={[['Reading time',minutes(r.readingTimeMin)],['Speaking time',minutes(r.speakingTimeMin)],['Words/sentence',originalNumber(r.avgWordsPerSentence)],['Readability',fleschLabel(r.fleschScore)]]}/>
    <p className="small">Flesch reading ease: {originalNumber(Math.max(0,Math.min(100,r.fleschScore)))} · Estimated grade level: {originalNumber(Math.max(0,r.fkGrade))}. Syllable counts are estimated, so treat this as a guide rather than an exact score.</p>
   </>:<p className="empty">Paste or type your text above to see word counts and a readability score.</p>}</section>
  </div>;
 }
 return <><h1>Word counter</h1><section className="study-panel sl-stack"><TextArea label="Your text" value={text} onChange={event=>setText(event.target.value)} maxLength={100000} rows={10} showCount/><Button variant="outline" onClick={()=>setText('')}>Clear text</Button>{r?<><Results rows={[['Words',String(r.wordCount)],['Characters',String(r.charCount)],['Sentences',String(r.sentenceCount)],['Paragraphs',String(r.paragraphCount)],['Reading time',fmt(r.readingTimeMin)+' min'],['Speaking time',fmt(r.speakingTimeMin)+' min'],['Flesch reading ease',fmt(Math.max(0,Math.min(100,r.fleschScore)))],['Readability',fleschLabel(r.fleschScore)]]}/><p className="sl-help">English-language readability uses estimated syllable counts, 200 reading words/min and 130 speaking words/min. No text leaves this page.</p></>:<p>Enter text to see its statistics.</p>}</section></>;
}
export function StatisticsCalculator(){
 const parity=!!useContext(ParityContext);
 const [text,setText]=useState(parity?'':'4, 8, 15, 16, 23, 42'),[result,setResult]=useState<ReturnType<typeof statistics>|null>(null),[error,setError]=useState('');
 if(parity)return <LegacyStatistics text={text} setText={setText}/>;
 return <><h1>Statistics calculator</h1><form className="study-panel sl-stack" onSubmit={e=>{e.preventDefault();try{setResult(statistics(text));setError('');}catch(e){setResult(null);setError(e instanceof Error?e.message:'Invalid data');}}}><TextArea label="Data values" value={text} onChange={e=>{setText(e.target.value);setResult(null);setError('');}} maxLength={100000} rows={5}/><Button type="submit">Calculate</Button></form>{error&&<p role="alert">{error}</p>}{result&&<section className="study-panel sl-stack"><Results rows={[['Count',String(result.n)],['Mean',fmt(result.mean)],['Median',fmt(result.median)],['Mode',result.mode.join(', ')||'None'],['Sum',fmt(result.sum)],['Range',fmt(result.range)],['Population variance',fmt(result.variance)],['Population standard deviation',fmt(result.stdDev)],['Minimum',fmt(result.min)],['Lower quartile',fmt(result.q1)],['Upper quartile',fmt(result.q3)],['Maximum',fmt(result.max)],['IQR',fmt(result.iqr)]]}/>{result.n>=4&&result.q1!==null&&result.q3!==null&&<BoxPlot min={result.min} q1={result.q1} median={result.median} q3={result.q3} max={result.max}/>}<p>Quartiles exclude the overall median for odd sample sizes. Population variance divides by n.</p>{result.outliers.length>0&&<p>Possible outliers (1.5 × IQR): {result.outliers.join(', ')}</p>}</section>}</>;
}
function LegacyStatistics({text,setText}:{text:string;setText:(value:string)=>void}){
 let values:ReturnType<typeof legacyStatistics>|undefined;
 try{values=legacyStatistics(text);}catch{/* The original uses the empty result for input with no finite numbers. */}
 const display=originalNumber;
 return <div className="parity-tool-page parity-statistics">
  <div className="page-header"><div><h1>Statistics Calculator</h1><p className="muted">Paste or type a list of numbers to get an instant summary.</p></div></div>
  <section className="card section">
   <p className="small">Separate numbers with commas, spaces or new lines.</p>
   <NativeTextArea unstyled aria-label="Data values" placeholder="e.g. 4, 8, 15, 16, 23, 42" value={text}
    onChange={event=>setText(event.currentTarget.value)} maxLength={100000}/>
  </section>
  <section className="card section parity-statistics-result" aria-live="polite">
   {values?<><Results rows={[['Count',String(values.n)],['Sum',display(values.sum)],['Mean',display(values.mean)],['Median',display(values.median)]]}/>
    <Results rows={[['Mode',values.mode.map(display).join(', ')||'None'],['Range',display(values.range)],['Std. deviation',display(values.stdDev)],['Variance',display(values.variance)]]}/>
    <Results rows={[['Min',display(values.min)],['Q1',display(values.q1)],['Q3',display(values.q3)],['Max',display(values.max)]]}/>
    {values.n>=4&&values.q1!==null&&values.q3!==null?<LegacyBoxPlot min={values.min} q1={values.q1} median={values.median} q3={values.q3} max={values.max} display={display}/>
     :<p className="small">Enter at least 4 numbers to see a box plot.</p>}
    {!!values.outliers.length&&<p className="small">Possible outlier{values.outliers.length===1?'':'s'} (outside 1.5×IQR): {values.outliers.map(display).join(', ')}</p>}
   </>:<p className="empty">Enter a list of numbers above (separated by commas, spaces or new lines) to see the stats.</p>}
  </section>
 </div>;
}
function LegacyBoxPlot({min,q1,median,q3,max,display}:{min:number;q1:number;median:number;q3:number;max:number;display:(value:number)=>string}){
 const span=(max-min)||1,pad=span*.1,domainMin=min-pad,domainMax=max+pad;
 const domain=domainMax-domainMin;
 const x=(value:number)=>Number.isFinite(domain)&&domain>0?34+(value-domainMin)/domain*532:300;
 const [left,lower,middle,upper,right]=[min,q1,median,q3,max].map(x) as [number,number,number,number,number];
 return <section className="card section parity-statistics-plot">
  <h3>Box plot</h3>
  <svg viewBox="0 0 600 90" role="img" aria-label="Box plot using minimum, quartiles, median and maximum">
   <path d={`M${left} 46H${lower} M${upper} 46H${right} M${left} 39V53 M${right} 39V53`}/>
   <rect x={lower} y="32" width={Math.max(1,upper-lower)} height="28"/>
   <path d={`M${middle} 32V60`}/>
   {[min,q1,median,q3,max].map((value,index)=><text key={index} x={x(value)} y={index%2?24:76} textAnchor="middle">{display(value)}</text>)}
  </svg>
 </section>;
}
function BoxPlot({min,q1,median,q3,max}:{min:number;q1:number;median:number;q3:number;max:number}){const x=(v:number)=>30+(max===min?.5:(v-min)/(max-min))*300;return <svg viewBox="0 0 360 100" className="sl-chart-svg" role="img" aria-label="Box plot using minimum, quartiles, median and maximum"><path d={`M${x(min)} 50H${x(max)} M${x(min)} 36V64 M${x(max)} 36V64`} stroke="currentColor"/><rect x={x(q1)} y="30" width={Math.max(1,x(q3)-x(q1))} height="40" fill="var(--sl-chart-1)" fillOpacity=".2" stroke="var(--sl-chart-1)"/><path d={`M${x(median)} 30V70`} stroke="currentColor" strokeWidth="2"/>{[min,q1,median,q3,max].map((v,i)=><text key={i} x={x(v)} y={i%2?20:86} fill="currentColor" textAnchor="middle" fontSize="10">{fmt(v)}</text>)}</svg>;}
export function PeriodicTable(){
 const parity=!!useContext(ParityContext);
 const [query,setQuery]=useState(''),[category,setCategory]=useState('all'),[selected,setSelected]=useState(parity?0:1);
 const q=query.trim().toLowerCase(),matches=ELEMENTS.filter(e=>(category==='all'||e.cat===category)&&(!q||e.name.toLowerCase().includes(q)||e.sym.toLowerCase()===q||String(e.z)===q));
 const selectedElement=ELEMENTS.find(e=>e.z===selected);
 const element=selectedElement??ELEMENTS[0]!;
 if(parity){
  const color=(id:string)=>PERIODIC_CATEGORIES.find(item=>item.id===id)?.color??'var(--muted)';
  const colourStyle=(id:string)=>({'--cat-color':color(id)} as CSSProperties);
  function card(item:typeof ELEMENTS[number],offset=0){
   const location=periodicPos(item.z);
   return <NativeButton key={item.z} unstyled type="button" className={'periodic-card'+(selected===item.z?' selected':'')+(matches.includes(item)?'':' dim')}
    aria-pressed={selected===item.z} aria-label={item.name+' ('+item.sym+')'} title={item.name}
    style={{...colourStyle(item.cat),gridRow:location.row-offset,gridColumn:location.col}} onClick={()=>setSelected(item.z)}>
    <span className="periodic-z">{item.z}</span><span className="periodic-sym">{item.sym}</span><span className="periodic-mass">{item.mass}</span>
   </NativeButton>;
  }
  return <div className="parity-tool-page parity-periodic">
   <div className="page-header"><div><h1>Periodic Table</h1><p className="muted">All 118 elements — search by name, symbol or atomic number.</p></div></div>
   <section className="card section">
    <NativeInput aria-label="Find element" placeholder="Search by name, symbol or atomic number…" value={query} onChange={event=>setQuery(event.currentTarget.value)}/>
    <div className="row periodic-legend" role="group" aria-label="Element category">
     {[{id:'all',label:'All'},...PERIODIC_CATEGORIES].map(item=><NativeButton key={item.id} unstyled type="button"
      className={'periodic-legend-chip'+(category===item.id?' active':'')} style={colourStyle(item.id)} aria-pressed={category===item.id} onClick={()=>setCategory(item.id)}>{item.label}</NativeButton>)}
    </div>
    {(q||category!=='all')&&!matches.length&&<p className="small periodic-no-matches">No elements match — the rest of the table is shown dimmed below.</p>}
   </section>
   <section className="card section">{selectedElement?<div className="periodic-detail" style={colourStyle(element.cat)}>
    <div className="periodic-detail-sym">{element.sym}</div><div><strong>{element.name}</strong>
     <span className="small">Atomic number {element.z} · atomic mass {element.mass} · {PERIODIC_CATEGORIES.find(item=>item.id===element.cat)?.label??element.cat}</span></div>
   </div>:<p className="empty">Select an element below to see details, or search above.</p>}</section>
   <section className="card section"><div className="periodic-shape-wrap" role="region" aria-label="Periodic table grid" tabIndex={0}>
    <div className="periodic-shape">{ELEMENTS.filter(item=>periodicPos(item.z).row<=7).map(item=>card(item))}
     <div className="periodic-placeholder" style={{gridColumn:3,gridRow:6}}>57–71</div><div className="periodic-placeholder" style={{gridColumn:3,gridRow:7}}>89–103</div>
    </div>
    <div className="periodic-shape periodic-shape-footer">{ELEMENTS.filter(item=>periodicPos(item.z).row>7).map(item=>card(item,7))}</div>
   </div></section>
  </div>;
 }
 return <><h1>Periodic table</h1><section className="study-panel sl-stack"><TextInput label="Find element" value={query} onChange={e=>setQuery(e.target.value)} onClear={()=>setQuery('')}/><SelectField label="Element category" options={[{id:'all',label:'All elements'},...PERIODIC_CATEGORIES.map(c=>({id:c.id,label:c.label}))]} value={category} onChange={setCategory}/><p role="status">{matches.length} matching elements</p><Results rows={[['Element',element.name+' ('+element.sym+')'],['Atomic number',String(element.z)],['Mass / isotope mass number',String(element.mass)],['Category',element.cat]]}/><div className="periodic-scroll" role="region" aria-label="Periodic table grid" tabIndex={0}><div className="periodic-grid">{ELEMENTS.map(e=>{const p=periodicPos(e.z);return <Button key={e.z} variant="outline" size="sm" disabled={!matches.includes(e)} aria-pressed={e.z===selected} aria-label={e.name+' ('+e.sym+')'} onClick={()=>setSelected(e.z)} style={{gridRow:p.row,gridColumn:p.col,borderTop:'3px solid '+(PERIODIC_CATEGORIES.find(c=>c.id===e.cat)?.color??'currentColor')}}><span>{e.z}</span><strong>{e.sym}</strong></Button>;})}</div></div><p className="sl-help">Original StudyLC element reference data. Atomic masses are rounded; radioactive elements may show an isotope mass number. Check the prescribed exam reference table for assessment.</p></section></>;
}
