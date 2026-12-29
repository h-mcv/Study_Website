import {type readLegacyInsights} from './legacy-insights';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {assessmentSubjectColor} from '../assessments/legacy-assessment-display';
import {variant} from '../../site';

type Point={x:number;y:number;label?:string};
type Series={label:string;color:string;points:Point[]};
type Insights=ReturnType<typeof readLegacyInsights>;

function ResultsChart({label,series,height,maximum=100,scatter=false}:{label:string;series:Series[];height:number;maximum?:number;scatter?:boolean}){
 // A narrower drawing on phones keeps the labels readable: a 640-wide one shrinks its 10px text to about 4px.
 const width=globalThis.matchMedia?.('(max-width:620px)').matches?320:640;
 const left=scatter?38:34, right=width-12, top=10, bottom=height-(scatter?30:22);
 const points=series.flatMap(row=>row.points);
 const xMax=Math.max(scatter?30:1,...points.map(point=>point.x))*(scatter?1.1:1);
 const x=(value:number)=>left+value/xMax*(right-left);
 const y=(value:number)=>bottom-value/maximum*(bottom-top);
 return <svg viewBox={'0 0 '+width+' '+height} role="img" aria-label={label} style={{width:'100%',height:'auto',display:'block',font:'10px sans-serif'}}>
  {[0,1,2,3,4].map(tick=>{
   const value=maximum*tick/4;
   return <g key={tick}><line x1={left} x2={right} y1={y(value)} y2={y(value)} stroke="var(--line)"/>
    <text x={left-4} y={y(value)+3} textAnchor="end" fill="var(--muted)">{Math.round(value)}{scatter?'%':''}</text></g>;
  })}
  {series.map(row=><g key={row.label} fill={row.color}>
   {!scatter&&row.points.length>1&&<polyline pathLength={1} points={row.points.map(point=>x(point.x)+','+y(point.y)).join(' ')} fill="none" stroke={row.color} strokeWidth={2}/>}
   {row.points.map((point,index)=><circle cx={x(point.x)} cy={y(point.y)} r={scatter?4:3} opacity={scatter?.7:1} key={index}>{point.label&&<title>{point.label}</title>}</circle>)}
  </g>)}
  {scatter&&<text x={width/2} y={height-4} textAnchor="middle" fill="var(--muted)">Minutes studied (3 weeks before)</text>}
 </svg>;
}

export function LegacyResultsInsights({result,snapshot}:{result:Insights|null;snapshot:LegacyStudySnapshot}){
 if(!result)return <p role="status">Saved results could not be read safely.</p>;
 const recent=result.observations.slice(-2500);
 const dates=[...new Set(recent.map(point=>point.date))];
 const dateIndexes=new Map(dates.map((date,index)=>[date,index]));
 const groups=new Map<string,Series>();
 for(const point of recent){
  let group=groups.get(point.subjectId);
  if(!group){
   group={label:point.subject,color:assessmentSubjectColor(snapshot,point.subjectId),points:[]};
   groups.set(point.subjectId,group);
  }
  group.points.push({x:dateIndexes.get(point.date)??0,y:point.percent,label:point.label+' · '+point.date+' · '+point.percent+'%'});
 }
 const subjects=[...groups.values()];
 const cao=result.cao.slice(-500);
 const pairs=recent.filter(point=>point.source==='exam'&&point.loggedMinutes!==null).map(point=>({x:point.loggedMinutes!,y:point.percent,label:point.subject+' · '+point.percent+'%'}));
 return <section className="parity-landing parity-insights sl-stack" aria-label="Saved study insights">
  <div className="page-header"><p className="muted">Trends from your own logged data — the more you use the app, the more useful this becomes.</p></div>
  {/* CAO points are Leaving Cert only. */}
  {variant==='lc'&&<section className="card section"><h2>CAO trajectory over time</h2>{cao.length>=2?<>
   <ResultsChart label="CAO trajectory over time" height={200} maximum={625} series={[{label:'CAO',color:'#2D9B6C',points:cao.map((row,index)=>({x:index,y:row.points,label:row.label+' · '+row.points+' points'}))}]}/>
   <p className="small">{cao.map(row=>row.label).join(' → ')}</p>
  </>:<p className="empty">Log complete results from at least 2 mocks/exams to see this.</p>}</section>}
  <section className="card section"><h2>Subject results over time</h2>{subjects.length?<>
   <ResultsChart label="Subject results over time" height={240} series={subjects}/>
   <div className="pie-legend" style={{marginTop:8}}>{subjects.map((row,index)=><span key={index}><i style={{background:row.color}}/>{row.label}</span>)}</div>
  </>:<p className="empty">Log some exam or past-paper results to see this.</p>}</section>
  <section className="card section"><h2>Study time vs results</h2><p className="small">Each dot is one result, plotted against minutes logged for that subject in the 3 weeks before it. A genuinely small sample here — read the pattern loosely, not as proof of anything.</p>
   {pairs.length>=3?<ResultsChart label="Study time vs results" height={220} scatter series={[{label:'Logged results',color:'#2D9B6C',points:pairs}]}/>
    :<p className="empty">Need a few more logged results with study history behind them.</p>}
  </section>
 </section>;
}
