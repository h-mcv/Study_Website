import { useEffect, useState } from 'react';
import { Button, Slider, Segmented, Switch, SelectField } from '../../src/ui/controls';
import { ErrorState, Grid, Metric, Row, Stack } from './layout';
import { solveCircuit } from '../subject-models/physics';
import { linearMarket } from '../subject-models/economics';
import { binomialDistribution } from '../subject-models/probability';
import { BarChart, LineChart } from './charts';

const fmt=(n:number)=>new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(Math.abs(n)<.005?0:n);
const radians=(n:number)=>n*Math.PI/180;
const between=(n:number,a:number,b:number)=>Number.isFinite(n)&&n>=a&&n<=b;
export type Quadratic={a:number;b:number;c:number};
export function QuadraticExplorer({value,onChange}:{value:Quadratic;onChange:(value:Quadratic)=>void}){
 const {a,b,c}=value;
 const [domain,setDomain]=useState(5);
 if(![a,b,c].every(n=>between(n,-10,10)))return <ErrorState description="Coefficients must be within −10 to 10." />;
 const points=Array.from({length:121},(_,i)=>{const x=-domain+2*domain*i/120;return {x,y:a*x*x+b*x+c};});
 const d=b*b-4*a*c;
 const roots=a===0?(b===0?(c===0?'All real numbers':'None'):fmt(-c/b)):d<0?'No real roots':d===0?fmt(-b/(2*a)):[(-b-Math.sqrt(d))/(2*a),(-b+Math.sqrt(d))/(2*a)].sort((x,y)=>x-y).map(fmt).join(', ');
 return <Stack><div className="sl-equation">y = {fmt(a)}x² {b<0?'−':'+'} {fmt(Math.abs(b))}x {c<0?'−':'+'} {fmt(Math.abs(c))}</div><LineChart title="Quadratic function" series={[{id:'q',label:'y',points}]}/><Grid minWidth={135}>{(['a','b','c'] as const).map(key=><Slider key={key} label={'Coefficient '+key} min={-10} max={10} step={.5} value={value[key]} onChange={v=>onChange({...value,[key]:v})}/>)}</Grid><Slider label="Horizontal range ±" min={2} max={15} value={domain} onChange={setDomain}/><Grid minWidth={135}><Metric label="Real roots" value={roots}/><Metric label="Turning point" value={a===0?'None':`(${fmt(-b/(2*a))}, ${fmt(c-b*b/(4*a))})`}/></Grid></Stack>;
}
export type TriangleDimensions={base:number;height:number};
export function TriangleExplorer({value,onChange}:{value:TriangleDimensions;onChange:(value:TriangleDimensions)=>void}){
 const {base,height}=value;
 if(!between(base,1,20)||!between(height,1,20))return <ErrorState description="Use positive dimensions between 1 and 20." />;
 const hyp=Math.hypot(base,height),theta=Math.atan2(height,base)*180/Math.PI,s=Math.min(245/base,150/height),bx=45+base*s,ty=185-height*s;
 return <Stack><figure className="sl-chart sl-stack"><figcaption>Right-angled triangle</figcaption><svg viewBox="0 0 340 225" className="sl-edu-svg" role="img" aria-label={`Right triangle, base ${base}, height ${height}, hypotenuse ${fmt(hyp)}, angle ${fmt(theta)} degrees`}><polygon points={`45,185 ${bx},185 ${bx},${ty}`} fill="var(--sl-chart-1)" fillOpacity=".08" stroke="var(--sl-chart-1)" strokeWidth="2"/><path d={`M${bx-10},185 v-10 h10`} stroke="currentColor" fill="none"/><path d={`M65 185 A20 20 0 0 0 ${45+20*Math.cos(radians(theta))} ${185-20*Math.sin(radians(theta))}`} stroke="var(--sl-chart-3)" fill="none"/><text x={(45+bx)/2} y="207" textAnchor="middle" className="sl-chart-label">{fmt(base)}</text><text x={bx+10} y={(185+ty)/2} className="sl-chart-label">{fmt(height)}</text><text x={(45+bx)/2-12} y={(185+ty)/2-10} className="sl-chart-label">{fmt(hyp)}</text><text x={theta>=25&&bx>=130?70:52} y={theta>=25&&bx>=130?181:175} className="sl-chart-label">{fmt(theta)}°</text></svg></figure><Grid minWidth={130}><Slider label="Base" min={1} max={20} value={base} onChange={v=>onChange({...value,base:v})}/><Slider label="Height" min={1} max={20} value={height} onChange={v=>onChange({...value,height:v})}/></Grid><Grid minWidth={110}><Metric label="Area" value={fmt(base*height/2)}/><Metric label="Perimeter" value={fmt(base+height+hyp)}/><Metric label="Angle" value={fmt(theta)+'°'}/></Grid><p className="sl-help">sin θ = {fmt(height/hyp)} · cos θ = {fmt(base/hyp)} · tan θ = {fmt(height/base)}</p></Stack>;
}
export type ProjectileParameters={speed:number;angle:number;gravity:number};
export function projectile(value:ProjectileParameters){
 const {speed,angle,gravity}=value;
 if(!between(speed,5,50)||!between(angle,0,90)||!between(gravity,1,25))throw RangeError('Unsupported projectile parameters');
 const vx=speed*Math.cos(radians(angle)),vy=speed*Math.sin(radians(angle)),flight=2*vy/gravity;
 return {vx,vy,flight,range:vx*flight,peak:vy*vy/(2*gravity)};
}
export function ProjectileExplorer({value,onChange}:{value:ProjectileParameters;onChange:(value:ProjectileParameters)=>void}){
 const [fraction,setFraction]=useState(0),[running,setRunning]=useState(false);
 const {speed,angle,gravity}=value;
 const valid=between(speed,5,50)&&between(angle,0,90)&&between(gravity,1,25);
 const model=valid?projectile(value):null;
 useEffect(()=>{
  if(!running||!model||model.flight===0)return;
  let frame=0,last:number|undefined;
  const duration=Math.max(1000,model.flight*1000);
  const tick=(now:number)=>{const delta=last===undefined?0:Math.min(100,now-last);last=now;setFraction(previous=>Math.min(1,previous+delta/duration));frame=requestAnimationFrame(tick);};
  frame=requestAnimationFrame(tick);return ()=>cancelAnimationFrame(frame);
 },[running,speed,angle,gravity,model?.flight]);
 useEffect(()=>{if(fraction>=1)setRunning(false);},[fraction]);
 if(!model)return <ErrorState description="Invalid projectile parameters."/>;
 const {vx,vy,flight,range,peak}=model;
 const xMax=Math.max(range,peak*.5,1),yMax=Math.max(peak,range*.15,1);
 const scale=Math.min(285/xMax,150/yMax);
 const at=(f:number)=>{const t=flight*f;return {x:Math.max(0,vx*t),y:Math.max(0,vy*t-.5*gravity*t*t)};};
 const coords=Array.from({length:81},(_,i)=>at(i/80)).map(p=>`${35+p.x*scale},${180-p.y*scale}`).join(' ');
 const pos=at(fraction);
 const update=(patch:Partial<ProjectileParameters>)=>{setRunning(false);setFraction(0);onChange({...value,...patch});};
 return <Stack><figure className="sl-chart sl-stack"><figcaption>Projectile motion</figcaption><svg viewBox="0 0 340 210" className="sl-edu-svg" role="img" aria-label={`Projectile trajectory, range ${fmt(range)} metres, peak ${fmt(peak)} metres`}><path d="M35 15V180H325" fill="none" stroke="currentColor" opacity=".3"/>{[.25,.5,.75,1].map(f=><line key={f} x1={35} y1={180-peak*scale*f} x2={325} y2={180-peak*scale*f} className="sl-chart-grid"/>)}<polyline points={coords} fill="none" stroke="var(--sl-chart-1)" strokeWidth="2" strokeDasharray="4 3"/><circle cx={35+pos.x*scale} cy={180-pos.y*scale} r="5" fill="var(--sl-chart-1)"/><text x="35" y="199" className="sl-chart-label">0 m</text><text x={35+range*scale} y="199" textAnchor="end" className="sl-chart-label">{fmt(range)} m</text></svg></figure><Row><Button disabled={flight===0} onClick={()=>{if(fraction>=1)setFraction(0);setRunning(r=>!r);}}>{running?'Pause':'Play'}</Button><Button variant="outline" onClick={()=>{setRunning(false);setFraction(0);}}>Reset</Button><span className="sl-num">{fmt(fraction*flight)} s</span></Row><Slider label="Time along trajectory" min={0} max={100} value={Math.round(fraction*100)} unit="%" onChange={f=>{setRunning(false);setFraction(f/100);}}/><Grid minWidth={140}><Slider label="Launch speed" min={5} max={50} value={speed} unit="m/s" onChange={v=>update({speed:v})}/><Slider label="Launch angle" min={0} max={90} value={angle} unit="°" onChange={v=>update({angle:v})}/><Slider label="Gravity" min={1} max={25} step={.01} value={gravity} unit="m/s²" onChange={v=>update({gravity:v})}/></Grid><Grid minWidth={100}><Metric label="Range" value={fmt(range)+' m'}/><Metric label="Peak height" value={fmt(peak)+' m'}/><Metric label="Flight time" value={fmt(flight)+' s'}/></Grid><p className="sl-help">Ideal projectile, level ground, constant gravity and no air resistance. Both axes use the same physical scale.</p></Stack>;
}
export type CircuitParameters={voltage:number;r1:number;r2:number;topology:'series'|'parallel';closed:boolean};
export function CircuitExplorer({value,onChange}:{value:CircuitParameters;onChange:(value:CircuitParameters)=>void}){
 const {voltage,r1,r2,topology,closed}=value;
 if(!between(voltage,0,24)||!between(r1,1,100)||!between(r2,1,100)||(topology!=='series'&&topology!=='parallel')||typeof closed!=='boolean')return <ErrorState description="Invalid resistor or voltage values."/>;
 const m=solveCircuit(voltage,[r1,r2],topology,closed);
 const wire=closed&&voltage>0?'var(--sl-chart-1)':'var(--sl-secondary)';
 const resistor=(x:number,y:number,n:number)=><g><rect x={x} y={y-10} width={60} height={20} rx={2} fill="var(--sl-bg)" stroke="currentColor" strokeWidth="1.5"/><text x={x+30} y={y+4} className="sl-chart-label" textAnchor="middle">{n} Ω</text></g>;
 return <Stack><svg viewBox="0 0 340 200" className="sl-edu-svg" role="img" aria-label={`${topology} circuit, switch ${closed?'closed':'open'}, total current ${fmt(m.totalCurrent)} amperes`}><g fill="none" stroke={wire} strokeWidth="2" strokeLinejoin="round"><path d="M35 95V25H82 M300 175H35V115 M23 95H47 M29 115H41"/><path d={closed?'M82 25H118':'M82 25L115 10'}/>{topology==='series'?<path d="M118 25H145 M205 25H300V65 M300 125V175"/>:<path d="M118 25H145V125 M145 75H185 M245 75H300V175 M145 125H185 M245 125H300"/>}</g><circle cx="82" cy="25" r="3" fill={wire}/><circle cx="118" cy="25" r="3" fill={wire}/>{topology==='series'?<>{resistor(145,25,r1)}<g transform="translate(300 65) rotate(90)">{resistor(0,0,r2)}</g></>:<>{resistor(185,75,r1)}{resistor(185,125,r2)}</>}<text x="53" y="109" className="sl-chart-label">{voltage} V</text></svg><Segmented label="Circuit type" options={[{id:'series',label:'Series'},{id:'parallel',label:'Parallel'}]} value={topology} onChange={v=>onChange({...value,topology:v==='parallel'?'parallel':'series'})}/><Switch label="Switch closed" checked={closed} onChange={v=>onChange({...value,closed:v})}/><Grid minWidth={130}><Slider label="Voltage" min={0} max={24} value={voltage} unit="V" onChange={v=>onChange({...value,voltage:v})}/><Slider label="Resistance 1" min={1} max={100} value={r1} unit="Ω" onChange={v=>onChange({...value,r1:v})}/><Slider label="Resistance 2" min={1} max={100} value={r2} unit="Ω" onChange={v=>onChange({...value,r2:v})}/></Grid><Grid minWidth={115}><Metric label="Load resistance" value={fmt(m.loadResistance)+' Ω'}/><Metric label="Equivalent resistance (source)" value={m.equivalentResistance===null?'Open circuit':fmt(m.equivalentResistance)+' Ω'}/><Metric label="Total current" value={fmt(m.totalCurrent)+' A'}/><Metric label="Power" value={fmt(m.totalPower)+' W'}/></Grid><table className="sl-data-table"><caption>Ideal meter readings and resistor power</caption><thead><tr><th scope="col">Component</th><th scope="col">Current (A)</th><th scope="col">Voltage (V)</th><th scope="col">Power (W)</th></tr></thead><tbody>{m.components.map((r,i)=><tr key={i}><th scope="row">R{i+1}</th><td>{fmt(r.current)}</td><td>{fmt(r.potentialDifference)}</td><td>{fmt(r.power)}</td></tr>)}</tbody></table><p className="sl-help">Switch voltage: {fmt(m.switchVoltage)} V</p><p className="sl-help">Ideal DC circuit with one master switch; not a professional circuit simulator.</p></Stack>;
}
type Gate='AND'|'OR'|'NOT'|'XOR'|'NAND'|'NOR';
const gates:Gate[]=['AND','OR','NOT','XOR','NAND','NOR'];
export function gateOutput(gate:Gate,a:boolean,b:boolean){
 switch(gate){case 'AND':return a&&b;case 'OR':return a||b;case 'NOT':return !a;case 'XOR':return a!==b;case 'NAND':return !(a&&b);case 'NOR':return !(a||b);}
}
export function LogicExplorer(){
 const [gate,setGate]=useState<Gate>('AND'),[a,setA]=useState(false),[b,setB]=useState(false);const out=gateOutput(gate,a,b);
 const wire=(active:boolean)=>active?'var(--sl-chart-2)':'var(--sl-border-strong)';
 return <Stack><SelectField label="Logic gate" options={gates.map(id=>({id,label:id}))} value={gate} onChange={id=>{if(gates.includes(id as Gate))setGate(id as Gate);}}/><svg viewBox="0 0 340 150" className="sl-edu-svg" role="img" aria-label={`${gate}, input A ${Number(a)}, ${gate==='NOT'?'': 'input B '+Number(b)+', '} output ${Number(out)}`}><path d={gate==='NOT'?'M45 75H125':'M45 50H125'} stroke={wire(a)} strokeWidth="3" fill="none"/>{gate!=='NOT'&&<path d="M45 100H125" stroke={wire(b)} strokeWidth="3"/>}<rect x="125" y="35" width="90" height="80" rx="8" fill="var(--sl-surface)" stroke="var(--sl-border-strong)"/><text x="170" y="80" textAnchor="middle" fill="currentColor" fontSize="16">{gate}</text><path d="M215 75H295" stroke={wire(out)} strokeWidth="3"/><text x="30" y={gate==='NOT'?79:54} fill="currentColor">{Number(a)}</text>{gate!=='NOT'&&<text x="30" y="104" fill="currentColor">{Number(b)}</text>}<text x="300" y="80" fill="currentColor">{Number(out)}</text></svg><Row><Switch label="Input A" checked={a} onChange={setA}/>{gate!=='NOT'&&<Switch label="Input B" checked={b} onChange={setB}/>}</Row><Metric label="Output" value={Number(out)}/><table className="sl-data-table"><thead><tr><th>A</th>{gate!=='NOT'&&<th>B</th>}<th>Output</th></tr></thead><tbody>{(gate==='NOT'?[[false,false],[true,false]] as const:[[false,false],[false,true],[true,false],[true,true]] as const).map(([x,y],i)=><tr key={i} className={a===x&&(gate==='NOT'||b===y)?'sl-active-row':undefined}><td>{Number(x)}</td>{gate!=='NOT'&&<td>{Number(y)}</td>}<td>{Number(gateOutput(gate,x,y))}</td></tr>)}</tbody></table></Stack>;
}
export type MarketParameters={demand:number;tax:number};
const initialMarketShape={supply:20,demandSlope:2,supplySlope:2};
export function MarketExplorer({value,onChange,expanded=false}:{value:MarketParameters;onChange:(value:MarketParameters)=>void;expanded?:boolean}){
 const {demand,tax}=value;
 const [shape,setShape]=useState(initialMarketShape);
 const {supply,demandSlope,supplySlope}=expanded?shape:initialMarketShape;
 if(!between(demand,70,130)||!between(tax,-10,30))return <ErrorState description="Invalid market parameters."/>;
 try{
  const m=linearMarket(demand,demandSlope,supply,supplySlope,tax),base=linearMarket(demand,demandSlope,supply,supplySlope,0);
  const qMax=Math.max(demand/demandSlope,base.quantity*1.12,m.quantity*1.12),pMax=Math.max(demand,supply+supplySlope*qMax+Math.max(0,tax))*1.12;
  const x=(q:number)=>50+270*q/qMax,y=(p:number)=>190-164*p/pMax;
  const line=(q1:number,p1:number,q2:number,p2:number)=>`M${x(q1)} ${y(p1)}L${x(q2)} ${y(p2)}`;
  const f=(value:number)=>fmt(value);
  return <Stack>
   <figure className="sl-chart sl-stack"><figcaption>Illustrative supply and demand model</figcaption>
   <svg viewBox="0 0 350 230" className="sl-edu-svg" role="img" aria-label={`Supply and demand, equilibrium quantity ${f(m.quantity)}, buyer price ${f(m.buyerPrice)}, seller price ${f(m.sellerPrice)}`}>
    {[0,.25,.5,.75,1].map(t=><g key={t}><line x1="50" x2="320" y1={y(pMax*t)} y2={y(pMax*t)} className="sl-chart-grid"/><text x="45" y={y(pMax*t)+3} textAnchor="end" className="sl-chart-label">{f(pMax*t)}</text><text x={x(qMax*t)} y="205" textAnchor="middle" className="sl-chart-label">{f(qMax*t)}</text></g>)}
    <path d="M50 20V190H320" stroke="currentColor" fill="none" opacity=".5"/><text x="12" y="12" className="sl-chart-label">Price</text><text x="320" y="223" textAnchor="end" className="sl-chart-label">Quantity</text>
    <polygon points={`${x(0)},${y(demand)} ${x(m.quantity)},${y(m.buyerPrice)} ${x(0)},${y(m.buyerPrice)}`} fill="var(--sl-chart-1)" opacity=".15"/>
    <polygon points={`${x(0)},${y(supply)} ${x(m.quantity)},${y(m.sellerPrice)} ${x(0)},${y(m.sellerPrice)}`} fill="var(--sl-chart-2)" opacity=".15"/>
    {tax!==0&&<rect x={x(0)} y={Math.min(y(m.buyerPrice),y(m.sellerPrice))} width={x(m.quantity)-x(0)} height={Math.abs(y(m.buyerPrice)-y(m.sellerPrice))} fill="var(--sl-chart-3)" opacity=".18"/>}
    <path d={line(0,demand,demand/demandSlope,0)} stroke="var(--sl-chart-1)" strokeWidth="2"/>
    <path d={line(0,supply,qMax,supply+supplySlope*qMax)} stroke="var(--sl-chart-2)" strokeWidth="2"/>
    {tax!==0&&<path d={line(0,supply+tax,qMax,supply+tax+supplySlope*qMax)} stroke="var(--sl-chart-2)" strokeDasharray="5 3" strokeWidth="1.5"/>}
    <path d={`M${x(0)} ${y(m.buyerPrice)} H${x(m.quantity)} V190 M${x(0)} ${y(m.sellerPrice)} H${x(m.quantity)}`} fill="none" stroke="currentColor" strokeDasharray="3 3" opacity=".5"/>
    <circle cx={x(base.quantity)} cy={y(base.buyerPrice)} r="3.5" fill="var(--sl-bg)" stroke="currentColor"><title>Before policy: quantity {f(base.quantity)}, price {f(base.buyerPrice)}</title></circle>
    <circle cx={x(m.quantity)} cy={y(m.buyerPrice)} r="4" fill="var(--sl-chart-1)"/><circle cx={x(m.quantity)} cy={y(m.sellerPrice)} r="4" fill="var(--sl-chart-2)"/>
    <text x={x(demand/demandSlope)-9} y={y(0)-7} className="sl-chart-label">D</text><text x={x(qMax)-12} y={y(supply+supplySlope*qMax)-5} className="sl-chart-label">S</text>
   </svg>
   <div className="sl-row"><span className="sl-legend-item"><span style={{background:'var(--sl-chart-1)'}}/>Demand / consumer surplus</span><span className="sl-legend-item"><span style={{background:'var(--sl-chart-2)'}}/>Supply / producer surplus</span>{tax!==0&&<span className="sl-legend-item"><span style={{background:'var(--sl-chart-3)'}}/>{tax>0?'Tax revenue':'Subsidy cost'}</span>}</div>
   {tax!==0&&<p className="sl-help">Dashed supply curve includes the policy wedge. Hollow marker is the no-policy equilibrium.</p>}
   </figure>
   <Grid minWidth={140}>
    <Slider label="Demand intercept" min={70} max={130} value={demand} onChange={v=>onChange({...value,demand:v})}/>
    <Slider label="Tax per unit (negative = subsidy)" min={-10} max={30} value={tax} onChange={v=>onChange({...value,tax:v})}/>
    {expanded&&<><Slider label="Supply intercept" min={10} max={30} value={supply} onChange={v=>setShape(p=>({...p,supply:v}))}/><Slider label="Demand slope magnitude" min={.5} max={4} step={.5} value={demandSlope} onChange={v=>setShape(p=>({...p,demandSlope:v}))}/><Slider label="Supply slope" min={.5} max={4} step={.5} value={supplySlope} onChange={v=>setShape(p=>({...p,supplySlope:v}))}/></>}
   </Grid>
   <Grid minWidth={150}><Metric label="Quantity" value={f(m.quantity)}/><Metric label="Buyer price" value={f(m.buyerPrice)}/><Metric label="Seller price" value={f(m.sellerPrice)}/><Metric label="Consumer surplus" value={f(m.consumerSurplus)}/><Metric label="Producer surplus" value={f(m.producerSurplus)}/><Metric label="Deadweight loss" value={f(Math.max(0,base.totalSurplus-m.totalSurplus))}/></Grid>
   {expanded&&<>
    <table className="sl-data-table"><caption>Equilibrium comparison</caption><thead><tr><th scope="col">Measure</th><th scope="col">No policy</th><th scope="col">Current policy</th></tr></thead><tbody>
    {([['Quantity',base.quantity,m.quantity],['Buyer price',base.buyerPrice,m.buyerPrice],['Seller price',base.sellerPrice,m.sellerPrice],['Government revenue (negative = cost)',base.governmentRevenue,m.governmentRevenue],['Total surplus',base.totalSurplus,m.totalSurplus],['Demand elasticity',base.demandElasticity,m.demandElasticity],['Supply elasticity',base.supplyElasticity,m.supplyElasticity]] as const).map(([label,before,after])=><tr key={label}><th scope="row">{label}</th><td>{f(before)}</td><td>{f(after)}</td></tr>)}
    </tbody></table>
    <p className="sl-equation">Demand: P = {demand} − {demandSlope}Q · Supply: P = {supply} + {supplySlope}Q</p>
   </>}
   <p className="sl-help">Illustrative linear market with an interior equilibrium, no externalities and all other factors held constant. Elasticities are point elasticities at the displayed equilibrium. Values use arbitrary units.</p>
  </Stack>;
 }catch{return <ErrorState description="No supported market equilibrium."/>;}
}
export function seededTrials(seed:number,n:number,p:number){
 if(!Number.isInteger(seed)||seed<0||seed>4294967295||!Number.isInteger(n)||n<1||n>10000||!between(p,0,1))throw RangeError('Invalid trial settings');
 let x=seed>>>0,hits=0;
 for(let i=0;i<n;i++){x=(Math.imul(x,1664525)+1013904223)>>>0;if(x/4294967296<p)hits++;}
 return {hits,misses:n-hits};
}
export function ProbabilityExplorer(){
 const [p,setP]=useState(.5),[n,setN]=useState(100),[seed,setSeed]=useState(17),[sample,setSample]=useState<{hits:number;misses:number}|null>(null);
 const reset=(fn:()=>void)=>{fn();setSample(null);};
 const model=binomialDistribution(10,p);
 return <Stack><Grid minWidth={130}><Slider label="Success probability" min={0} max={1} step={.05} value={p} onChange={v=>reset(()=>setP(v))}/><Slider label="Trials" min={100} max={10000} step={100} value={n} onChange={v=>reset(()=>setN(v))}/></Grid><Row><Button onClick={()=>{setSample(seededTrials(seed,n,p));}}>Run trials</Button><Button variant="outline" onClick={()=>{setSeed(v=>(v+1)>>>0);setSample(null);}}>Change seed</Button><span className="sl-help">Seed: {seed}</span></Row><Grid minWidth={125}><Metric label="Expected successes" value={fmt(n*p)}/><Metric label="Observed successes" value={sample?.hits??'Not run'}/></Grid>{sample&&<BarChart title="Observed vs expected successes" categories={[{id:'Expected',values:[{id:'Successes',value:n*p}]},{id:'Observed',values:[{id:'Successes',value:sample.hits}]}]}/>}<BarChart title="Binomial distribution: 10 trials" categories={model.probabilities.map((v,i)=>({id:String(i),values:[{id:'Probability (%)',value:v*100}]}))}/><p className="sl-help">Seeded pseudo-random Bernoulli trials; independent trials are assumed. Observed outcomes vary with seed and sample size.</p></Stack>;
}
