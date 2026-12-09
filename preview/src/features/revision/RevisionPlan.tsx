import {useState,type FormEvent} from 'react';
import {Button,Checkbox,SelectField,TextInput} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {variant} from '../../site';
import {readRevisionPlan,type RevisionPlanCommand} from './revision-plan';
export function RevisionPlan({snapshot,save}:{snapshot:LegacyStudySnapshot;save?:(command:RevisionPlanCommand)=>Promise<boolean>}){
 const plan=readRevisionPlan(snapshot);
 const current=plan.status==='ready'?plan.current:null;
 const previous=plan.status==='ready'?plan.previous:null;
 const [year,setYear]=useState(current?.year??Math.max(2027,Math.min(2035,new Date().getFullYear())));
 const [minutes,setMinutes]=useState(String(current?.minutes??previous?.minutes??45)),[carry,setCarry]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function commit(command:RevisionPlanCommand){if(!save||busy)return;setBusy(true);setMessage('');try{setMessage(await save(command)?'Revision plan saved.':'Save not confirmed. Review your account state.');}catch{setMessage('Could not save your plan.');}finally{setBusy(false);}}
 function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();void commit({kind:'build',cycle:variant==='jc'?'jc':'lc',year,minutes:Number(minutes),carry});}
 return <section className="sl-card sl-stack" aria-label="Daily revision plan"><h3>Daily revision plan</h3><p>Prioritises upcoming exams, topic evidence, known due flashcards, coursework and unresolved mistakes using the original study-preparation algorithm.</p>
 {plan.status==='unavailable'?<p role="status">Saved plan needs recovery; it has not been overwritten.</p>:<>
 {save&&<form className="sl-stack" onSubmit={submit}><SelectField label="Revision exam year" options={Array.from({length:10},(_,i)=>({id:String(2026+i),label:String(2026+i)}))} value={String(year)} onChange={value=>setYear(Number(value))} disabled={busy}/><TextInput label="Available revision minutes" type="number" min={5} max={480} value={minutes} onChange={e=>setMinutes(e.target.value)} required/>{previous&&!current&&<Checkbox label="Prioritise unfinished work from the previous plan" checked={carry} onChange={setCarry}/>}<Button type="submit" disabled={busy}>Build revision plan</Button></form>}
 {current?.blocks.length?current.blocks.map(block=><div key={block.id} className="sl-card sl-stack"><strong>{block.label}</strong><span>{block.minutes} min · {block.kind}</span>{current.completed.includes(block.id)?<span>Done</span>:<div className="sl-row"><a href={block.href}>Start</a>{save&&<Button variant="outline" disabled={busy} onClick={()=>void commit({kind:'complete',id:block.id})}>Mark done</Button>}</div>}</div>):<p>No revision blocks saved for today.</p>}
 </>}{message&&<p role="status">{message}</p>}</section>;
}
