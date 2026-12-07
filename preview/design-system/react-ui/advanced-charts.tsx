import { useState } from 'react';
import { pairedCorrelation, histogram, boxPlot } from '../subject-models/statistics';
import { normalDensity, normalRange } from '../subject-models/probability';
import { exportCsv } from '../subject-models/chart-data';
import { Button, Checkbox, TextInput } from '../../src/ui/controls';
import { EmptyState, ErrorState, Row, Stack } from './layout';
import { LineChart } from './charts';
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
export function Heatmap({title,rows,columns,values,min=0,max=100,onSelect}:{title:string;rows:readonly string[];columns:readonly string[];values:readonly (readonly (number|null)[])[];min?:number;max?:number;onSelect?:(row:number,column:number)=>void}){
 if(!rows.length||!columns.length)return <EmptyState title={title}/>;
 if(rows.length*columns.length>1000||!valid(min)||!valid(max)||min>=max||values.length!==rows.length||values.some(r=>r.length!==columns.length||r.some(v=>v!==null&&(!valid(v)||v<min||v>max))))return <ErrorState title={title} description="Invalid heatmap matrix or scale."/>;
 return <Stack><strong>{title}</strong><div className="sl-table-scroll" tabIndex={0} role="region" aria-label={title}><table className="sl-data-table sl-heatmap"><thead><tr><th scope="col">Category</th>{columns.map((c,i)=><th key={i} scope="col">{c}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}><th scope="row">{r}</th>{columns.map((c,j)=>{
  const v=values[i][j],strength=v===null?0:(v-min)/(max-min);
  const style={background:v===null?'repeating-linear-gradient(45deg, transparent 0 4px,var(--sl-border) 4px 5px)':`color-mix(in srgb,var(--sl-chart-1) ${Math.round(strength*65)}%,var(--sl-bg))`};
  const label=r+' · '+c+': '+fmt(v);
  return <td key={j} style={style}>{onSelect?<button className="sl-cell-button" type="button" aria-label={label} onClick={()=>onSelect(i,j)}>{v===null?'—':fmt(v)}</button>:<span aria-label={label}>{v===null?'—':fmt(v)}</span>}</td>;
 })}</tr>)}</tbody></table></div><p className="sl-help">Scale: {min}–{max} · — means missing, not zero.</p></Stack>;
}
export function RadarChart({title,axes,series,max=100}:{title:string;axes:readonly string[];series:readonly {id:string;label:string;values:readonly number[]}[];max?:number}){
 if(axes.length<3||axes.length>12||!series.length||series.length>8||!valid(max)||max<=0||!unique(series.map(s=>s.id))||series.some(s=>s.values.length!==axes.length||s.values.some(v=>!valid(v)||v<0||v>max)))return <ErrorState title={title} description="Use three to twelve dimensions and valid values on a common scale."/>;
 const point=(i:number,f:number)=>[160+95*f*Math.sin(i*2*Math.PI/axes.length),142-95*f*Math.cos(i*2*Math.PI/axes.length)];
 const polygon=(f:readonly number[])=>f.map((v,i)=>point(i,v).join(',')).join(' ');
 return <figure className="sl-chart sl-stack"><figcaption>{title}</figcaption><svg viewBox="0 0 320 284" className="sl-chart-svg" aria-hidden="true">{[.25,.5,.75,1].map(f=><polygon key={f} points={polygon(axes.map(()=>f))} fill="none" stroke="currentColor" opacity=".2"/>)}{axes.map((a,i)=>{const [x,y]=point(i,1),[tx,ty]=point(i,1.22);return <g key={i}><line x1={160} y1={142} x2={x} y2={y} stroke="currentColor" opacity=".2"/><text x={tx} y={ty+3} textAnchor="middle" className="sl-chart-label">{a.length>13?a.slice(0,12)+'…':a}</text></g>;})}{series.map((s,i)=><polygon key={s.id} points={polygon(s.values.map(v=>v/max))} stroke={col(i)} strokeWidth={2} fill={col(i)} fillOpacity=".13"/>)}</svg><div className="sl-table-scroll"><table className="sl-data-table"><thead><tr><th>Dimension</th>{series.map((s,i)=><th key={s.id}><span className="sl-legend-item"><span style={{background:col(i)}}/>{s.label}</span></th>)}</tr></thead><tbody>{axes.map((a,i)=><tr key={i}><th scope="row">{a}</th>{series.map(s=><td key={s.id}>{fmt(s.values[i])}</td>)}</tr>)}</tbody></table></div><p className="sl-help">Shared scale: 0–{max}</p></figure>;
}
export type TreeItem={id:string;label:string;value:number;children?:readonly TreeItem[]};
export function Treemap({title,items}:{title:string;items:readonly TreeItem[]}){
 const [path,setPath]=useState<readonly string[]>([]);
 try{
  const ids=new Set<string>();let count=0;
  function verify(list:readonly TreeItem[],depth:number){if(depth>6||list.length>100)throw Error();for(const n of list){if(++count>500||ids.has(n.id)||!valid(n.value)||n.value<0)throw Error();ids.add(n.id);if(n.children?.length){verify(n.children,depth+1);const sum=n.children.reduce((s,x)=>s+x.value,0);if(Math.abs(sum-n.value)>Math.max(1,Math.abs(sum))*1e-8)throw Error();}}}
  verify(items,0);
  let current=items;const ancestors:TreeItem[]=[];
  for(const id of path){const n=current.find(x=>x.id===id);if(!n?.children?.length)break;ancestors.push(n);current=n.children;}
  const total=current.reduce((s,x)=>s+x.value,0);
  if(!valid(total))throw Error();
  if(total<=0)return <EmptyState title={title} description="No positive area values."/>;
  const sorted=current.filter(x=>x.value>0).slice().sort((a,b)=>b.value-a.value);
  const rects:{item:TreeItem;x:number;y:number;w:number;h:number}[]=[];
  function divide(list:TreeItem[],x:number,y:number,w:number,h:number){
    if(list.length===1){rects.push({item:list[0],x,y,w,h});return;}
    const sum=list.reduce((s,n)=>s+n.value,0);let prefix=0,k=0;
    while(k<list.length-1&&prefix<sum/2){prefix+=list[k].value;k++;}
    const f=prefix/sum;
    if(w>=h){divide(list.slice(0,k),x,y,w*f,h);divide(list.slice(k),x+w*f,y,w*(1-f),h);}
    else{divide(list.slice(0,k),x,y,w,h*f);divide(list.slice(k),x,y+h*f,w,h*(1-f));}
  }
  divide(sorted,0,0,360,220);
  return <Stack><strong>{title}</strong>{ancestors.length>0&&<Button variant="outline" onClick={()=>setPath(ancestors.slice(0,-1).map(n=>n.id))}>Back · {ancestors.map(n=>n.label).join(' / ')}</Button>}<svg viewBox="0 0 360 220" className="sl-chart-svg" aria-hidden="true">{rects.map((r,i)=><g key={r.item.id}><rect x={r.x} y={r.y} width={r.w} height={r.h} fill={col(i)} fillOpacity=".65" stroke="var(--sl-bg)"/>{r.w>75&&r.h>30&&<text x={r.x+r.w/2} y={r.y+r.h/2} textAnchor="middle" fill="var(--sl-text)" fontSize={10}>{r.item.label.slice(0,12)}</text>}</g>)}</svg>{current.map(n=><Row key={n.id}><span>{n.label} · {fmt(n.value)} ({fmt(n.value/total*100)}%)</span>{n.children?.length?<Button variant="outline" onClick={()=>setPath([...ancestors.map(a=>a.id),n.id])}>Explore</Button>:null}</Row>)}</Stack>;
 }catch{return <ErrorState title={title} description="Invalid tree, duplicate IDs, or child totals do not reconcile."/>;}
}
export type FlowNode={id:string;label:string;stage:number};
export type FlowLink={id:string;from:string;to:string;value:number};
export function Sankey({title,nodes,links}:{title:string;nodes:readonly FlowNode[];links:readonly FlowLink[]}){
 const [active,setActive]=useState<string|null>(null);
 try{
  if(nodes.length>40||links.length>100||!unique(nodes.map(n=>n.id))||!unique(links.map(l=>l.id))||nodes.some(n=>!Number.isInteger(n.stage)||n.stage<0||n.stage>5))throw Error();
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const incoming=new Map(nodes.map(n=>[n.id,0])),outgoing=new Map(nodes.map(n=>[n.id,0]));
  for(const l of links){const a=byId.get(l.from),b=byId.get(l.to);if(!a||!b||b.stage!==a.stage+1||!valid(l.value)||l.value<=0)throw Error();incoming.set(l.to,incoming.get(l.to)!+l.value);outgoing.set(l.from,outgoing.get(l.from)!+l.value);}
  const weight=(id:string)=>Math.max(incoming.get(id)!,outgoing.get(id)!);
  const stages=[...new Set(nodes.map(n=>n.stage))].sort((a,b)=>a-b);
  const capacity=Math.max(0,...stages.map(s=>nodes.filter(n=>n.stage===s).reduce((sum,n)=>sum+weight(n.id),0)));
  if(!capacity)return <EmptyState title={title} description="No positive flows."/>;
  if(!valid(capacity))throw Error();
  const maxNodes=Math.max(...stages.map(s=>nodes.filter(n=>n.stage===s).length));
  const h=Math.max(230,maxNodes*24+100),scale=(h-24-maxNodes*10)/capacity;
  const geometry=new Map<string,{x:number;y:number;height:number;inOffset:number;outOffset:number}>();
  for(const stage of stages){let y=12;for(const n of nodes.filter(n=>n.stage===stage)){const height=weight(n.id)*scale;geometry.set(n.id,{x:20+stage/Math.max(1,Math.max(...stages))*320,y,height,inOffset:0,outOffset:0});y+=height+10;}}
  const paths=links.map(l=>{const a=geometry.get(l.from)!,b=geometry.get(l.to)!,w=l.value*scale;const ay=a.y+a.outOffset+w/2,by=b.y+b.inOffset+w/2;a.outOffset+=w;b.inOffset+=w;const mid=(a.x+b.x)/2;return {l,w,d:`M${a.x+12},${ay} C${mid},${ay} ${mid},${by} ${b.x},${by}`};});
  const imbalanced=nodes.filter(n=>incoming.get(n.id)!>0&&outgoing.get(n.id)!>0&&Math.abs(incoming.get(n.id)!-outgoing.get(n.id)!)>1e-8);
  return <Stack><strong>{title}</strong><svg viewBox={`0 0 380 ${h}`} className="sl-chart-svg" aria-hidden="true">{paths.map(p=><path key={p.l.id} d={p.d} stroke={col(byId.get(p.l.from)!.stage)} strokeWidth={p.w} fill="none" opacity={active&&active!==p.l.from&&active!==p.l.to?0.12:.45}/>)}{nodes.map(n=>{const g=geometry.get(n.id)!;return <rect key={n.id} x={g.x} y={g.y} width={12} height={g.height} fill={col(n.stage)}/>;})}</svg><Row>{nodes.map(n=><Button key={n.id} variant={active===n.id?'secondary':'ghost'} aria-pressed={active===n.id} onClick={()=>setActive(a=>a===n.id?null:n.id)}>{n.label}</Button>)}</Row>{links.filter(l=>!active||l.from===active||l.to===active).map(l=><p key={l.id}>{byId.get(l.from)?.label} → {byId.get(l.to)?.label}: {fmt(l.value)}</p>)}{imbalanced.length>0&&<p className="sl-help">Unbalanced intermediate flows: {imbalanced.map(n=>n.label).join(', ')}.</p>}</Stack>;
 }catch{return <ErrorState title={title} description="Use finite positive flows between adjacent stages and unique node/link IDs."/>;}
}
type Cell=string|number|boolean|null;
export type DataRow={id:string;cells:Readonly<Record<string,Cell>>};
export function DataTable({title,columns,rows,pageSize=10,onEdit}:{title:string;columns:readonly {id:string;label:string;editable?:boolean}[];rows:readonly DataRow[];pageSize?:number;onEdit?:(rowId:string,columnId:string,value:string)=>void}){
 const [query,setQuery]=useState(''),[sort,setSort]=useState<{id:string;asc:boolean}|null>(null),[page,setPage]=useState(0),[selected,setSelected]=useState<readonly string[]>([]),[message,setMessage]=useState('');
 const size=Number.isInteger(pageSize)?Math.max(1,Math.min(50,pageSize)):10;
 if(rows.length>10000||columns.length>50||!columns.length||!unique(columns.map(c=>c.id))||!unique(rows.map(r=>r.id)))return <ErrorState title={title} description="Invalid table shape or size."/>;
 const cell=(r:DataRow,id:string)=>Object.prototype.hasOwnProperty.call(r.cells,id)?r.cells[id]:null;
 const filtered=rows.filter(r=>columns.some(c=>String(cell(r,c.id)??'').toLowerCase().includes(query.trim().toLowerCase())));
 if(sort)filtered.sort((a,b)=>{const av=cell(a,sort.id),bv=cell(b,sort.id);if(av===null||bv===null)return av===bv?0:av===null?1:-1;const order=typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv));return sort.asc?order:-order;});
 const pages=Math.max(1,Math.ceil(filtered.length/size)),current=Math.min(page,pages-1);
 async function copy(){try{const csv=exportCsv(columns.map(c=>c.label),filtered.map(r=>columns.map(c=>cell(r,c.id))));await navigator.clipboard.writeText(csv);setMessage('Filtered CSV copied.');}catch{setMessage('CSV unavailable or clipboard access denied.');}}
 return <Stack><strong>{title}</strong><TextInput label="Search table" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}} onClear={()=>{setQuery('');setPage(0);}}/><Row><Button variant="outline" onClick={()=>void copy()}>Copy filtered CSV</Button><span className="sl-help">{selected.filter(id=>rows.some(r=>r.id===id)).length} selected</span></Row><div className="sl-table-scroll" tabIndex={0} role="region" aria-label={title}><table className="sl-data-table sl-sticky"><thead><tr><th scope="col">Select</th>{columns.map(c=><th key={c.id} scope="col" aria-sort={sort?.id===c.id?(sort.asc?'ascending':'descending'):'none'}><Button variant="ghost" onClick={()=>{setSort(s=>({id:c.id,asc:s?.id===c.id?!s.asc:true}));setPage(0);}}>{c.label}</Button></th>)}</tr></thead><tbody>{filtered.slice(current*size,(current+1)*size).map(r=><tr key={r.id}><td><Checkbox label={'Row '+r.id} checked={selected.includes(r.id)} onChange={v=>setSelected(s=>v?[...s,r.id]:s.filter(id=>id!==r.id))}/></td>{columns.map(c=><td key={c.id}>{c.editable&&onEdit?<input className="sl-input" aria-label={c.label+' row '+r.id} value={String(cell(r,c.id)??'')} onChange={e=>onEdit(r.id,c.id,e.target.value)}/>:String(cell(r,c.id)??'—')}</td>)}</tr>)}</tbody></table></div>{!filtered.length&&<EmptyState title="No matching rows"/>}<Row><Button variant="outline" disabled={current===0} onClick={()=>setPage(current-1)}>Previous</Button><span className="sl-help">Page {current+1} of {pages} · {filtered.length} rows</span><Button variant="outline" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>Next</Button></Row><p role="status">{message}</p></Stack>;
}
export function DistributionChart({title,values,bins=8,mode='histogram'}:{title:string;values:readonly (number|null)[];bins?:number;mode?:'histogram'|'box'}){
 try{
  const data=histogram(values,bins),box=boxPlot(values);
  if(!box.summary.count)return <EmptyState title={title} description="No observations."/>;
  if(mode==='histogram'){
   const peak=Math.max(1,...data.bins.map(b=>b.count)),w=300/data.bins.length;
   return <Stack><strong>{title}</strong><svg viewBox="0 0 360 210" className="sl-chart-svg" aria-hidden="true"><path d="M40 10V180H340" fill="none" stroke="currentColor"/>{data.bins.map((b,i)=><rect key={i} x={40+w*i} y={180-155*b.count/peak} width={w} height={155*b.count/peak} fill={col(0)} stroke="var(--sl-bg)"/>)}<text x={36} y={20} className="sl-chart-label" textAnchor="end">{peak}</text><text x={40} y={196} className="sl-chart-label">{fmt(data.bins[0].lower)}</text><text x={340} y={196} textAnchor="end" className="sl-chart-label">{fmt(data.bins[data.bins.length-1].upper)}</text></svg><details><summary>Frequency table</summary>{data.bins.map((b,i)=><p key={i}>{fmt(b.lower)}–{fmt(b.upper)}{i===data.bins.length-1?' (inclusive upper bound)':''}: {b.count}</p>)}</details><p className="sl-help">{data.missing} missing observations.</p></Stack>;
  }
  const s=box.summary,[min,max]=extent([s.minimum!,s.maximum!]);const x=(v:number)=>25+(v-min)/(max-min)*310;
  return <Stack><strong>{title}</strong><svg viewBox="0 0 360 100" className="sl-chart-svg" aria-hidden="true"><line x1={x(box.lowerWhisker!)} x2={x(box.upperWhisker!)} y1={45} y2={45} stroke="currentColor"/>{[box.lowerWhisker!,box.upperWhisker!].map((v,i)=><line key={i} x1={x(v)} x2={x(v)} y1={30} y2={60} stroke="currentColor"/>)}<rect x={x(s.q1!)} y={25} width={x(s.q3!)-x(s.q1!)} height={40} fill={col(0)} fillOpacity=".25" stroke={col(0)}/><line x1={x(s.median!)} x2={x(s.median!)} y1={25} y2={65} stroke={col(0)} strokeWidth={2}/>{box.outliers.map((v,i)=><circle key={i} cx={x(v)} cy={45} r={3} fill="currentColor"/>)}<text x={25} y={85} className="sl-chart-label">{fmt(min)}</text><text x={335} y={85} textAnchor="end" className="sl-chart-label">{fmt(max)}</text></svg><p>Q1: {fmt(s.q1)} · Median: {fmt(s.median)} · Q3: {fmt(s.q3)}</p><p className="sl-help">Whiskers: {fmt(box.lowerWhisker)}–{fmt(box.upperWhisker)} · Outliers: {box.outliers.map(fmt).join(', ')||'none'} · Missing: {s.missing}</p></Stack>;
 }catch{return <ErrorState title={title} description="Invalid distribution data."/>;}
}
export function NormalCurve({mean,sd,lower,upper}:{mean:number;sd:number;lower:number;upper:number}){
 try{
  const probability=normalRange(mean,sd,lower,upper);
  const points=Array.from({length:101},(_,i)=>{const x=mean+sd*(-4+8*i/100);return {x,y:normalDensity(mean,sd,x)};});
  return <Stack><LineChart title="Normal density" area series={[{id:'normal',label:'Density',points}]}/><p>Interval probability: {fmt(probability*100)}%</p><p className="sl-help">Calculated for the full selected interval; graph displays ±4 standard deviations. Shading represents the density, not the selected interval.</p></Stack>;
 }catch{return <ErrorState description="Invalid normal distribution parameters."/>;}
}
