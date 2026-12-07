import { useState, useId } from 'react';
import type { ReactNode } from 'react';
import { Button, Slider, SelectField, TextInput } from '../../src/ui/controls';
import { Card, EmptyState, ErrorState, Grid, Row, Stack, Progress } from './layout';

type Node={id:string;label:string;description?:string;kind?:'start'|'end'|'decision'|'process'};
type Edge={id:string;from:string;to:string;label?:string};
function graphValid(nodes:readonly Node[],edges:readonly Edge[]){
 const ids=new Set(nodes.map(n=>n.id));
 return nodes.length>0&&nodes.length<=50&&edges.length<=150&&ids.size===nodes.length&&new Set(edges.map(e=>e.id)).size===edges.length&&edges.every(e=>ids.has(e.from)&&ids.has(e.to)&&e.from!==e.to);
}
export function Flowchart({title,nodes,edges,orientation='vertical'}:{title:string;nodes:readonly Node[];edges:readonly Edge[];orientation?:'horizontal'|'vertical'}){
 const [active,setActive]=useState<string|null>(null);const marker=useId().replace(/[^a-zA-Z0-9_-]/g,'');
 if(!graphValid(nodes,edges))return <ErrorState title={title} description="Invalid graph or duplicate IDs."/>;
 const layers:Node[][]=[];const pending=new Set(nodes.map(n=>n.id));const ranks=new Map<string,number>();
 while(pending.size){
  const next=nodes.filter(n=>pending.has(n.id)&&edges.filter(e=>e.to===n.id).every(e=>ranks.has(e.from)));
  if(!next.length)return <ErrorState title={title} description="This flowchart layout requires an acyclic graph."/>;
  const i=layers.length;layers.push(next);for(const n of next){ranks.set(n.id,i);pending.delete(n.id);}
 }
 const horizontal=orientation==='horizontal',width=Math.max(360,(horizontal?layers.length:Math.max(...layers.map(l=>l.length)))*160),height=Math.max(160,(horizontal?Math.max(...layers.map(l=>l.length)):layers.length)*112);
 const positions=new Map<string,{x:number;y:number}>();
 layers.forEach((layer,i)=>layer.forEach((n,j)=>positions.set(n.id,horizontal?{x:(i+.5)*width/layers.length,y:(j+.5)*height/layer.length}:{x:(j+.5)*width/layer.length,y:(i+.5)*height/layers.length})));
 return <Stack><strong>{title}</strong><div className="sl-diagram-scroll"><svg viewBox={`0 0 ${width} ${height}`} style={{width:'100%',minWidth:Math.min(width,700)}} aria-hidden="true"><defs><marker id={marker} markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="currentColor"/></marker></defs>
 {edges.map(e=>{const a=positions.get(e.from)!,b=positions.get(e.to)!;const ax=a.x+(horizontal?65:0),ay=a.y+(horizontal?0:26),bx=b.x-(horizontal?65:0),by=b.y-(horizontal?0:26);return <g key={e.id} opacity={!active||active===e.from||active===e.to?1:.25}><path d={`M${ax} ${ay}L${bx} ${by}`} fill="none" stroke="currentColor" markerEnd={`url(#${marker})`}/>{e.label&&<text x={(ax+bx)/2} y={(ay+by)/2-5} textAnchor="middle" className="sl-chart-label">{e.label.slice(0,20)}</text>}</g>;})}
 {nodes.map(n=>{const p=positions.get(n.id)!;return <g key={n.id}>{n.kind==='decision'?<polygon points={`${p.x},${p.y-26} ${p.x+65},${p.y} ${p.x},${p.y+26} ${p.x-65},${p.y}`} fill="var(--sl-raised)" stroke={active===n.id?'var(--sl-accent)':'var(--sl-border-strong)'}/>:<rect x={p.x-65} y={p.y-26} width={130} height={52} rx={n.kind==='start'||n.kind==='end'?24:8} fill="var(--sl-raised)" stroke={active===n.id?'var(--sl-accent)':'var(--sl-border-strong)'}/>}<text x={p.x} y={p.y+4} className="sl-chart-label" textAnchor="middle">{n.label.slice(0,19)}</text></g>;})}</svg></div>
 <Row>{nodes.map(n=><Button key={n.id} variant={active===n.id?'secondary':'ghost'} aria-pressed={active===n.id} onClick={()=>setActive(a=>a===n.id?null:n.id)}>{n.label}</Button>)}</Row>{active&&<p>{nodes.find(n=>n.id===active)?.description}</p>}<details><summary>Connections</summary>{edges.map(e=><p key={e.id}>{nodes.find(n=>n.id===e.from)?.label} → {nodes.find(n=>n.id===e.to)?.label}{e.label?' · '+e.label:''}</p>)}</details></Stack>;
}
export type Concept={id:string;label:string;description?:string;children?:readonly Concept[]};
export function MindMap({title,root}:{title:string;root:Concept}){
 const [collapsed,setCollapsed]=useState<readonly string[]>([]);const [selected,setSelected]=useState<string|null>(null);
 try{
  const ids=new Set<string>();let count=0;
  function verify(n:Concept,depth:number){if(depth>8||++count>150||ids.has(n.id))throw Error();ids.add(n.id);n.children?.forEach(c=>verify(c,depth+1));}
  verify(root,0);
  function render(n:Concept):ReactNode{const closed=collapsed.includes(n.id);return <li key={n.id}><div className="sl-mind-node"><Button variant={selected===n.id?'secondary':'outline'} aria-pressed={selected===n.id} onClick={()=>setSelected(n.id)}>{n.label}</Button>{n.children?.length?<Button variant="ghost" aria-label={(closed?'Expand ':'Collapse ')+n.label} aria-expanded={!closed} onClick={()=>setCollapsed(s=>closed?s.filter(x=>x!==n.id):[...s,n.id])}>{closed?'+':'−'}</Button>:null}</div>{selected===n.id&&n.description&&<p className="sl-help">{n.description}</p>}{!closed&&n.children?.length?<ul>{n.children.map(render)}</ul>:null}</li>;}
  return <Stack><strong>{title}</strong><div className="sl-mind"><ul>{render(root)}</ul></div></Stack>;
 }catch{return <ErrorState title={title} description="Invalid concept tree or duplicate IDs."/>;}
}
export type TimelineEvent={id:string;label:string;when:string;description?:string;order:number};
export function Timeline({title,events,horizontal=false}:{title:string;events:readonly TimelineEvent[];horizontal?:boolean}){
 const [active,setActive]=useState<string|null>(null);
 if(events.length>200||new Set(events.map(e=>e.id)).size!==events.length||events.some(e=>!Number.isFinite(e.order)))return <ErrorState title={title} description="Invalid timeline entries."/>;
 if(!events.length)return <EmptyState title={title}/>;
 const sorted=events.slice().sort((a,b)=>a.order-b.order);
 return <Stack><strong>{title}</strong><ol className={'sl-timeline'+(horizontal?' sl-horizontal':'')}>{sorted.map(e=><li key={e.id}><span className="sl-help">{e.when}</span><Button variant="outline" aria-expanded={active===e.id} onClick={()=>setActive(s=>s===e.id?null:e.id)}>{e.label}</Button>{active===e.id&&e.description&&<p>{e.description}</p>}</li>)}</ol></Stack>;
}
export type NetworkNode=Node&{x:number;y:number};
export function NetworkEditor({title,nodes,edges,onMove,onConnect,onRemove,onAdd}:{title:string;nodes:readonly NetworkNode[];edges:readonly Edge[];onMove?:(id:string,x:number,y:number)=>void;onConnect?:(from:string,to:string)=>void;onRemove?:(id:string)=>void;onAdd?:(label:string)=>void}){
 const [selected,setSelected]=useState(''),[target,setTarget]=useState(''),[label,setLabel]=useState('');const [zoom,setZoom]=useState(100);
 if(!nodes.length)return <Stack><EmptyState title={title}/>{onAdd&&<Button onClick={()=>onAdd('New node')}>Add node</Button>}</Stack>;
 if(!graphValid(nodes,edges)||nodes.some(n=>![n.x,n.y].every(v=>Number.isFinite(v)&&v>=0&&v<=100)))return <ErrorState title={title} description="Invalid network coordinates or connections."/>;
 const current=nodes.find(n=>n.id===selected),other=nodes.find(n=>n.id===target);
 const move=(dx:number,dy:number)=>{if(current&&onMove)onMove(current.id,Math.max(0,Math.min(100,current.x+dx)),Math.max(0,Math.min(100,current.y+dy)));};
 const x=(n:NetworkNode)=>25+n.x*3.1,y=(n:NetworkNode)=>25+n.y*1.7;
 return <Stack><strong>{title}</strong><Slider label="Zoom" min={75} max={175} step={25} value={zoom} onChange={setZoom} unit="%"/><div className="sl-diagram-scroll"><svg viewBox="0 0 360 220" style={{width:zoom+'%',minWidth:280}} aria-hidden="true">{edges.map(e=>{const a=nodes.find(n=>n.id===e.from)!,b=nodes.find(n=>n.id===e.to)!;return <g key={e.id}><line x1={x(a)} y1={y(a)} x2={x(b)} y2={y(b)} stroke="currentColor" opacity={selected&&selected!==a.id&&selected!==b.id?0.2:.7}/>{e.label&&<text x={(x(a)+x(b))/2} y={(y(a)+y(b))/2-4} className="sl-chart-label">{e.label.slice(0,16)}</text>}</g>;})}{nodes.map(n=><g key={n.id}><circle cx={x(n)} cy={y(n)} r={14} fill={selected===n.id?'var(--sl-accent)':'var(--sl-surface)'} stroke="var(--sl-border-strong)"/><text x={x(n)} y={y(n)+24} textAnchor="middle" className="sl-chart-label">{n.label.slice(0,14)}</text></g>)}</svg></div><SelectField label="Selected node" options={nodes.map(n=>({id:n.id,label:n.label}))} placeholder="Choose node" value={current?.id??''} onChange={setSelected}/>{current&&onMove&&<Row>{[['Left',-5,0],['Right',5,0],['Up',0,-5],['Down',0,5]].map(([name,dx,dy])=><Button key={String(name)} variant="outline" onClick={()=>move(Number(dx),Number(dy))}>{name}</Button>)}</Row>}{current&&onConnect&&<Stack><SelectField label="Connect to" options={nodes.filter(n=>n.id!==current.id).map(n=>({id:n.id,label:n.label}))} placeholder="Choose target" value={other&&other.id!==current.id?other.id:''} onChange={setTarget}/><Button disabled={!other||other.id===current.id||edges.some(e=>e.from===current.id&&e.to===other.id)} onClick={()=>other&&onConnect(current.id,other.id)}>Connect</Button></Stack>}{current&&onRemove&&<Button variant="danger" onClick={()=>onRemove(current.id)}>Remove selected node</Button>}{onAdd&&<Row><div className="sl-grow"><TextInput label="New node label" value={label} maxLength={100} onChange={e=>setLabel(e.target.value)}/></div><Button disabled={!label.trim()} onClick={()=>{onAdd(label.trim());setLabel('');}}>Add node</Button></Row>}<details><summary>Connections</summary>{edges.map(e=><p key={e.id}>{nodes.find(n=>n.id===e.from)?.label} → {nodes.find(n=>n.id===e.to)?.label}</p>)}</details></Stack>;
}

