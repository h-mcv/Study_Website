import { useEffect, useRef, useState, type FormEvent } from 'react';
import { format } from '../../../../study-prep/math.js';
import { drawPlot } from '../../../../study-prep/plots.js';
import { Button, TextInput } from '../../ui/controls';
import { compileGraph, inspectGraph, transformGraphBounds, validateGraphBounds, type GraphBounds, type GraphFunction, type GraphSource, type GraphViewAction } from './graph-preview';
import '../../ui/tokens.css';

const axes=[['xmin','Minimum x'],['xmax','Maximum x'],['ymin','Minimum y'],['ymax','Maximum y']] as const;
const initial={xmin:-5,xmax:5,ymin:-10,ymax:20};
const colors=['#156b57','#a4452f','#5062b6'];
const names=['f(x)','g(x)','h(x)'];
const toFields=(bounds:GraphBounds)=>({xmin:String(bounds.xmin),xmax:String(bounds.xmax),ymin:String(bounds.ymin),ymax:String(bounds.ymax)});
type Plot=GraphBounds&{functions:GraphFunction[]};

export function GraphPlotter(){
 const [sources,setSources]=useState<GraphSource[]>([{label:'x^2-3x+2',lower:'',upper:''}]);
 const [fields,setFields]=useState(toFields(initial));
 const [plot,setPlot]=useState<Plot|null>(null);
 const [error,setError]=useState('');
 const [coordinate,setCoordinate]=useState('0');
 const [inspection,setInspection]=useState<{x:number;values:(number|null)[]}|null>(null);
 const canvas=useRef<HTMLCanvasElement>(null);
 const clear=()=>{setPlot(null);setInspection(null);setError('');};
 function changeSource(index:number,patch:Partial<GraphSource>){setSources(current=>current.map((source,i)=>i===index?{...source,...patch}:source));clear();}
 useEffect(()=>{
  if(!canvas.current||!plot)return;
  drawPlot(canvas.current,{...plot,series:plot.functions.map(fn=>fn.fn)});
 },[plot]);
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  try{
   const bounds=validateGraphBounds({xmin:Number(fields.xmin),xmax:Number(fields.xmax),ymin:Number(fields.ymin),ymax:Number(fields.ymax)});
   setPlot({...bounds,functions:compileGraph(sources)});setInspection(null);setError('');
  }catch(reason){setPlot(null);setInspection(null);setError(reason instanceof Error?reason.message:'Check the function and bounds.');}
 }
 function navigate(action:GraphViewAction|'reset'){
  if(!plot)return;
  try{
   const next=action==='reset'?initial:transformGraphBounds(plot,action);
   setFields(toFields(next));setPlot({...plot,...next});setError('');
  }catch(reason){setError(reason instanceof Error?reason.message:'View limit reached.');}
 }
 function inspect(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!plot)return;
  try{if(!coordinate.trim())throw Error('Enter an x-coordinate.');const x=Number(coordinate);setInspection({x,values:inspectGraph(plot.functions,x)});setError('');}
  catch(reason){setInspection(null);setError(reason instanceof Error?reason.message:'Check the coordinate.');}
 }
 return <>
  <h1>Graph plotter</h1>
  <form className="study-panel matrix-form sl-ui sl-tool" onSubmit={submit}>
   {sources.map((source,index)=><fieldset key={index} className="sl-fieldset sl-stack sl-card">
    <legend>{names[index]}</legend>
    <TextInput label={index===0?'Function of x':'Function '+names[index]} value={source.label} maxLength={200} required
     description={index===0?'Use radians for trigonometry. Try sin(x), 2x, sqrt(x) or 1/x.':undefined} onChange={event=>changeSource(index,{label:event.target.value})}/>
    <div className="planner-fields">
     <TextInput label={'Domain lower bound '+names[index]} type="number" step="any" placeholder="Unbounded" value={source.lower} onChange={event=>changeSource(index,{lower:event.target.value})}/>
     <TextInput label={'Domain upper bound '+names[index]} type="number" step="any" placeholder="Unbounded" value={source.upper} onChange={event=>changeSource(index,{upper:event.target.value})}/>
    </div>
    {index>0&&<Button variant="ghost" onClick={()=>{setSources(current=>current.filter((_,i)=>i!==index));clear();}}>Remove {names[index]}</Button>}
   </fieldset>)}
   <Button variant="outline" disabled={sources.length>=3} onClick={()=>{setSources(current=>[...current,{label:'x',lower:'',upper:''}]);clear();}}>Add function</Button>
   <div className="planner-fields">{axes.map(([key,title])=><TextInput key={key} label={title} type="number" step="any" value={fields[key]} required onChange={event=>{setFields(current=>({...current,[key]:event.target.value}));clear();}}/>)}</div>
   <Button type="submit">Plot function</Button>
  </form>
  {error&&<p role="status">{error}</p>}
  {plot&&<section className="study-panel sl-ui sl-tool sl-stack">
   <h2>{plot.functions.length===1?'f(x) = '+plot.functions[0]!.label:'Function comparison'}</h2>
   <div className="sl-row">{plot.functions.map((fn,i)=><span className="sl-legend-item" key={i}><span style={{background:colors[i]}}/>{names[i]} = {fn.label}</span>)}</div>
   <canvas className="graph-plot" ref={canvas} width={760} height={420} role="img" aria-label="Graph of f(x)"/>
   <div className="sl-row" role="group" aria-label="Graph view">
    {([['zoom-in','Zoom in'],['zoom-out','Zoom out'],['left','Pan left'],['right','Pan right'],['up','Pan up'],['down','Pan down'],['reset','Reset axes']] as const).map(([id,label])=><Button key={id} variant="outline" onClick={()=>navigate(id)}>{label}</Button>)}
   </div>
   <p className="sl-help">The graph is numerically sampled; it may miss narrow features or discontinuities. Inspect exact x-values separately.</p>
   <table className="matrix-result">
    <caption>Sample values</caption><thead><tr><th scope="col">x</th>{plot.functions.map((_,i)=><th key={i} scope="col">{names[i]}</th>)}</tr></thead>
    <tbody>{[0,.25,.5,.75,1].map(fraction=>{const x=plot.xmin+(plot.xmax-plot.xmin)*fraction;return <tr key={fraction}><td>{format(x)}</td>{inspectGraph(plot.functions,x).map((value,i)=><td key={i}>{value===null?'undefined':format(value)}</td>)}</tr>;})}</tbody>
   </table>
   <form className="sl-stack" onSubmit={inspect}>
    <TextInput label="Inspect x-coordinate" type="number" step="any" value={coordinate} required onChange={event=>{setCoordinate(event.target.value);setInspection(null);}}/>
    <Button type="submit" variant="outline">Inspect coordinate</Button>
   </form>
   {inspection&&<table className="matrix-result"><caption>Coordinate at x = {format(inspection.x)}</caption><tbody>{inspection.values.map((value,i)=><tr key={i}><th scope="row">{names[i]}</th><td>{value===null?'undefined':format(value)}</td></tr>)}</tbody></table>}
  </section>}
 </>;
}
