import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { Button, ColorPicker, Segmented, Slider, Switch } from '../../src/ui/controls';
import { ErrorState, Grid, Progress, Row, Stack } from './layout';

export type Vector3=readonly [number,number,number];
export type WireObject={vertices:readonly Vector3[];edges:readonly (readonly [number,number])[]};
const CUBE:WireObject={vertices:[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],edges:[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]};
export function WireframeViewer({object=CUBE,title='3D wireframe',labels=false}:{object?:WireObject;title?:string;labels?:boolean}){
 const [yaw,setYaw]=useState(35),[pitch,setPitch]=useState(25),[zoom,setZoom]=useState(100),[panX,setPanX]=useState(0),[panY,setPanY]=useState(0);
 if(!object.vertices.length||object.vertices.length>500||object.edges.length>2000||object.vertices.some(v=>v.length!==3||!v.every(n=>Number.isFinite(n)&&Math.abs(n)<=1000))||object.edges.some(e=>e.length!==2||e.some(i=>!Number.isInteger(i)||i<0||i>=object.vertices.length)))return <ErrorState description="Invalid wireframe geometry."/>;
 const scale=Math.max(1,...object.vertices.flatMap(v=>v.map(Math.abs)));
 const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
 const points=object.vertices.map(([x,y,z])=>{const X=x*Math.cos(a)+z*Math.sin(a),Z=-x*Math.sin(a)+z*Math.cos(a),Y=y*Math.cos(b)-Z*Math.sin(b),factor=55*zoom/100/scale;return [170+panX+X*factor,120+panY-Y*factor] as const;});
 return <Stack><figure className="sl-chart sl-stack"><figcaption>{title}</figcaption><svg viewBox="0 0 340 240" className="sl-edu-svg" role="img" aria-label={title+', rotation '+yaw+' degrees, tilt '+pitch+' degrees'}>{object.edges.map(([a,b],i)=><line key={i} x1={points[a]![0]} y1={points[a]![1]} x2={points[b]![0]} y2={points[b]![1]} stroke="var(--sl-chart-1)" strokeWidth="1.7"/>)}{points.map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r={3} fill="var(--sl-chart-1)"/>{labels&&<text x={x+5} y={y-5} className="sl-chart-label">{i+1}</text>}</g>)}</svg></figure><Grid minWidth={135}><Slider label="Rotation" min={-180} max={180} value={yaw} unit="°" onChange={setYaw}/><Slider label="Tilt" min={-90} max={90} value={pitch} unit="°" onChange={setPitch}/><Slider label="Zoom" min={50} max={150} value={zoom} unit="%" onChange={setZoom}/><Slider label="Pan horizontally" min={-70} max={70} value={panX} onChange={setPanX}/><Slider label="Pan vertically" min={-60} max={60} value={panY} onChange={setPanY}/></Grid><Button variant="outline" onClick={()=>{setYaw(35);setPitch(25);setZoom(100);setPanX(0);setPanY(0);}}>Reset view</Button><p className="sl-help">Orthographic SVG projection of 3D geometry. No WebGL required. This is the wireframe fallback, not the full shaded 3D viewer.</p></Stack>;
}

