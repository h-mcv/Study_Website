import { useState } from 'react';
import { Button, RadioGroup } from '../../ui/controls';
import { MarketExplorer } from '../../../design-system/react-ui/education';
import '../../ui/tokens.css';

function EconomicsWorkspace({title}:{title:string}){
 const [value,setValue]=useState({demand:100,tax:0});
 const [version,setVersion]=useState(0);
 const [prediction,setPrediction]=useState('');
 const [checked,setChecked]=useState(false);
 return <><h1>{title}</h1><section className="study-panel sl-ui sl-tool sl-stack">
  <p>Explore changes in demand and supply, elasticity, taxes, subsidies and welfare using the same interactive linear-market model.</p>
  <MarketExplorer key={version} value={value} onChange={setValue} expanded/>
  <Button variant="outline" onClick={()=>{setValue({demand:100,tax:0});setVersion(v=>v+1);setPrediction('');setChecked(false);}}>Reset market</Button>
  <div className="sl-card sl-stack">
   <h2>Predict the effect</h2>
   <p>In this model, with demand and supply held fixed, what happens to equilibrium quantity if a per-unit tax increases?</p>
   <RadioGroup label="Quantity prediction" options={[{id:'increase',label:'Increases'},{id:'decrease',label:'Decreases'},{id:'same',label:'Unchanged'}]} value={prediction} onChange={v=>{setPrediction(v);setChecked(false);}}/>
   <Button disabled={!prediction} onClick={()=>setChecked(true)}>Check prediction</Button>
   {checked&&<p role="status">{prediction==='decrease'?'Correct. ':'Not quite. '}A larger tax increases the wedge between buyer and seller prices, decreasing equilibrium quantity in this model. Use the tax slider to investigate.</p>}
  </div>
  <p className="sl-help">This deterministic demonstration uses synthetic parameters and does not forecast a real market or record mastery.</p>
 </section></>;
}
export function EconomicsSimulator(){return <EconomicsWorkspace title="Economics simulator"/>;}
export function EconomicsGraphGenerator(){return <EconomicsWorkspace title="Economics graph generator"/>;}
