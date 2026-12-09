import { useState } from 'react';
import { pairedCorrelation } from '../subject-models/statistics';
import { Button } from '../../src/ui/controls';
import { EmptyState, ErrorState } from './layout';
const palette=['var(--sl-chart-1)','var(--sl-chart-2)','var(--sl-chart-3)','var(--sl-chart-4)'];
const col=(i:number)=>palette[i%palette.length];
const fmt=(n:number|null)=>n===null?'Unavailable':new Intl.NumberFormat(undefined,{maximumSignificantDigits:5}).format(n);
function valid(n:number){return Number.isFinite(n);}
function unique(ids:readonly string[]){return ids.every(x=>typeof x==='string'&&x.length>0)&&new Set(ids).size===ids.length;}
function extent(values:number[]):[number,number]{
 let min=Math.min(...values),max=Math.max(...values);
 if(min===max){const d=Math.max(1,Math.abs(min)*.05);min-=d;max+=d;}
 if(!valid(min)||!valid(max)||!valid(max-min))throw Error('Invalid axis');
 return [min,max];
}
export type ScatterPoint={id:string;x:number|null;y:number|null;size?:number;group?:string;label?:string};
export function ScatterChart({title,points,showCorrelation=false}:{title:string;points:readonly ScatterPoint[];showCorrelation?:boolean}){
 const [selected,setSelected]=useState<string|null>(null);
 try{
  if(points.length>1000||!unique(points.map(p=>p.id))||points.some(p=>p.size!==undefined&&(!valid(p.size)||p.size<0)))throw Error();
  const result=pairedCorrelation(points);
  const measured=points.filter((p):p is ScatterPoint&{x:number;y:number}=>p.x!==null&&p.y!==null);
  if(!measured.length)return <EmptyState title={title} description="No measured pairs."/>;
  const [a,b]=extent(measured.map(p=>p.x)),[c,d]=extent(measured.map(p=>p.y));
  const groups=[...new Set(measured.map(p=>p.group??'Series'))];
  const maxSize=Math.max(1,...measured.map(p=>p.size??1));
  const x=(v:number)=>42+(v-a)/(b-a)*300,y=(v:number)=>185-(v-c)/(d-c)*165;
  return <figure className="sl-chart sl-stack"><figcaption>{title}</figcaption><svg viewBox="0 0 360 218" className="sl-chart-svg" aria-hidden="true">
   <path d="M42 20V185H342" fill="none" stroke="currentColor" opacity=".5"/>
   {Array.from({length:5},(_,i)=><g key={i}><line x1={42} x2={342} y1={y(c+(d-c)*i/4)} y2={y(c+(d-c)*i/4)} className="sl-chart-grid"/><text x={37} y={y(c+(d-c)*i/4)+3} textAnchor="end" className="sl-chart-label">{fmt(c+(d-c)*i/4)}</text><text x={x(a+(b-a)*i/4)} y={204} textAnchor="middle" className="sl-chart-label">{fmt(a+(b-a)*i/4)}</text></g>)}
   {measured.map(p=><circle key={p.id} cx={x(p.x)} cy={y(p.y)} r={p.size===undefined?4:Math.sqrt(p.size/maxSize)*14} fill={col(groups.indexOf(p.group??'Series'))} opacity={selected&&selected!==p.id?0.3:.85}/>)}
  </svg>{showCorrelation&&<p className="sl-help">Pearson r: {fmt(result.correlation)} · correlation does not imply causation.</p>}<p className="sl-help">{result.missing} missing pairs</p>
  <details><summary>Inspect points</summary><div className="sl-stack">{points.map(p=><Button key={p.id} variant={selected===p.id?'secondary':'ghost'} aria-pressed={selected===p.id} onClick={()=>setSelected(s=>s===p.id?null:p.id)}>{p.label??p.id} · {p.group??'Series'} · ({fmt(p.x)}, {fmt(p.y)}){p.size!==undefined?' · size '+fmt(p.size):''}</Button>)}</div></details></figure>;
 }catch{return <ErrorState title={title} description="Invalid or unsupported scatter data."/>;}
}
