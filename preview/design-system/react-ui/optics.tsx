import { useId, useState } from 'react';
import { Button, Checkbox, RadioGroup, Segmented, Slider } from '../../src/ui/controls';
import { ErrorState, Grid, Metric, Row, Stack } from './layout';
import { lensDiagram, type LensParameters } from '../subject-models/optics-diagram';

const format=(value:number)=>new Intl.NumberFormat('en-IE',{maximumFractionDigits:2}).format(value);
export const initialLens:LensParameters={focalLength:10,objectDistance:20,objectHeight:5};

export function LensExplorer({value,onChange}:{value:LensParameters;onChange:(value:LensParameters)=>void}){
 const clip=useId();
 const [predict,setPredict]=useState(false),[revealed,setRevealed]=useState(false),[answer,setAnswer]=useState('');
 const update=(patch:Partial<LensParameters>)=>{setRevealed(false);setAnswer('');onChange({...value,...patch});};
 try{
  const {focalLength:f,objectDistance:u,objectHeight:h}=value;
  const model=lensDiagram(value);
  const {image,scale,xLimit}=model;
  const x=(v:number)=>270+v*scale,y=(v:number)=>150-v*scale;
  const show=!predict||revealed;
  const line=(x1:number,y1:number,x2:number,y2:number,color:string,dashed=false)=><line x1={x(x1)} y1={y(y1)} x2={x(x2)} y2={y(y2)} stroke={color} strokeWidth="2" strokeDasharray={dashed?'5 4':undefined}/>;
  const arrow=(px:number,py:number,color:string,label:string)=><g stroke={color} fill={color}>
   <line x1={x(px)} y1={y(0)} x2={x(px)} y2={y(py)} strokeWidth="2.5"/>
   <path d={`M${x(px)-5} ${y(py)+Math.sign(py)*9} L${x(px)} ${y(py)} L${x(px)+5} ${y(py)+Math.sign(py)*9} Z`}/>
   <text x={x(px)} y={y(0)+(py>=0?17:-8)} textAnchor="middle" className="sl-chart-label" stroke="none">{label}</text>
  </g>;
  const expected=image.kind==='at-infinity'?'at-infinity':image.kind==='real'?'real-inverted':'virtual-upright';
  return <Stack>
   <Segmented label="Lens type" options={[{id:'converging',label:'Converging'},{id:'diverging',label:'Diverging'}]} value={f>0?'converging':'diverging'} onChange={v=>update({focalLength:Math.abs(f)*(v==='diverging'?-1:1)})}/>
   <Grid minWidth={135}>
    <Slider label="Focal length magnitude" min={5} max={30} value={Math.abs(f)} unit="cm" onChange={n=>update({focalLength:n*Math.sign(f)})}/>
    <Slider label="Object distance" min={5} max={60} value={u} unit="cm" onChange={n=>update({objectDistance:n})}/>
    <Slider label="Object height" min={1} max={10} value={h} unit="cm" onChange={n=>update({objectHeight:n})}/>
   </Grid>
   <Row><Checkbox label="Prediction mode" checked={predict} onChange={v=>{setPredict(v);setAnswer('');setRevealed(false);}}/><Button variant="outline" onClick={()=>update(initialLens)}>Reset lens</Button></Row>
   {predict&&<div className="sl-card sl-stack">
     <RadioGroup label="Predict the image" options={[{id:'real-inverted',label:'Real and inverted'},{id:'virtual-upright',label:'Virtual and upright'},{id:'at-infinity',label:'At infinity'}]} value={answer} onChange={v=>{setAnswer(v);setRevealed(false);}}/>
     <Button disabled={!answer} onClick={()=>setRevealed(true)}>Reveal image</Button>
     {revealed&&<p role="status">{answer===expected?'Correct prediction.':'Compare your prediction with the image below.'}</p>}
   </div>}
   <figure className="sl-chart sl-stack">
    <figcaption>Principal ray diagram · light travels left to right</figcaption>
    <svg viewBox="0 0 540 300" className="sl-edu-svg" role="img" aria-label={show?'Thin lens, '+image.kind+' image, focal length '+f+' centimetres':'Thin lens and object, image hidden for prediction'}>
     <defs><clipPath id={clip}><rect x="26" y="24" width="488" height="252"/></clipPath></defs>
     <g clipPath={`url(#${clip})`}>
      <line x1="26" y1="150" x2="514" y2="150" stroke="currentColor" opacity=".5"/>
      <line x1="270" y1="35" x2="270" y2="265" stroke="currentColor" strokeWidth="2"/>
      <path d={f>0?'M262 45L270 35L278 45 M262 255L270 265L278 255':'M262 35L270 45L278 35 M262 265L270 255L278 265'} fill="none" stroke="currentColor" strokeWidth="2"/>
      {[-Math.abs(f),Math.abs(f)].map((v,i)=><g key={v}><circle cx={x(v)} cy="150" r="3" fill="currentColor"/><text x={x(v)} y="166" textAnchor="middle" className="sl-chart-label">{i?'F₂':'F₁'}</text></g>)}
      {show&&<>
       {line(-u,h,0,h,'var(--sl-chart-1)')}
       {line(0,h,xLimit,model.parallelAt(xLimit),'var(--sl-chart-1)')}
       {line(-u,h,0,0,'var(--sl-chart-2)')}
       {line(0,0,xLimit,model.centreAt(xLimit),'var(--sl-chart-2)')}
       {image.kind==='virtual'&&<>
        {line(0,h,image.imageDistance,image.imageHeight,'var(--sl-chart-1)',true)}
        {line(0,0,image.imageDistance,image.imageHeight,'var(--sl-chart-2)',true)}
       </>}
       {image.kind!=='at-infinity'&&model.imageVisible&&arrow(image.imageDistance,image.imageHeight,'var(--sl-chart-3)','Image')}
      </>}
      {arrow(-u,h,'currentColor','Object')}
     </g>
    </svg>
    <div className="sl-row"><span className="sl-legend-item"><span style={{background:'var(--sl-chart-1)'}}/>Parallel ray</span><span className="sl-legend-item"><span style={{background:'var(--sl-chart-2)'}}/>Central ray</span></div>
    <p className="sl-help">Dashed rays are backward extensions, not light travelling backwards. Both axes use the same scale.</p>
   </figure>
   {show&&<>
    <Grid minWidth={120}>
     <Metric label="Image type" value={image.kind==='at-infinity'?'At infinity':image.kind==='real'?'Real, inverted':'Virtual, upright'}/>
     <Metric label="Image distance (signed)" value={image.imageDistance===null?'No finite image':format(image.imageDistance)+' cm'}/>
     <Metric label="Magnification" value={image.magnification===null?'Not finite':format(image.magnification)+'×'}/>
     <Metric label="Image height (signed)" value={image.imageHeight===null?'Not finite':format(image.imageHeight)+' cm'}/>
    </Grid>
    {image.kind==='at-infinity'?<p>Object is at the converging lens's focus. The outgoing principal rays are parallel, so there is no finite image.</p>:!model.imageVisible?<p>The calculated image lies beyond the displayed diagram. Its numerical position and size are shown above.</p>:null}
    <p className="sl-equation">1/f = 1/u + 1/v · m = −v/u</p>
   </>}
   <p className="sl-help">Ideal thin lens, paraxial rays. f is negative for a diverging lens; v is negative for a virtual image. This is a geometric optics learning model, not an optical instrument design.</p>
  </Stack>;
 }catch{return <ErrorState description="The lens parameters are outside the supported range."/>;}
}
