import { useState, type FormEvent } from 'react';
import { format } from '../../../../study-prep/math.js';
import { Button, Checkbox, SelectField, TextInput } from '../../ui/controls';
import { BarChart, LineChart } from '../../../design-system/react-ui/charts';
import { continuousProbability, discreteProbability, probabilityBins } from './probability-preview';
import '../../ui/tokens.css';

const methods=[{id:'binomial',label:'Binomial'},{id:'poisson',label:'Poisson'},{id:'normal',label:'Normal'}];
const events=[{id:'between',label:'Between two values'},{id:'below',label:'At most'},{id:'above',label:'At least'}];
type Result={kind:'discrete';data:ReturnType<typeof discreteProbability>;k:number;lower:number|null}|{kind:'normal';data:ReturnType<typeof continuousProbability>;label:string};
export function ProbabilityCalculator(){
 const [method,setMethod]=useState('binomial');
 const [range,setRange]=useState(false);
 const [eventType,setEventType]=useState('between');
 const [result,setResult]=useState<Result|null>(null);
 const [error,setError]=useState('');
 const binomial=method==='binomial',normal=method==='normal';
 const clear=()=>{setResult(null);setError('');};
 function calculate(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const fields=new FormData(event.currentTarget);
  try{
   if(normal){
    const lower=eventType==='below'?-Infinity:Number(fields.get('lower'));
    const upper=eventType==='above'?Infinity:Number(fields.get('upper'));
    const data=continuousProbability(Number(fields.get('mean')),Number(fields.get('sd')),lower,upper);
    setResult({kind:'normal',data,label:eventType==='below'?'P(X ≤ '+format(upper)+')':eventType==='above'?'P(X ≥ '+format(lower)+')':'P('+format(lower)+' ≤ X ≤ '+format(upper)+')'});
   }else{
    const k=Number(fields.get('outcome')),lower=binomial&&range?Number(fields.get('rangeLower')):null;
    setResult({kind:'discrete',k,lower,data:discreteProbability({kind:binomial?'binomial':'poisson',n:Number(fields.get('trials')),parameter:Number(fields.get('parameter')),k,lower})});
   }
   setError('');
  }catch(reason){setResult(null);setError(reason instanceof Error?reason.message:'Check the distribution inputs.');}
 }
 const bins=result?.kind==='discrete'&&result.data.probabilities?probabilityBins(result.data.probabilities,result.lower??result.k,result.k):null;
 return <>
  <h1>Probability distribution calculator</h1>
  <form className="study-panel matrix-form sl-ui sl-tool" onSubmit={calculate} onChange={clear}>
   <SelectField label="Distribution" options={methods} value={method} onChange={value=>{setMethod(value);clear();}}/>
   {normal?<div className="sl-stack">
    <div className="planner-fields">
     <TextInput name="mean" label="Mean (μ)" type="number" step="any" defaultValue={0} required/>
     <TextInput name="sd" label="Standard deviation (σ)" type="number" step="any" min={.000001} defaultValue={1} required/>
    </div>
    <SelectField label="Probability event" options={events} value={eventType} onChange={value=>{setEventType(value);clear();}}/>
    <div className="planner-fields">
     {eventType!=='below'&&<TextInput name="lower" label="Lower bound" type="number" step="any" defaultValue={-1} required/>}
     {eventType!=='above'&&<TextInput name="upper" label="Upper bound" type="number" step="any" defaultValue={1} required/>}
    </div>
   </div>:<>
    <div className="planner-fields">
     {binomial&&<TextInput name="trials" label="Number of trials (n)" type="number" min={0} max={1000} defaultValue={10} required/>}
     <TextInput key={method} name="parameter" label={binomial?'Success probability (p)':'Mean (λ)'} type="number" min={0} max={binomial?1:1000} step="any" defaultValue={binomial?.3:3} required/>
     <TextInput name="outcome" label="Outcome (k)" type="number" min={0} max={1000} defaultValue={3} required/>
    </div>
    {binomial&&<Checkbox label="Calculate an inclusive range" checked={range} onChange={value=>{setRange(value);clear();}}/>}
    {binomial&&range&&<TextInput name="rangeLower" label="Range lower bound" type="number" min={0} max={1000} defaultValue={1} required/>}
   </>}
   <Button type="submit">Calculate probability</Button>
  </form>
  <div aria-live="polite">
   {error&&<p>{error}</p>}
   {result?.kind==='discrete'&&<section className="study-panel sl-ui sl-tool sl-stack">
    <table className="matrix-result"><caption>{binomial?'Binomial':'Poisson'} probability</caption>
     <thead><tr><th scope="col">Measure</th><th scope="col">Value</th></tr></thead>
     <tbody>{([['P(X = k)',result.data.exact],['P(X ≤ k)',result.data.cumulative],['Mean',result.data.mean],['Variance',result.data.variance],...(result.data.range===null?[]:[['Inclusive range probability',result.data.range] as const])] as const).map(([label,value])=><tr key={label}><th scope="row">{label}</th><td>{format(value)}</td></tr>)}</tbody>
    </table>
    <p>Standard deviation: {format(result.data.standardDeviation)}</p>
    <p className="sl-help">An individual probability is the chance of exactly k. A cumulative probability includes all outcomes up to and including k.</p>
    {bins&&<><BarChart title="Binomial probability mass" categories={bins.bins}/><p className="sl-help">{bins.grouped?'Adjacent outcomes are grouped into bars; each bar is the total probability of those outcomes. ':'Each bar represents one outcome. '}Selected colour shows the requested {result.lower===null?'outcome':'inclusive range'}.</p></>}
   </section>}
   {result?.kind==='normal'&&<section className="study-panel sl-ui sl-tool sl-stack">
    <h2>{result.label}</h2><strong className="sl-metric">{format(result.data.probability)}</strong>
    <p>Mean: {format(result.data.mean)} · Variance: {format(result.data.variance)} · Standard deviation: {format(result.data.standardDeviation)}</p>
    <LineChart title="Standardised normal density (z)" series={[{id:'density',label:'Density',points:result.data.points},{id:'selected',label:'Selected interval',points:result.data.highlighted}]} area/>
    <p className="sl-help">The chart uses standard scores and displays z = −4 to 4. The calculated probability includes the full requested interval. A continuous density is not the probability of one exact value; probability comes from area under the curve.</p>
   </section>}
  </div>
 </>;
}
