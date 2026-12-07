import { useState } from 'react';
import { Button, RadioGroup } from '../../ui/controls';
import { CircuitExplorer, type CircuitParameters } from '../../../design-system/react-ui/education';
import { LensExplorer, initialLens } from '../../../design-system/react-ui/optics';
import '../../ui/tokens.css';

const initialCircuit:CircuitParameters={voltage:12,r1:6,r2:3,topology:'series',closed:true};
export function CircuitSimulator(){
 const [value,setValue]=useState(initialCircuit);
 const [prediction,setPrediction]=useState('');
 const [checked,setChecked]=useState(false);
 const update=(next:CircuitParameters)=>{setValue(next);setChecked(false);setPrediction('');};
 return <><h1>Circuit simulator</h1><section className="study-panel sl-ui sl-tool sl-stack">
  <p>Investigate Ohm's law and compare two ideal resistors in series and parallel.</p>
  <CircuitExplorer value={value} onChange={update}/>
  <Button variant="outline" onClick={()=>update(initialCircuit)}>Reset circuit</Button>
  <div className="sl-card sl-stack">
   <h2>Predict a change</h2>
   <p>If both resistances and the topology remain fixed and the switch is closed, what happens to the current when the source voltage increases?</p>
   <RadioGroup label="Current prediction" options={[{id:'increases',label:'Increases'},{id:'decreases',label:'Decreases'},{id:'same',label:'Stays the same'}]} value={prediction} onChange={v=>{setPrediction(v);setChecked(false);}}/>
   <Button disabled={!prediction} onClick={()=>setChecked(true)}>Check prediction</Button>
   {checked&&<p role="status">{prediction==='increases'?'Correct. ':'Not quite. '}I = V/R. With resistance fixed, current is proportional to voltage. Try increasing voltage using the slider above.</p>}
  </div>
  <p className="sl-help">The circuit uses ideal sources, wires, resistors and a master switch. Meter readings are calculated, not physical measurements. No result is saved as a grade.</p>
 </section></>;
}
export function RayDiagramSimulator(){
 const [value,setValue]=useState(initialLens);
 return <><h1>Ray diagram simulator</h1><section className="study-panel sl-ui sl-tool sl-stack"><p>Move an object relative to a thin lens and predict the resulting image.</p><LensExplorer value={value} onChange={setValue}/></section></>;
}