export type Point={x:number;y:number};
export type Mark={kind:'stroke'|'line';points:readonly Point[];color:string;width:number;opacity:number};
export type Sketch=readonly Mark[];
const validColor=(s:string)=>/^#[0-9a-f]{6}$/i.test(s);
function validSketch(marks:Sketch){return marks.length<=200&&marks.every(m=>(m.kind==='stroke'||m.kind==='line')&&m.points.length>=1&&m.points.length<=2000&&m.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=600&&p.y>=0&&p.y<=360)&&validColor(m.color)&&Number.isFinite(m.width)&&m.width>=1&&m.width<=24&&Number.isFinite(m.opacity)&&m.opacity>0&&m.opacity<=1);}
function strokePath(mark:Mark){const points=mark.kind==='line'?[mark.points[0]!,mark.points[mark.points.length-1]!]:mark.points;return points.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' ')+(points.length===1?' l.01 0':'');}
export function SketchBoard({marks,onChange,label='Drawing',readOnly=false}:{marks:Sketch;onChange?:(marks:Sketch)=>void;label?:string;readOnly?:boolean}){
 const [tool,setTool]=useState('pen'),[color,setColor]=useState('#2563eb'),[width,setWidth]=useState(3),[grid,setGrid]=useState(false);
 const [undo,setUndo]=useState<readonly Sketch[]>([]),[redo,setRedo]=useState<readonly Sketch[]>([]),[pending,setPending]=useState<Mark|null>(null);
 const active=useRef<{id:number;mark:Mark}|null>(null);
 const svg=useRef<SVGSVGElement>(null);
 const writable=!readOnly&&!!onChange;
 if(!validSketch(marks))return <ErrorState description="Drawing data is invalid or exceeds preview limits."/>;
 const commit=(next:Sketch)=>{if(!writable||!validSketch(next))return;setUndo(h=>[...h.slice(-19),marks]);setRedo([]);onChange?.(next);};
 const position=(e:ReactPointerEvent<SVGSVGElement>)=>{const matrix=svg.current?.getScreenCTM();if(!matrix)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());return {x:Math.max(0,Math.min(600,p.x)),y:Math.max(0,Math.min(360,p.y))};};
 const begin=(e:ReactPointerEvent<SVGSVGElement>)=>{
  if(!writable||active.current||e.button!==0||marks.length>=200)return;
  const p=position(e);if(!p)return;
  const mark:Mark={kind:tool==='line'?'line':'stroke',points:[p],color,width:tool==='highlight'?Math.min(24,width*3):width,opacity:tool==='highlight'?.3:1};
  active.current={id:e.pointerId,mark};setPending(mark);e.currentTarget.setPointerCapture(e.pointerId);
 };
 const move=(e:ReactPointerEvent<SVGSVGElement>)=>{const a=active.current;if(!a||a.id!==e.pointerId)return;const p=position(e);if(!p)return;const old=a.mark.points;if(old.length>=2000)return;a.mark={...a.mark,points:a.mark.kind==='line'?[old[0]!,p]:[...old,p]};setPending(a.mark);};
 const end=(e:ReactPointerEvent<SVGSVGElement>,cancel:boolean)=>{const a=active.current;if(!a||a.id!==e.pointerId)return;active.current=null;setPending(null);if(!cancel){const p=position(e);const mark=p?{...a.mark,points:a.mark.kind==='line'?[a.mark.points[0]!,p]:a.mark.points.length<2000?[...a.mark.points,p]:a.mark.points}:a.mark;commit([...marks,mark]);}};
 return <Stack><strong>{label}</strong>{writable&&<><Segmented label="Drawing tool" options={[{id:'pen',label:'Pen'},{id:'highlight',label:'Highlighter'},{id:'line',label:'Line'}]} value={tool} onChange={setTool}/><Grid minWidth={145}><ColorPicker label="Ink" value={color} onChange={setColor}/><Slider label="Width" min={1} max={8} value={width} onChange={setWidth} unit="px"/></Grid><Switch label="Graph grid" checked={grid} onChange={setGrid}/></>}<svg ref={svg} viewBox="0 0 600 360" className="sl-sketch" role="img" aria-label={label+'; '+marks.length+' marks'} style={{touchAction:writable?'none':'auto'}} onPointerDown={begin} onPointerMove={move} onPointerUp={e=>end(e,false)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)}>{grid&&<g stroke="var(--sl-border)" strokeWidth=".8">{Array.from({length:31},(_,i)=><line key={'x'+i} x1={20*i} x2={20*i} y1={0} y2={360}/>)}{Array.from({length:19},(_,i)=><line key={'y'+i} x1={0} x2={600} y1={20*i} y2={20*i}/>)}</g>}{[...marks,...(pending?[pending]:[])].map((m,i)=><path key={i} d={strokePath(m)} stroke={m.color} strokeWidth={m.width} strokeOpacity={m.opacity} fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}</svg>{writable&&<Row><Button variant="outline" disabled={!undo.length} onClick={()=>{const previous=undo[undo.length-1];if(!previous)return;setUndo(u=>u.slice(0,-1));setRedo(r=>[...r.slice(-19),marks]);onChange?.(previous);}}>Undo</Button><Button variant="outline" disabled={!redo.length} onClick={()=>{const next=redo[redo.length-1];if(!next)return;setRedo(r=>r.slice(0,-1));setUndo(u=>[...u.slice(-19),marks]);onChange?.(next);}}>Redo</Button><Button variant="outline" disabled={!marks.length} onClick={()=>commit(marks.slice(0,-1))}>Remove last mark</Button><Button variant="danger" disabled={!marks.length} onClick={()=>commit([])}>Clear (undoable)</Button></Row>}<p className="sl-help">Preview drawing format only. Use existing legacy-board adapters before saving real flashcards. History is local to this mounted editor.</p></Stack>;
}

