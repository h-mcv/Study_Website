import {useState,type FormEvent} from 'react';
import {Button,SelectField,TextInput,TextArea} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {readEvidence,evidenceTypes,type EvidenceCommand} from './exam-evidence';
export type EvidenceSave=(command:EvidenceCommand)=>Promise<boolean>;
export function ExamEvidence({snapshot,save,mode}:{snapshot:LegacyStudySnapshot;save?:EvidenceSave;mode:'syllabus'|'mistakes'|'readiness'}){
 const [year,setYear]=useState(Math.max(2027,Math.min(2035,new Date().getFullYear())));
 const data=readEvidence(snapshot,year);
 const [selected,setSelected]=useState(''),subject=data.syllabus.find(row=>row.subject===selected)??data.syllabus[0];
 const [topic,setTopic]=useState(''),[score,setScore]=useState(''),[target,setTarget]=useState(''),[prompt,setPrompt]=useState(''),[answer,setAnswer]=useState(''),[type,setType]=useState('other');
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [queue,setQueue]=useState<string[]>([]),[index,setIndex]=useState(0),[revealed,setRevealed]=useState(false),[retry,setRetry]=useState('');
 const current=data.mistakes.find(row=>row.id===queue[index]);
 async function commit(command:EvidenceCommand){if(!save||busy)return false;setBusy(true);setMessage('');try{const ok=await save(command);setMessage(ok?'Saved.':'Save not confirmed. Review the latest account state.');return ok;}catch{setMessage('Could not save this change.');return false;}finally{setBusy(false);}}
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!subject)return;
  const command:EvidenceCommand=mode==='syllabus'?{kind:'diagnostic',year,subject:subject.subject,topic,score:Number(score),...(target!==''?{target:Number(target)}:{})}:{kind:'mistake',year,subject:subject.subject,topic,prompt,answer,type};
  if(await commit(command)){setTopic('');setScore('');setPrompt('');setAnswer('');}
 }
 const title=mode==='syllabus'?'Syllabus evidence tracker':mode==='mistakes'?'Mistake notebook':'Exam readiness';
 return <section className="sl-card sl-stack" aria-label={title}><h3>{title}</h3>
 <p className="sl-help">Uses recorded practice evidence and the original weighted mastery calculation. These estimates are not predicted grades.</p>
 {data.skipped>0&&<p role="status">{data.skipped} unreadable records excluded from these estimates; saved records are retained.</p>}
 <SelectField label="Evidence exam year" options={Array.from({length:10},(_,i)=>({id:String(2026+i),label:String(2026+i)}))} value={String(year)} onChange={value=>setYear(Number(value))} disabled={busy}/>
 {mode==='readiness'?<>{data.syllabus.map(row=><div key={row.subject} className="sl-card sl-stack"><strong>{row.label}</strong><p>{row.practised}/{row.evidence.length} listed topics practised · {row.secure} at target with moderate or higher evidence · {row.written} written results</p><p>{row.average===null?'No recorded score':row.average+'% mean across practised topics'} · Target {row.target}%</p></div>)}</>:<>
 {mode==='syllabus'&&subject&&<><SelectField label="Evidence subject" options={data.syllabus.map(row=>({id:row.subject,label:row.label}))} value={subject.subject} onChange={value=>{setSelected(value);setTopic('');setTarget('');}}/><p>{subject.practised} of {subject.evidence.length} listed topics have practice evidence.</p>
 {subject.evidence.map(row=><div className="sl-card sl-stack" key={row.topic}><strong>{row.topic}</strong><span>{row.score===null?'No results yet':row.score+'% estimated · '+row.count+' attempts · '+row.confidence+' evidence'}</span><a href={'/past-papers?section=questions&subject='+encodeURIComponent(subject.subject)+'&topic='+encodeURIComponent(row.topic)}>Find practice questions</a></div>)}</>}
 {mode==='mistakes'&&<><Button variant="outline" disabled={!data.mistakes.some(row=>!row.resolved)} onClick={()=>{setQueue(data.mistakes.filter(row=>!row.resolved).map(row=>row.id));setIndex(0);setRevealed(false);setRetry('');}}>Test me on my mistakes</Button>
 {current&&<div className="sl-card sl-stack"><p>Question {index+1} of {queue.length}</p><strong>{current.prompt}</strong><TextArea label="Your retry" value={retry} onChange={e=>setRetry(e.target.value)}/>{revealed?<><p>{current.answer||evidenceTypes.find(item=>item.id===current.type)?.tip}</p><Button onClick={()=>{setIndex(index+1);setRevealed(false);setRetry('');}}>Next mistake</Button></>:<Button onClick={()=>setRevealed(true)}>Reveal feedback</Button>}</div>}
 {!current&&queue.length>0&&<p>Review complete. Mark reviewed mistakes individually below.</p>}
 {data.mistakes.map((row,i)=><div className="sl-card sl-stack" key={row.id+'-'+i}><strong>{row.prompt}</strong><p>{row.topic} · {evidenceTypes.find(item=>item.id===row.type)?.label} · {row.count} recorded</p><p>{row.answer||evidenceTypes.find(item=>item.id===row.type)?.tip}</p><span>{row.resolved?'Reviewed':'Needs review'}</span>{save&&<Button variant="outline" disabled={busy} onClick={()=>void commit({kind:'resolve',id:row.id,resolved:!row.resolved})}>{row.resolved?'Reopen':'Mark reviewed'}</Button>}{save&&row.answer.trim()&&<Button variant="outline" disabled={busy} onClick={()=>void commit({kind:'flashcard',id:row.id})}>Save as private flashcard</Button>}</div>)}</>}
 {save&&subject&&<form className="sl-stack" onSubmit={submit}><h4>{mode==='syllabus'?'Record a diagnostic result':'Add a mistake'}</h4>
 {mode==='mistakes'&&<SelectField label="Mistake subject" options={data.syllabus.map(row=>({id:row.subject,label:row.label}))} value={subject.subject} onChange={setSelected}/>}
 <TextInput label="Practice topic" value={topic} onChange={e=>setTopic(e.target.value)} required maxLength={150}/>
 {mode==='syllabus'?<><TextInput label="Practice score (%)" type="number" min={0} max={100} step="any" value={score} onChange={e=>setScore(e.target.value)} required/><TextInput label="Subject target (%)" type="number" min={0} max={100} placeholder={String(subject.target)} value={target} onChange={e=>setTarget(e.target.value)}/></>:<><TextArea label="Question or prompt" value={prompt} onChange={e=>setPrompt(e.target.value)} required maxLength={3000}/><TextArea label="Correction or follow-up" value={answer} onChange={e=>setAnswer(e.target.value)} maxLength={3000}/><SelectField label="Mistake type" options={evidenceTypes} value={type} onChange={setType}/></>}
 <Button type="submit" disabled={busy}>{mode==='syllabus'?'Save diagnostic':'Save mistake'}</Button></form>}</>}
 {message&&<p role="status">{message}</p>}</section>;
}
