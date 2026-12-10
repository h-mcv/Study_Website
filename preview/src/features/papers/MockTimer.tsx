import {useEffect,useState} from 'react';
import {Button,SelectField,TextInput,TextArea} from '../../ui/controls';
import {defaultPrepYear} from '../exam-prep/exam-prep-history.ts';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {mistakeTypes} from './practice-marking.ts';
import type {MockCommand,MockItem,MockSave} from './mock-commands.ts';
export function MockTimer({snapshot,items,end,busy,save,hasPages,onLocalEnd}:{snapshot?:LegacyStudySnapshot;items:readonly MockItem[];end:number|null;busy:boolean;save?:MockSave;hasPages:boolean;onLocalEnd:(end:number|null)=>void}){
 const [clock,setClock]=useState(Date.now),[minutes,setMinutes]=useState('60'),[item,setItem]=useState(''),[score,setScore]=useState(''),[feedback,setFeedback]=useState(''),[kind,setKind]=useState('other'),[year,setYear]=useState(String(snapshot?defaultPrepYear(snapshot):2027));
 useEffect(()=>{setClock(Date.now());if(end===null)return;if(end<=Date.now())return;const timer=window.setInterval(()=>{const now=Date.now();setClock(now);if(now>=end)window.clearInterval(timer);},1000);return()=>window.clearInterval(timer);},[end]);
 const seconds=end===null?0:Math.max(0,Math.ceil((end-clock)/1000));
 const active=seconds>0;
 const duration=Number(minutes),percent=score.trim()?Number(score):NaN;
 async function dispatch(command:MockCommand){if(save)return save(command);if(command.kind==='start'){onLocalEnd(Date.now()+command.minutes*60000);return true;}if(command.kind==='finish'){onLocalEnd(null);return true;}return false;}
 async function record(){if(!save||busy||active||!items.some(row=>row.id===item)||!Number.isFinite(percent)||percent<0||percent>100)return;if(await dispatch({kind:'score',id:item,percent,feedback,mistakeType:kind as typeof mistakeTypes[number],year:Number(year)})){setScore('');setFeedback('');}}
 return <section className="sl-card sl-stack" aria-label="Timed mock practice"><h3>Timed mock</h3><p>{save?'The timer is saved with your account and continues when you leave this screen.':'Guest timing is kept in this tab only. Sign in to save mock pages, timer and practice scores.'}</p>
 <div className="sl-row"><TextInput label="Exam time (minutes)" type="number" min={1} max={360} step={1} value={minutes} onChange={event=>setMinutes(event.target.value)} disabled={active||busy}/><Button disabled={active||busy||!hasPages||!Number.isInteger(duration)||duration<1||duration>360} onClick={()=>void dispatch({kind:'start',minutes:duration})}>Start timed mock</Button>{end!==null&&<Button variant="outline" disabled={busy} onClick={()=>void dispatch({kind:'finish'})}>Finish mock</Button>}</div>
 {end!==null&&<p role="timer">{active?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' remaining':'Time is up. Record your results.'}</p>}
 {save&&!active&&items.length>0&&<div className="sl-stack"><h4>Record a practice score</h4><SelectField label="Mock question" options={[{id:'',label:'Choose a question'},...items.map(row=>({id:row.id,label:row.reference}))]} value={item} onChange={setItem} disabled={busy}/><TextInput label="Score (%)" type="number" min={0} max={100} step="any" value={score} onChange={event=>setScore(event.target.value)} disabled={busy}/><TextArea label="What needs practice?" value={feedback} maxLength={1200} onChange={event=>setFeedback(event.target.value)} disabled={busy}/><SelectField label="Mistake type" options={mistakeTypes.map(id=>({id,label:id}))} value={kind} onChange={setKind} disabled={busy}/><SelectField label="Mock exam year" options={Array.from({length:10},(_,i)=>({id:String(2026+i),label:String(2026+i)}))} value={year} onChange={setYear} disabled={busy}/><Button disabled={busy||!items.some(row=>row.id===item)||!Number.isFinite(percent)||percent<0||percent>100} onClick={()=>void record()}>Save mock practice result</Button></div>}
 </section>;
}
