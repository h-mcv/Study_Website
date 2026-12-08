import { useState } from 'react';
import { Button, Segmented, Slider } from '../../src/ui/controls';
import { addLabReading, experimentFit, experimentReading, type ExperimentKind, type LabReading } from '../subject-models/lab';
import { LineChart, type LineSeries } from './charts';
import { Grid, Metric, Row, Stack } from './layout';

const fmt=(n:number)=>new Intl.NumberFormat('en-IE',{maximumFractionDigits:4,useGrouping:false}).format(n);
function apparatus(kind:ExperimentKind,input:number,reading:LabReading){
 const spring=kind==='spring';
 const extension=spring?Math.min(90,reading.y*90):0;
 const length=spring?0:45+input/2*90;
 const bobX=170+Math.sin(5*Math.PI/180)*length,bobY=34+Math.cos(5*Math.PI/180)*length;
 return <svg className="sl-edu-svg" viewBox="0 0 340 220" role="img" aria-label={spring?'Ideal spring, simulated extension '+fmt(reading.y)+' metres':'Ideal pendulum, length '+fmt(input)+' metres, 5 degree initial angle'}>
  <path d="M75 26H265 M90 26l10 -9 M120 26l10 -9 M150 26l10 -9 M180 26l10 -9 M210 26l10 -9 M240 26l10 -9" fill="none" stroke="currentColor" opacity=".55"/>
  {spring?<>
   <path d={'M170 26V38 '+Array.from({length:20},(_,i)=>'L'+(i%2===0?153:187)+' '+(40+(56+extension)*i/19)).join(' ')+' L170 '+(105+extension)+' V'+(110+extension)} stroke="var(--sl-chart-1)" strokeWidth="2" fill="none"/>
   <rect x="150" y={110+extension} width="40" height="15" rx="3" fill="var(--sl-chart-2)" opacity=".8"/>
   <line x1="207" x2="207" y1="110" y2={110+extension} stroke="currentColor" strokeDasharray="3 3"/>
   <text x="218" y="106" className="sl-chart-label">Unloaded level</text>
   <text x="18" y="155" className="sl-chart-label">Force: {fmt(input)} N</text>
  </>:<>
   <line x1="170" x2="170" y1="34" y2={34+length} stroke="currentColor" strokeDasharray="4 4" opacity=".4"/>
   <line x1="170" x2={bobX} y1="34" y2={bobY} stroke="var(--sl-chart-1)" strokeWidth="2"/>
   <circle cx="170" cy="34" r="4" fill="currentColor"/>
   <circle cx={bobX} cy={bobY} r="12" fill="var(--sl-chart-2)"/>
   <text x="184" y={34+length/2} className="sl-chart-label">{fmt(input)} m</text>
   <text x="115" y="204" className="sl-chart-label">Initial angle: 5°</text>
  </>}
 </svg>;
}
export function VirtualLab(){
 const [kind,setKind]=useState<ExperimentKind>('spring');
 const [control,setControl]=useState(50),[input,setInput]=useState(2);
 const [readings,setReadings]=useState<LabReading[]>([]);
 const [clearConfirm,setClearConfirm]=useState(false);
 const [showFit,setShowFit]=useState(false);
 const spring=kind==='spring',reading=experimentReading(kind,control,input);
 const fit=experimentFit(kind,readings);
 const xLabel=spring?'Force (N)':'Length (m)',yLabel=spring?'Extension (m)':'Period (s)',plotLabel=spring?'Extension (m)':'Period squared (s²)';
 const series:LineSeries[]=[{id:'measured',label:'Simulated readings',points:readings.map(r=>({x:r.x,y:r.transformedY})),connect:false,markers:true}];
 if(showFit&&fit)series.push({id:'fit',label:'Least-squares line',points:fit.residuals.map(r=>({x:r.x,y:r.predicted}))});
 function choose(next:string){
  if(readings.length||next===kind||(next!=='spring'&&next!=='pendulum'))return;
  setKind(next);setControl(next==='spring'?50:9.8);setInput(next==='spring'?2:1);setShowFit(false);setClearConfirm(false);
 }
 function download(){
  const csv=['Experiment,Simulated,'+xLabel+','+yLabel+','+plotLabel+',Control parameter',...readings.map(r=>[kind,'true',r.x,r.y,r.transformedY,control].join(','))].join('\r\n')+'\r\n';
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='simulated-'+kind+'-readings.csv';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <Stack>
  <div className="sl-card sl-stack">
   <strong>Simulated experiment — not real laboratory measurements</strong>
   <p>{spring?'Investigate the relationship between force and extension for an ideal spring.':'Investigate how the squared period of a pendulum depends on its length at a fixed small angle.'}</p>
   <Segmented label="Experiment" options={[{id:'spring',label:'Hooke’s law',disabled:readings.length>0&&kind!=='spring'},{id:'pendulum',label:'Pendulum',disabled:readings.length>0&&kind!=='pendulum'}]} value={kind} onChange={choose}/>
   <p className="sl-help">Change the independent variable, record a reading, and repeat for at least two distinct values. Clear or export the table before changing the experiment or its fixed parameter.</p>
   <Grid minWidth={135}>
    <Slider label={spring?'Spring constant':'Gravity'} min={spring?10:5} max={spring?100:20} step={spring?5:.1} unit={spring?'N/m':'m/s²'} value={control} disabled={readings.length>0} onChange={setControl}/>
    <Slider label={spring?'Applied force':'Pendulum length'} min={spring?0:.2} max={spring?10:2} step={spring?.5:.1} unit={spring?'N':'m'} value={input} onChange={setInput}/>
   </Grid>
   {apparatus(kind,input,reading)}
   <Metric label={'Simulated '+yLabel.toLowerCase()} value={fmt(reading.y)} description={spring?'Rounded to nearest 0.001 m':'Rounded to nearest 0.01 s'}/>
   <Button disabled={readings.length>=40&&!readings.some(r=>r.x===input)} onClick={()=>{setReadings(previous=>addLabReading(previous,reading));setClearConfirm(false);}}>Record reading</Button>
   <p className="sl-help">The schematic is illustrative, not to scale. The displayed value is calculated from the ideal model and rounded to the stated resolution.</p>
  </div>
  <h3>Results table</h3>
  <p role="status">{readings.length} simulated readings. Recording the same independent value updates that row.</p>
  {readings.length>0&&<>
   <div className="sl-table-scroll"><table className="sl-data-table"><caption>Simulated laboratory readings</caption><thead><tr><th scope="col">{xLabel}</th><th scope="col">{yLabel}</th>{!spring&&<th scope="col">{plotLabel}</th>}<th scope="col">Action</th></tr></thead><tbody>{readings.map(r=><tr key={r.x}><td>{fmt(r.x)}</td><td>{fmt(r.y)}</td>{!spring&&<td>{fmt(r.transformedY)}</td>}<td><Button size="sm" variant="ghost" aria-label={'Remove reading '+fmt(r.x)} onClick={()=>setReadings(previous=>previous.filter(item=>item.x!==r.x))}>Remove</Button></td></tr>)}</tbody></table></div>
   <Row><Button variant="outline" onClick={download}>Download simulated data</Button><Button variant="outline" onClick={()=>setClearConfirm(true)}>Clear readings</Button></Row>
   {clearConfirm&&<div className="sl-card sl-stack"><p>Clear all simulated readings for this experiment?</p><Row><Button variant="danger" onClick={()=>{setReadings([]);setShowFit(false);setClearConfirm(false);}}>Confirm clear</Button><Button variant="outline" onClick={()=>setClearConfirm(false)}>Keep readings</Button></Row></div>}
   <LineChart title={plotLabel+' against '+xLabel} series={series} inspectable/>
   <Button variant="outline" disabled={!fit} onClick={()=>setShowFit(v=>!v)}>{showFit?'Hide fitted line':'Show fitted line'}</Button>
   {showFit&&fit&&<div className="sl-card sl-stack">
    <strong>Linear fit</strong>
    <Grid minWidth={125}><Metric label="Slope" value={fmt(fit.slope)}/><Metric label="Intercept" value={fmt(fit.intercept)}/><Metric label="R²" value={fit.rSquared===null?'Unavailable':fmt(fit.rSquared)}/><Metric label={spring?'Estimated spring constant (N/m)':'Estimated gravity (m/s²)'} value={fit.estimate===null?'Unavailable':fmt(fit.estimate)}/></Grid>
    <p>{spring?'The slope of extension against force is 1/k.':'The slope of period squared against length is 4π²/g.'} Compare your estimate with the fixed parameter, then explain any rounding discrepancy.</p>
   </div>}
  </>}
  <div className="sl-card sl-stack"><strong>Interpretation and uncertainty</strong>
   <p>{spring?'Why should extension be proportional to force only within the elastic limit? What would a nonzero intercept suggest in a real experiment?':'Why plot period squared rather than period? Why must the angle remain small? How could timing several oscillations improve a real measurement?'}</p>
   <p className="sl-help">The simulation models only ideal behaviour and quantisation. It does not model friction, air resistance, parallax, reaction time or calibration error. Never report these results as measurements taken in a physical laboratory.</p>
  </div>
 </Stack>;
}
