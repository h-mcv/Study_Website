import { useState } from 'react';
import type { ReactNode } from 'react';
import { lineSegments, pieSegments, stackBars } from '../subject-models/chart-data';
import type { LinePoint, BarCategory } from '../subject-models/chart-data';
import { EmptyState, ErrorState, Stack } from './layout';
import { Button, SelectField } from '../../src/ui/controls';

const colors=['var(--sl-chart-1)','var(--sl-chart-2)','var(--sl-chart-3)','var(--sl-chart-4)'];
const color=(i:number)=>colors[i%colors.length];
const fmt=(value:number|null)=>value===null?'Not available':new Intl.NumberFormat(undefined,{maximumSignificantDigits:5}).format(value);
function bounds(min:number,max:number):[number,number]{
  if(!Number.isFinite(min)||!Number.isFinite(max)||min>max)throw new RangeError('Invalid axis');
  if(min===max){const delta=Math.max(1,Math.abs(min)*.05);min-=delta;max+=delta;}
  if(!Number.isFinite(max-min)||max<=min)throw new RangeError('Axis range not supported');
  return [min,max];
}
const W=360,H=220,L=55,R=15,T=12,B=32;
function Frame({title,children,table}:{title:string;children:ReactNode;table:ReactNode}){
  return <figure className="sl-chart sl-stack"><figcaption className="sl-label">{title}</figcaption><svg viewBox={`0 0 ${W} ${H}`} className="sl-chart-svg" aria-hidden="true">{children}</svg><details><summary>View numerical data</summary>{table}</details></figure>;
}
function Axes({low,high,xLabels=[]}:{low:number;high:number;xLabels?:readonly {x:number;label:string}[]}){
  return <g>{Array.from({length:5},(_,i)=>{
    const y=T+(H-T-B)*i/4;
    return <g key={i}><line x1={L} x2={W-R} y1={y} y2={y} className="sl-chart-grid"/><text x={L-5} y={y+4} textAnchor="end" className="sl-chart-label">{fmt(high-(high-low)*i/4)}</text></g>;
  })}<line x1={L} x2={L} y1={T} y2={H-B} className="sl-chart-grid"/>{xLabels.map((x,i)=><text key={i} x={x.x} y={H-B+18} textAnchor="middle" className="sl-chart-label">{x.label}</text>)}</g>;
}
function Table({headers,rows}:{headers:readonly string[];rows:readonly (readonly ReactNode[])[]}){
  return <div className="sl-table-scroll" tabIndex={0} role="region" aria-label="Chart data table"><table className="sl-data-table"><thead><tr>{headers.map((h,i)=><th key={i} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{row.map((v,j)=>j===0?<th key={j} scope="row">{v}</th>:<td key={j}>{v}</td>)}</tr>)}</tbody></table></div>;
}
export type LineSeries={id:string;label:string;points:readonly LinePoint[];markers?:boolean;connect?:boolean};
export type ReferenceLine={id:string;label:string;value:number};
export function LineChart({title,series,area=false,references=[],inspectable=false}:{title:string;series:readonly LineSeries[];area?:boolean;references?:readonly ReferenceLine[];inspectable?:boolean}){
  const [inspection,setInspection]=useState('');
  try{
    if(references.length>8||new Set(references.map(line=>line.id)).size!==references.length||references.some(line=>!line.id||!line.label||!Number.isFinite(line.value)))throw new RangeError('Invalid reference lines');
    if(series.length>12||series.some(s=>s.points.length>500)||new Set(series.map(s=>s.id)).size!==series.length)throw new RangeError('Too many or duplicate series');
    const data=series.map(s=>({...s,segments:lineSegments(s.points)}));
    const measured=data.flatMap(s=>s.segments.flat());
    if(!measured.length)return <EmptyState title={title} description="No measured values available."/>;
    const allX=series.flatMap(s=>s.points.map(p=>p.x)),allY=[...measured.map(p=>p.y),...references.map(line=>line.value)];
    const [xmin,xmax]=bounds(Math.min(...allX),Math.max(...allX));
    const [ymin,ymax]=bounds(area?Math.min(0,...allY):Math.min(...allY),area?Math.max(0,...allY):Math.max(...allY));
    const x=(v:number)=>L+(v-xmin)/(xmax-xmin)*(W-L-R);
    const y=(v:number)=>T+(ymax-v)/(ymax-ymin)*(H-T-B);
    const positions=inspectable?[...new Set(allX)].sort((a,b)=>a-b):[];
    const selectedX=positions.find(value=>String(value)===inspection)??positions[0];
    return <Stack><Frame title={title} table={<Table headers={['Series','x','Value']} rows={series.flatMap(s=>s.points.map(p=>[s.label,fmt(p.x),fmt(p.y)]))}/>}>
      <Axes low={ymin} high={ymax} xLabels={Array.from({length:4},(_,i)=>({x:x(xmin+(xmax-xmin)*i/3),label:fmt(xmin+(xmax-xmin)*i/3)}))}/>
      {references.map(line=><line key={line.id} x1={L} x2={W-R} y1={y(line.value)} y2={y(line.value)} stroke="currentColor" strokeDasharray="5 4" opacity=".65"><title>{line.label}: {fmt(line.value)}</title></line>)}
      {selectedX!==undefined&&<line x1={x(selectedX)} x2={x(selectedX)} y1={T} y2={H-B} stroke="currentColor" strokeDasharray="3 3" opacity=".45"/>}
      {data.map((s,i)=><g key={s.id}>{s.segments.map((seg,j)=>{
        const points=seg.map(p=>x(p.x)+','+y(p.y)).join(' ');
        return <g key={j}>{area&&seg.length>1&&<polygon points={x(seg[0]!.x)+','+y(0)+' '+points+' '+x(seg[seg.length-1]!.x)+','+y(0)} fill={color(i)} opacity=".15"/>}{s.connect!==false&&<polyline points={points} fill="none" stroke={color(i)} strokeWidth={2}/>}{(s.markers||s.connect===false||seg.length===1)&&seg.map((point,k)=><circle key={k} cx={x(point.x)} cy={y(point.y)} r={3.5} fill={color(i)}><title>{s.label}: {fmt(point.x)}, {fmt(point.y)}</title></circle>)}</g>;
      })}</g>)}
    </Frame><div className="sl-row">{series.map((s,i)=><span key={s.id} className="sl-legend-item"><span style={{background:color(i)}}/>{s.label}</span>)}</div>
    {!!references.length&&<div className="sl-stack">{references.map(line=><span key={line.id} className="sl-help">{line.label}: {fmt(line.value)} (dashed reference)</span>)}</div>}
    {inspectable&&selectedX!==undefined&&<div className="sl-stack sl-card">
      <SelectField label="Inspect observation" options={positions.map(value=>({id:String(value),label:fmt(value)}))} value={String(selectedX)} onChange={setInspection}/>
      <Table headers={['Series','Value at '+fmt(selectedX)]} rows={series.map(s=>[s.label,fmt(s.points.find(point=>point.x===selectedX)?.y??null)])}/>
      <p className="sl-help">Missing observations are unavailable, not zero. Values are not interpolated.</p>
    </div>}
    </Stack>;
  }catch{return <ErrorState title={title} description="The supplied line-chart data is invalid or outside the supported range."/>;}
}
export function BarChart({title,categories,mode='absolute',layout='stacked',orientation='vertical',interactiveLegend=false}:{
 title:string;categories:readonly BarCategory[];mode?:'absolute'|'percent';layout?:'stacked'|'grouped';orientation?:'vertical'|'horizontal';interactiveLegend?:boolean;
}){
 const [hidden,setHidden]=useState<readonly string[]>([]);
 try{
  if(categories.length>40||categories.some(c=>c.values.length>20))throw new RangeError('Chart exceeds display capacity');
  if(layout==='grouped'&&mode==='percent')throw new RangeError('Percentage mode requires stacked bars');
  const data=stackBars(categories,mode);
  if(!data.domain)return <EmptyState title={title} description="No measured values available."/>;
  const ids=[...new Set(categories.flatMap(c=>c.values.map(v=>v.id)))];
  const grouped=layout==='grouped',horizontal=orientation==='horizontal';
  const values=categories.flatMap(category=>category.values.flatMap(item=>item.value===null?[]:[item.value]));
  const [min,max]=grouped?bounds(Math.min(0,...values),Math.max(0,...values)):bounds(data.domain[0]!,data.domain[1]!);
  // The domain is intentionally independent of legend visibility. Hiding a
  // segment does not recalculate other percentages or stack positions.
  const y=(v:number)=>T+(max-v)/(max-min)*(H-T-B);
  const x=(v:number)=>L+(v-min)/(max-min)*(W-L-R);
  const cell=(horizontal?H-T-B:W-L-R)/Math.max(1,data.rows.length);
  const every=Math.max(1,Math.ceil(data.rows.length/(horizontal?8:6)));
  const visible=(id:string)=>!interactiveLegend||!hidden.includes(id);
  const labels=data.rows.flatMap((row,i)=>i%every===0?[{index:i,label:row.id.length>10?row.id.slice(0,9)+'…':row.id}]:[]);
  return <Stack><Frame title={title} table={<Table headers={['Category','Series','Value','Displayed']} rows={data.rows.flatMap(row=>row.segments.map(s=>[row.id,s.id,fmt(s.value),fmt(s.displayValue)+(s.displayValue!==null&&mode==='percent'?'%':'')]))}/>}>
   {horizontal?<g>
    {Array.from({length:5},(_,i)=>{const v=min+(max-min)*i/4;return <g key={i}><line x1={x(v)} x2={x(v)} y1={T} y2={H-B} className="sl-chart-grid"/><text x={x(v)} y={H-B+18} textAnchor="middle" className="sl-chart-label">{fmt(v)}</text></g>;})}
    {labels.map(item=><text key={item.index} x={L-5} y={T+cell*(item.index+.5)+3} textAnchor="end" className="sl-chart-label">{item.label}</text>)}
    <line x1={x(0)} x2={x(0)} y1={T} y2={H-B} stroke="currentColor" opacity=".5"/>
   </g>:<>
    <Axes low={min} high={max} xLabels={labels.map(item=>({x:L+cell*(item.index+.5),label:item.label}))}/>
    <line x1={L} x2={W-R} y1={y(0)} y2={y(0)} stroke="currentColor" opacity=".5"/>
   </>}
   {data.rows.map((row,i)=><g key={row.id}>{row.segments.map(s=>{
    if(s.start===null||s.end===null||s.value===null||!visible(s.id))return null;
    const seriesIndex=ids.indexOf(s.id);
    const from=grouped?0:s.start,to=grouped?s.value:s.end;
    const barSize=cell*.72/(grouped?Math.max(1,ids.length):1);
    const offset=cell*(i+.14)+(grouped?seriesIndex*barSize:0);
    const rect=horizontal?{x:Math.min(x(from),x(to)),y:T+offset,width:Math.abs(x(to)-x(from)),height:barSize}:{x:L+offset,y:Math.min(y(from),y(to)),width:barSize,height:Math.abs(y(to)-y(from))};
    return <rect key={s.id} {...rect} fill={color(seriesIndex)}><title>{row.id} · {s.id}: {fmt(s.value)}{mode==='percent'?' ('+fmt(s.displayValue)+'%)':''}</title></rect>;
   })}</g>)}
  </Frame><div className="sl-row" role={interactiveLegend?'group':undefined} aria-label={interactiveLegend?'Visible chart series':undefined}>{ids.map((id,i)=>interactiveLegend?<Button key={id} size="sm" variant="outline" aria-pressed={visible(id)} onClick={()=>setHidden(previous=>previous.includes(id)?previous.filter(item=>item!==id):[...previous,id])}><span className="sl-legend-item"><span style={{background:color(i)}}/>{id}</span></Button>:<span key={id} className="sl-legend-item"><span style={{background:color(i)}}/>{id}</span>)}</div>
  {interactiveLegend&&<p className="sl-help">Legend controls hide or show series; axis scale, stack positions, percentages and numerical data remain unchanged.</p>}
  </Stack>;
 }catch{return <ErrorState title={title} description="The supplied bar-chart data is invalid or outside the supported range."/>;}
}
export function ProportionChart({title,items,doughnut=true}:{title:string;items:readonly {id:string;label:string;value:number}[];doughnut?:boolean}){
  const [selected,setSelected]=useState<string|null>(null);
  try{
    if(items.length>12)throw new RangeError('Too many proportion categories');
    const result=pieSegments(items);
    if(result.empty)return <EmptyState title={title} description="No positive values to compare."/>;
    const radius=doughnut?62:42,thickness=doughnut?26:84,circ=2*Math.PI*radius;
    const active=result.segments.find(s=>s.id===selected);
    return <figure className="sl-stack sl-chart"><figcaption className="sl-label">{title}</figcaption>
      <svg viewBox="0 0 180 180" className="sl-proportion" aria-hidden="true">
        {result.segments.map((s,i)=>s.fraction>0&&<circle key={s.id} cx={90} cy={90} r={radius} fill="none" stroke={color(i)} strokeWidth={thickness} strokeDasharray={`${Math.max(0,s.endFraction-s.startFraction)*circ} ${circ}`} strokeDashoffset={-s.startFraction*circ} transform="rotate(-90 90 90)" opacity={active&&active.id!==s.id?0.45:1}/>)}
        {doughnut&&<text x={90} y={96} textAnchor="middle" fill="currentColor" fontSize={18}>{active?Math.round(active.fraction*100)+'%':fmt(result.total)}</text>}
      </svg>
      <div className="sl-stack">{items.map((item,i)=><button type="button" className="sl-search-result" key={item.id} aria-pressed={selected===item.id} onClick={()=>setSelected(previous=>previous===item.id?null:item.id)}><span className="sl-legend-item"><span style={{background:color(i)}}/>{item.label}</span><span>{fmt(item.value)} · {fmt(result.segments[i]!.fraction*100)}%</span></button>)}</div>
    </figure>;
  }catch{return <ErrorState title={title} description="Proportions require valid nonnegative values."/>;}
}
