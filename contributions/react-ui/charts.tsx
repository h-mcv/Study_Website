import { useState } from 'react';
import type { ReactNode } from 'react';
import { lineSegments, pieSegments, stackBars } from '../subject-models/chart-data';
import type { LinePoint, BarCategory } from '../subject-models/chart-data';
import { EmptyState, ErrorState, Stack } from './layout';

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
export type LineSeries={id:string;label:string;points:readonly LinePoint[]};
export function LineChart({title,series,area=false}:{title:string;series:readonly LineSeries[];area?:boolean}){
  try{
    if(series.length>12||series.some(s=>s.points.length>500)||new Set(series.map(s=>s.id)).size!==series.length)throw new RangeError('Too many or duplicate series');
    const data=series.map(s=>({...s,segments:lineSegments(s.points)}));
    const measured=data.flatMap(s=>s.segments.flat());
    if(!measured.length)return <EmptyState title={title} description="No measured values available."/>;
    const allX=series.flatMap(s=>s.points.map(p=>p.x)),allY=measured.map(p=>p.y);
    const [xmin,xmax]=bounds(Math.min(...allX),Math.max(...allX));
    const [ymin,ymax]=bounds(area?Math.min(0,...allY):Math.min(...allY),area?Math.max(0,...allY):Math.max(...allY));
    const x=(v:number)=>L+(v-xmin)/(xmax-xmin)*(W-L-R);
    const y=(v:number)=>T+(ymax-v)/(ymax-ymin)*(H-T-B);
    return <Stack><Frame title={title} table={<Table headers={['Series','x','Value']} rows={series.flatMap(s=>s.points.map(p=>[s.label,fmt(p.x),fmt(p.y)]))}/>}>
      <Axes low={ymin} high={ymax} xLabels={Array.from({length:4},(_,i)=>({x:x(xmin+(xmax-xmin)*i/3),label:fmt(xmin+(xmax-xmin)*i/3)}))}/>
      {data.map((s,i)=><g key={s.id}>{s.segments.map((seg,j)=>{
        const points=seg.map(p=>x(p.x)+','+y(p.y)).join(' ');
        return <g key={j}>{area&&seg.length>1&&<polygon points={x(seg[0].x)+','+y(0)+' '+points+' '+x(seg[seg.length-1].x)+','+y(0)} fill={color(i)} opacity=".15"/>}<polyline points={points} fill="none" stroke={color(i)} strokeWidth={2}/>{seg.length===1&&<circle cx={x(seg[0].x)} cy={y(seg[0].y)} r={3} fill={color(i)}/>}</g>;
      })}</g>)}
    </Frame><div className="sl-row">{series.map((s,i)=><span key={s.id} className="sl-legend-item"><span style={{background:color(i)}}/>{s.label}</span>)}</div></Stack>;
  }catch{return <ErrorState title={title} description="The supplied line-chart data is invalid or outside the supported range."/>;}
}
export function BarChart({title,categories,mode='absolute'}:{title:string;categories:readonly BarCategory[];mode?:'absolute'|'percent'}){
  try{
    if(categories.length>40||categories.some(c=>c.values.length>20))throw new RangeError('Chart exceeds display capacity');
    const data=stackBars(categories,mode);
    if(!data.domain)return <EmptyState title={title} description="No measured values available."/>;
    const [min,max]=bounds(data.domain[0],data.domain[1]);
    const y=(v:number)=>T+(max-v)/(max-min)*(H-T-B);
    const cell=(W-L-R)/Math.max(1,data.rows.length);
    const ids=[...new Set(categories.flatMap(c=>c.values.map(v=>v.id)))];
    const every=Math.max(1,Math.ceil(data.rows.length/6));
    return <Stack><Frame title={title} table={<Table headers={['Category','Series','Value','Displayed']} rows={data.rows.flatMap(row=>row.segments.map(s=>[row.id,s.id,fmt(s.value),fmt(s.displayValue)+(s.displayValue!==null&&mode==='percent'?'%':'')]))}/>}>
      <Axes low={min} high={max} xLabels={data.rows.flatMap((row,i)=>i%every===0?[{x:L+cell*(i+.5),label:row.id.length>10?row.id.slice(0,9)+'…':row.id}]:[])}/>
      <line x1={L} x2={W-R} y1={y(0)} y2={y(0)} stroke="currentColor" opacity=".5"/>
      {data.rows.map((row,i)=><g key={row.id}>{row.segments.map(s=>s.start===null||s.end===null?null:<rect key={s.id} x={L+cell*(i+.15)} width={cell*.7} y={Math.min(y(s.start),y(s.end))} height={Math.abs(y(s.end)-y(s.start))} fill={color(ids.indexOf(s.id))}/>)}</g>)}
    </Frame><div className="sl-row">{ids.map((id,i)=><span key={id} className="sl-legend-item"><span style={{background:color(i)}}/>{id}</span>)}</div></Stack>;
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
      <div className="sl-stack">{items.map((item,i)=><button type="button" className="sl-search-result" key={item.id} aria-pressed={selected===item.id} onClick={()=>setSelected(previous=>previous===item.id?null:item.id)}><span className="sl-legend-item"><span style={{background:color(i)}}/>{item.label}</span><span>{fmt(item.value)} · {fmt(result.segments[i].fraction*100)}%</span></button>)}</div>
    </figure>;
  }catch{return <ErrorState title={title} description="Proportions require valid nonnegative values."/>;}
}
