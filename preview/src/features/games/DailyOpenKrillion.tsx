import {useEffect,useMemo,useRef,useState} from 'react';
import {Button,TextInput} from '../../ui/controls';
import {site,variant} from '../../site';
import {TIERS,bandFor} from '../../../../openkrillion/rules.js';
import {dailyGame,dailyPhase,dailyRemaining,dailyPrefix,dailyShare,type DailyState,type Review} from './daily-openkrillion';

export function DailyOpenKrillion(){
 const game=useMemo(()=>dailyGame({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)},dailyPrefix(location.origin,variant)),[]);
 const [run,setRun]=useState<DailyState|null>(null),[now,setNow]=useState(Date.now),[answer,setAnswer]=useState(''),[correction,setCorrection]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(true),[blocked,setBlocked]=useState(false),[review,setReview]=useState<Review|null>(null);
 const pending=useRef(false);
 useEffect(()=>{let active=true;void game.resume().then(value=>{if(active)setRun(value);}).catch(()=>{if(active){setBlocked(true);setMessage('Saved dives could not be opened safely. Existing data is unchanged.');}}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[game]);
 const phase=run?dailyPhase(run,now):'idle',running=phase==='preview'||phase==='answer';
 useEffect(()=>{if(!running)return;const timer=window.setInterval(()=>setNow(Date.now()),100);return()=>window.clearInterval(timer);},[running]);
 async function perform(action:()=>Promise<DailyState|null>){
  if(pending.current||blocked)return;pending.current=true;setBusy(true);setMessage('');
  try{const next=await action();if(next){setRun(next);setNow(Date.now());setAnswer('');setCorrection('');}}
  catch{setBlocked(true);setMessage('The dive could not be saved or opened. Reload to review the saved run.');}
  finally{pending.current=false;setBusy(false);}
 }
 function submit(timeout=false){
  if(!run||busy||blocked)return;
  void perform(async()=>{const result=await game.answer(run,answer,timeout,!!correction&&answer===correction);
   if(result.correction){setAnswer(result.correction);setCorrection(result.correction);setMessage('Suggested correction: '+result.correction+'. Submit again to confirm.');return null;}
   if(result.rejected){setMessage(result.message??'Try another answer.');return null;}
   return result.state??null;});
 }
 useEffect(()=>{if(phase==='expired'&&!busy&&!blocked)submit(true);},[phase,busy,blocked]);
 async function showReview(){if(!run?.completed||busy)return;setBusy(true);try{setReview(await game.review(run));}catch{setMessage('The answer sheet is unavailable.');}finally{setBusy(false);}}
 async function share(){if(!run?.completed)return;try{await navigator.clipboard.writeText(dailyShare(run,site.origin));setMessage('Result copied.');}catch{setMessage('Copy the result text below.');}}
 const prompt=run?.prompts[run.round],last=run?.results.at(-1);
 return <section className="sl-stack" aria-label="Daily OpenKrillion"><h3>Daily dive</h3><p>Seven prompts · 25 seconds each. Find unusual answers and dive deeper. The daily puzzle resets at midnight in New York. Progress stays in this browser.</p>
 {run&&<><p>Daily #{run.dayNumber} · {run.date} · {run.score}/700 points</p><div role="meter" aria-label="Dive depth" aria-valuenow={run.score*10} aria-valuemin={0} aria-valuemax={7000} style={{height:24,background:'var(--sl-surface-2)',borderRadius:8,overflow:'hidden'}}><div style={{width:run.score/7+'%',height:'100%',background:'#2e63f6'}}/></div><p>{run.score*10} m depth</p></>}
 {!run&&!busy&&!blocked&&<Button onClick={()=>void perform(game.start)}>Start daily dive</Button>}{!run&&busy&&<p role="status">Opening today's dive…</p>}
 {run&&prompt&&(running||phase==='expired'||phase==='paused')&&<><h4>Daily prompt {run.round+1} of 7</h4><p>{prompt.text}</p><p role="status">{phase==='paused'?'Paused':phase==='preview'?'Read the prompt…':dailyRemaining(run,now)+' seconds remaining'}</p><form className="sl-stack" onSubmit={event=>{event.preventDefault();submit();}}><TextInput label="Daily answer" value={answer} maxLength={256} disabled={busy||blocked||phase!=='answer'} onChange={event=>{setAnswer(event.target.value);setCorrection('');setMessage('');}}/><Button type="submit" disabled={busy||blocked||phase!=='answer'||!answer.trim()}>Submit daily answer</Button></form><Button variant="outline" disabled={busy||blocked||phase==='expired'} onClick={()=>void perform(()=>game.pause(run,phase!=='paused'))}>{phase==='paused'?'Resume daily dive':'Pause daily dive'}</Button></>}
 {run&&phase==='landed'&&<><p role="status">{last?.tier?TIERS[last.tier].name:'Miss'}: {last?.answer??'No answer'} · +{last?.score??0} points</p><Button disabled={busy||blocked} onClick={()=>void perform(()=>game.next(run))}>Next daily prompt</Button></>}
 {run&&phase==='done'&&<><h4>{bandFor(run.score)?.name??'Plankton'} — {run.score}/700</h4><ol>{run.results.map((result,index)=><li key={index}>{run.prompts[index]?.text}: {result.answer??'No answer'} ({result.score})</li>)}</ol><div className="sl-row"><Button variant="outline" disabled={busy} onClick={()=>void showReview()}>Review daily answers</Button><Button variant="outline" onClick={()=>void share()}>Copy daily result</Button></div><details><summary>Share text</summary><pre style={{whiteSpace:'pre-wrap'}}>{dailyShare(run,site.origin)}</pre></details>{review&&<section aria-label="Daily answer sheet">{review.prompts.map((prompt,index)=><details key={prompt.id}><summary>{index+1}. {prompt.text}</summary><ul>{prompt.answers.map((entry,i)=><li key={i}>{entry.answer} · {TIERS[entry.tier]?.name??'Answer'} · {entry.score}</li>)}</ul></details>)}</section>}</>}
 {message&&<p role="status">{message}</p>}</section>;
}