function dayNumber(date:string):number{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Use ISO calendar dates');
 const t=Date.parse(date+'T00:00:00Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==date)throw Error('Invalid date');return t/86400000;
}
function dateString(day:number){return new Date(day*86400000).toISOString().slice(0,10);}
export type RoadmapTask={id:string;label:string;start:string;end:string;progress:number;dependsOn?:readonly string[];milestone?:boolean};
export function Gantt({title,tasks,today,onSelect}:{title:string;tasks:readonly RoadmapTask[];today?:string;onSelect?:(id:string)=>void}){
 try{
  if(!tasks.length)return <EmptyState title={title}/>;
  if(tasks.length>100||new Set(tasks.map(t=>t.id)).size!==tasks.length)throw Error();
  const ids=new Set(tasks.map(t=>t.id));
  const data=tasks.map(t=>({...t,a:dayNumber(t.start),b:dayNumber(t.end)}));
  if(data.some(t=>t.a>t.b||!Number.isFinite(t.progress)||t.progress<0||t.progress>100||t.dependsOn?.some(d=>!ids.has(d)||d===t.id)))throw Error();
  const min=Math.min(...data.map(t=>t.a)),max=Math.max(...data.map(t=>t.b))+1,span=max-min;
  if(span>3660)throw Error();
  const now=today?dayNumber(today):null;
  return <Stack><strong>{title}</strong><p className="sl-help">{dateString(min)} — {dateString(max-1)} · {span} calendar days</p><div className="sl-gantt">{data.map(t=><div key={t.id} className="sl-gantt-row"><div>{onSelect?<Button variant="ghost" onClick={()=>onSelect(t.id)}>{t.label}</Button>:<strong>{t.label}</strong>}<p className="sl-help">{t.start} – {t.end} · {t.progress}%</p>{t.dependsOn?.length?<p className="sl-help">After: {t.dependsOn.map(id=>tasks.find(x=>x.id===id)?.label).join(', ')}</p>:null}</div><div className="sl-gantt-track"><div className="sl-gantt-bar" style={{left:(t.a-min)/span*100+'%',width:(t.b-t.a+1)/span*100+'%'}}><span style={{width:t.progress+'%'}}/></div>{now!==null&&now>=min&&now<max&&<span className="sl-gantt-today" style={{left:(now-min)/span*100+'%'}}/>}</div></div>)}</div></Stack>;
 }catch{return <ErrorState title={title} description="Invalid dates, task IDs, dependencies or completion values."/>;}
}
export type CalendarEntry={id:string;label:string;date:string;start?:string;end?:string};
export function Calendar({title,month,events,onMonthChange,onSelect,selectedDate}:{title:string;month:string;events:readonly CalendarEntry[];onMonthChange:(month:string)=>void;onSelect:(date:string)=>void;selectedDate?:string}){
 try{
  if(!/^\d{4}-\d{2}$/.test(month)||events.length>3000)throw Error();
  const first=dayNumber(month+'-01'),date=new Date(first*86400000);
  const year=date.getUTCFullYear(),m=date.getUTCMonth();if(year<1900||year>2100)throw Error();
  const next=Math.floor(Date.UTC(year,m+1,1)/86400000),previous=new Date(Date.UTC(year,m-1,1)).toISOString().slice(0,7);
  const nextMonth=dateString(next).slice(0,7),offset=(date.getUTCDay()+6)%7,days=next-first,cells=Math.ceil((offset+days)/7)*7;
  const grouped=new Map<string,CalendarEntry[]>();
  for(const e of events){dayNumber(e.date);const list=grouped.get(e.date)??[];list.push(e);grouped.set(e.date,list);}
  return <Stack><Row><strong className="sl-grow">{title} · {new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric',timeZone:'UTC'}).format(date)}</strong><Button variant="outline" aria-label="Previous month" disabled={month==='1900-01'} onClick={()=>onMonthChange(previous)}>‹</Button><Button variant="outline" aria-label="Next month" disabled={month==='2100-12'} onClick={()=>onMonthChange(nextMonth)}>›</Button></Row><div className="sl-calendar">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><span key={d} className="sl-help">{d}</span>)}{Array.from({length:cells},(_,i)=>{const n=i-offset+1;if(n<1||n>days)return <span key={i}/>;const iso=dateString(first+n-1),list=grouped.get(iso)??[];return <button key={i} type="button" className="sl-calendar-day" aria-label={iso+' · '+list.length+' events'} aria-pressed={selectedDate===iso} onClick={()=>onSelect(iso)}><span>{n}</span>{list.length>0&&<small>{list.length}</small>}</button>;})}</div>{selectedDate&&<Card title={selectedDate}>{(grouped.get(selectedDate)??[]).length?(grouped.get(selectedDate)??[]).map(e=><p key={e.id}>{e.start??''}{e.end?'–'+e.end:''} {e.label}</p>):<p>No events scheduled.</p>}</Card>}</Stack>;
 }catch{return <ErrorState title={title} description="Invalid month or event dates."/>;}
}
export type BoardTask={id:string;title:string;column:string;priority?:string;due?:string;labels?:readonly string[]};
export function Kanban({title,columns,tasks,onMove}:{title:string;columns:readonly {id:string;label:string}[];tasks:readonly BoardTask[];onMove?:(taskId:string,columnId:string)=>void}){
 const [query,setQuery]=useState('');const boardId=useId();
 const ids=new Set(columns.map(c=>c.id));
 if(!columns.length||columns.length>12||tasks.length>1000||ids.size!==columns.length||new Set(tasks.map(t=>t.id)).size!==tasks.length||tasks.some(t=>!ids.has(t.column)))return <ErrorState title={title} description="Invalid board structure."/>;
 const matching=tasks.filter(t=>[t.title,t.priority,...(t.labels??[])].some(v=>v?.toLowerCase().includes(query.toLowerCase())));
 return <Stack><strong>{title}</strong><TextInput label="Filter tasks" value={query} onChange={e=>setQuery(e.target.value)}/><div className="sl-board">{columns.map(c=><section key={c.id} className="sl-board-column" onDragOver={e=>{if(onMove)e.preventDefault();}} onDrop={e=>{if(!onMove)return;e.preventDefault();try{const data:unknown=JSON.parse(e.dataTransfer.getData('application/x-studylc-task'));if(data&&typeof data==='object'&&'boardId' in data&&'id' in data&&data.boardId===boardId&&typeof data.id==='string'&&tasks.some(t=>t.id===data.id))onMove(data.id,c.id);}catch{/* Ignore unrelated drag data. */}}}><strong>{c.label} · {matching.filter(t=>t.column===c.id).length}</strong>{matching.filter(t=>t.column===c.id).map(t=><div key={t.id} draggable={Boolean(onMove)} onDragStart={e=>{if(onMove)e.dataTransfer.setData('application/x-studylc-task',JSON.stringify({boardId,id:t.id}));}}><Card title={t.title} description={[t.priority,t.due,...(t.labels??[])].filter(Boolean).join(' · ')}>{onMove&&<SelectField label={'Move '+t.title} options={columns} value={t.column} onChange={v=>onMove(t.id,v)}/>}</Card></div>)}</section>)}</div></Stack>;
}
export type Criterion={id:string;label:string;weight:number};
export type DecisionOption={id:string;label:string;scores:Readonly<Record<string,number>>};
export function DecisionMatrix({title,criteria,options,onWeightChange}:{title:string;criteria:readonly Criterion[];options:readonly DecisionOption[];onWeightChange?:(id:string,value:number)=>void}){
 const total=criteria.reduce((sum,c)=>sum+c.weight,0);
 if(!criteria.length||criteria.length>20||!options.length||options.length>30||!Number.isFinite(total)||new Set(criteria.map(c=>c.id)).size!==criteria.length||new Set(options.map(o=>o.id)).size!==options.length||criteria.some(c=>!Number.isFinite(c.weight)||c.weight<0||c.weight>100)||options.some(o=>criteria.some(c=>!Object.prototype.hasOwnProperty.call(o.scores,c.id)||!Number.isFinite(o.scores[c.id])||o.scores[c.id]<0||o.scores[c.id]>100)))return <ErrorState title={title} description="Use complete 0–100 scores and valid weights."/>;
 const ranked=total===0?[]:options.map(o=>({...o,result:criteria.reduce((sum,c)=>sum+o.scores[c.id]*c.weight,0)/total})).sort((a,b)=>b.result-a.result);
 return <Stack><strong>{title}</strong><p className="sl-help">Weighted illustrative scores; ranking depends on chosen assumptions.</p>{onWeightChange&&<Grid minWidth={150}>{criteria.map(c=><Slider key={c.id} label={c.label+' weight'} min={0} max={100} value={c.weight} onChange={v=>onWeightChange(c.id,v)}/>)}</Grid>}{total===0&&<p role="status">Set at least one positive weight to calculate a ranking.</p>}<div className="sl-table-scroll"><table className="sl-data-table"><thead><tr><th>Option</th>{criteria.map(c=><th key={c.id}>{c.label}</th>)}<th>Weighted</th></tr></thead><tbody>{ranked.map(o=><tr key={o.id}><th scope="row">{o.label}</th>{criteria.map(c=><td key={c.id}>{o.scores[c.id]}</td>)}<td>{o.result.toFixed(1)}</td></tr>)}</tbody></table></div>{ranked.map(o=><Progress key={o.id} label={o.label} value={Math.min(100,Math.max(0,o.result))}/>)}</Stack>;
}
