import {useMemo,useState} from 'react';
import {TextInput} from '../../ui/controls';
import {type MemoryPreview} from './memory-preview';
import {forecastFromMemory} from './review-forecast';
export function ReviewForecast({rows,now,defaultBudget=20}:{rows:readonly MemoryPreview[];now:number;defaultBudget?:number}){
 const [budget,setBudget]=useState(String(defaultBudget)),[newCount,setNewCount]=useState('0');
 const forecast=useMemo(()=>budget.trim()&&newCount.trim()?forecastFromMemory(rows,now,Number(budget),Number(newCount)):null,[rows,now,budget,newCount]);
 if(!rows.length)return null;
 return <section className="sl-card sl-stack" aria-label="Experimental future review workload"><h4>14-day review forecast</h4>
  <p>Explore how repeated reviews might accumulate under the experimental memory schedule. The budget starts from your saved guided-review preference; edits here are scenario-only. This is a scenario for classified recall questions only, not a change to your actual schedule.</p>
  <TextInput label="Daily review budget (minutes)" type="number" min={1} max={480} value={budget} onChange={e=>setBudget(e.target.value)}/>
  <TextInput label="Hypothetical new questions today" type="number" min={0} max={100} value={newCount} onChange={e=>setNewCount(e.target.value)}/>
  {forecast?<><p><strong>{Math.ceil(forecast.total)} minutes</strong> expected over 14 days · {forecast.modelled} modelled questions · {forecast.overBudgetDays} days over the selected daily budget.</p>
   <div className="sl-table-scroll" role="region" aria-label="Forecast review time by day"><table className="sl-data-table"><thead><tr><th scope="col">Day</th><th scope="col">All successful</th><th scope="col">Expected scenario</th><th scope="col">Budget</th></tr></thead><tbody>{forecast.days.map(d=><tr key={d.day}><th scope="row">{d.day===0?'Today':'Day '+(d.day+1)}</th><td>{Math.ceil(d.successfulMinutes)}m</td><td>{Math.ceil(d.expectedMinutes)}m</td><td>{budget}m</td></tr>)}</tbody></table></div>
   <p>{forecast.fitsReserve?'This modelled subset fits the 14-day budget with a 15% reserve.':'This modelled subset exceeds the budget with a 15% reserve.'} This does not authorise admitting new content automatically.</p></>:<p>Choose valid budgets and up to 100 hypothetical new questions. Forecasts are limited to 2,000 modelled questions.</p>}
  <p className="sl-help">Assumes every scheduled review is attempted, format-based review costs adjusted by recent response timing where available (two minutes for hypothetical new questions), one extra corrective attempt after failed recall, and the default experimental FSRS parameters. Unclassified questions, other activities, missed days and actual personalised retention are excluded. Results are provisional.</p>
 </section>;
}