export type AnimationStep={id:string;description:string;content:ReactNode};
export function StepPlayer({steps,label='Step-by-step explanation'}:{steps:readonly AnimationStep[];label?:string}){
 const [index,setIndex]=useState(0),[running,setRunning]=useState(false),[speed,setSpeed]=useState(1);
 const current=Math.min(index,Math.max(0,steps.length-1));
 useEffect(()=>{
  if(!running||steps.length<2||current>=steps.length-1)return;
  const timeout=window.setTimeout(()=>setIndex(i=>Math.min(i+1,steps.length-1)),1200/speed);
  return ()=>window.clearTimeout(timeout);
 },[running,current,speed,steps.length]);
 useEffect(()=>{if(current>=steps.length-1)setRunning(false);},[current,steps.length]);
 if(!steps.length||steps.length>500||new Set(steps.map(s=>s.id)).size!==steps.length)return <ErrorState description="Invalid or empty animation sequence."/>;
 const step=steps[current];
 return <Stack><strong>{label}</strong><div className="sl-animation-stage">{step!.content}</div><p>{step!.description}</p><Progress label={'Step '+(current+1)+' of '+steps.length} value={current+1} max={steps.length} showValue={false}/><Row><Button variant="outline" onClick={()=>{setRunning(false);setIndex(0);}}>Restart</Button><Button variant="outline" disabled={current===0} onClick={()=>{setRunning(false);setIndex(current-1);}}>Previous</Button><Button disabled={steps.length<2} onClick={()=>{if(current>=steps.length-1)setIndex(0);setRunning(r=>!r);}}>{running?'Pause':'Play'}</Button><Button variant="outline" disabled={current>=steps.length-1} onClick={()=>{setRunning(false);setIndex(current+1);}}>Next</Button></Row><Slider label="Playback speed" min={.5} max={2} step={.5} value={speed} onChange={setSpeed} unit="×"/></Stack>;
}
export function sortingSteps(input:readonly number[]):{values:number[];compare:readonly number[];description:string}[]{
 if(!input.length||input.length>12||input.some(n=>!Number.isFinite(n)||n<0||n>100))throw RangeError('Use 1–12 values from 0 to 100');
 const a=[...input],steps:{values:number[];compare:readonly number[];description:string}[]=[{values:[...a],compare:[],description:'Start with the unsorted list.'}];
 for(let end=a.length-1;end>0;end--){let changed=false;for(let i=0;i<end;i++){steps.push({values:[...a],compare:[i,i+1],description:'Compare '+a[i]+' and '+a[i+1]+'.'});if(a[i]!>a[i+1]!){[a[i],a[i+1]]=[a[i+1]!,a[i]!];changed=true;steps.push({values:[...a],compare:[i,i+1],description:'Swap the out-of-order pair.'});}}if(!changed)break;}
 steps.push({values:[...a],compare:[],description:'The list is sorted in ascending order.'});return steps;
}
export function SortingDemo({values=[64,25,82,12,43]}:{values?:readonly number[]}){
 try{
 const steps=sortingSteps(values);
 return <StepPlayer label="Bubble sort" steps={steps.map((s,i)=>({id:String(i),description:s.description,content:<svg viewBox="0 0 340 180" className="sl-edu-svg" role="img" aria-label={s.values.join(', ')}>{s.values.map((n,j)=>{const cell=300/s.values.length;return <g key={j}><rect x={20+j*cell+3} y={150-n*1.25} width={cell-6} height={n*1.25} rx="3" fill={s.compare.includes(j)?'var(--sl-chart-3)':'var(--sl-chart-1)'}/><text x={20+(j+.5)*cell} y={167} textAnchor="middle" className="sl-chart-label">{n}</text></g>;})}</svg>}))}/>;
 }catch{return <ErrorState description="Invalid sorting data."/>;}
}
