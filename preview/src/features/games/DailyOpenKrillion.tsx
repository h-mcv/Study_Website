import { useEffect,useRef,useState } from 'react';
import { Button,TextInput } from '../../ui/controls';
import { createLocalGameApi } from '../../../../openkrillion/backend.js';
import { ROUND_MS,TIERS,bandFor,shareText,etDate } from '../../../../openkrillion/rules.js';

import { DivePresentation,DiveResultChart,type DiveSound } from './DivePresentation';
import { appendDiveHistory,defaultDiveSettings,defaultDivePresentation,resumablePracticeRun,type DiveMode,type DiveSettings,type DiveBuddy,type DivePresentationSettings } from './krillion-model';

type Round={round:number;rawAnswer:string|null;answer:string|null;tier:string|null;score:number;quip?:string|null};
type Run={runId:string;date:string;dayNumber:number;round:number;roundStart:number|null;pausedAt:number|null;completed:boolean;results:Round[];score:number;prompts:{id:string;text:string}[];mode:'daily'|'practice'};
type Reply={state?:Run;rejected?:boolean;message?:string;correction?:string;alreadyScored?:boolean};
type Review={prompts:{text:string;answers:{answer:string;tier:string;score:number}[]}[]};
// The original storage keys are preserved on existing installed apps. Fail closed if saved runs cannot be read or writes cannot be verified.
const api=createLocalGameApi({getItem:(key:string)=>localStorage.getItem(key),setItem:(key:string,value:string)=>localStorage.setItem(key,value)},'ok:',true);
const storage=(key:string)=>{try{return localStorage.getItem(key);}catch{return null;}};
const save=(key:string,value:string)=>{try{localStorage.setItem(key,value);return true;}catch{return false;}};
const jsonStorage=(key:string):unknown=>{try{return JSON.parse(storage(key)??'null');}catch{return null;}};
const draftKey=(run:Run)=>'ok:draft:'+run.runId+':'+run.round;
const tierName=(tier:string|null)=>tier&&Object.hasOwn(TIERS,tier)?TIERS[tier as keyof typeof TIERS].name:'Miss';
function verifiedRun(value:unknown,mode:DiveMode):Run{
 const run=value as Run;
 if(!run||typeof run.runId!=='string'||typeof run.date!=='string'||!Number.isInteger(run.dayNumber)||!Number.isInteger(run.round)||run.round<0||run.round>7||!Array.isArray(run.prompts)||run.prompts.length!==7||run.prompts.some(p=>typeof p?.text!=='string')||!Array.isArray(run.results)||run.results.length!==run.round||!Number.isFinite(run.score)||typeof run.completed!=='boolean'||(run.roundStart!==null&&!Number.isFinite(run.roundStart))||(run.pausedAt!==null&&!Number.isFinite(run.pausedAt))||run.mode!==mode)throw Error('The saved dive could not be read.');
 return run;
}
function saveHistory(run:Run){
 if(!run.completed)return true;
 try{
  const raw=localStorage.getItem('ok:history'),history:unknown=raw?JSON.parse(raw):null;
  const id=run.mode==='daily'?run.date:run.runId;
  const next=appendDiveHistory(history,id,{date:run.date,dayNumber:run.dayNumber,mode:run.mode,score:run.score,results:run.results});
  if(next===history)return true;
  return save('ok:history',JSON.stringify(next));
 }catch{return false;}
}
export function DailyOpenKrillion({mode='daily',settings=defaultDiveSettings,onHistoryChange,presentation=defaultDivePresentation,buddy='krill',sound}:{mode?:DiveMode;settings?:DiveSettings;onHistoryChange?:()=>void;presentation?:DivePresentationSettings;buddy?:DiveBuddy;sound?:DiveSound}={}){
 const daily=mode==='daily';
 const [run,setRun]=useState<Run|null>(null),[answer,setAnswer]=useState(''),[correction,setCorrection]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[now,setNow]=useState(Date.now),[review,setReview]=useState<Review|null>(null),[showShare,setShowShare]=useState(false),[reviewQuery,setReviewQuery]=useState('');
 const pending=useRef(false),auto=useRef(''),lastTick=useRef('');
 const phase=!run?'idle':run.completed?'done':run.pausedAt?'paused':run.roundStart===null?'landed':now<run.roundStart?'preview':'answer';
 const remaining=run?.roundStart===null||!run?25:Math.max(0,Math.ceil((run.roundStart+ROUND_MS-now)/1000));
 const practiceId=!daily&&!run?resumablePracticeRun(jsonStorage('ok:run'),jsonStorage('ok:local-runs'),etDate()):null;
 const share=run?(settings.shareLink?shareText(run.dayNumber,run.results):shareText(run.dayNumber,run.results).replace('\nhttps://openkrillion.com','')).replace('OpenKrillion #',daily?'OpenKrillion #':'OpenKrillion practice #'):'';
 function adopt(value:unknown){
  const next=verifiedRun(value,mode);setRun(next);setNow(Date.now());setCorrection('');setAnswer(next.completed||next.roundStart===null?'':(()=>{try{const raw=storage(draftKey(next));const parsed:unknown=raw?JSON.parse(raw):'';return typeof parsed==='string'?parsed.slice(0,256):'';}catch{return '';}})());
  if(!saveHistory(next))setMessage('The score is saved by the game. The existing logbook could not be updated safely.');
  else if(next.completed)onHistoryChange?.();
 }
 async function action(name:'start'|'resume'|'next'|'pause'){
  if(pending.current)return;
  pending.current=true;setBusy(true);setMessage('');
  if(name==='start'||name==='resume'||name==='next')sound?.('begin',true);
  try{
   if(name==='start'||name==='resume'){setReview(null);setReviewQuery('');setShowShare(false);auto.current='';}
   if(name==='resume'){if(!practiceId)throw Error('No saved practice dive is available.');adopt(await api('state?run='+encodeURIComponent(practiceId),undefined));return;}
   const data=name==='start'?{practice:!daily}:{runId:run?.runId,...(name==='pause'?{paused:!run?.pausedAt}:{})};
   adopt(await api(name,data));
  }catch(error){setMessage(error instanceof Error?error.message:'Dive could not be opened.');}
  finally{pending.current=false;setBusy(false);}
 }
 async function submit(timeout=false){
  if(!run||phase!=='answer'||pending.current||!timeout&&!answer.trim())return;
  pending.current=true;setBusy(true);setMessage('');
  if(!timeout)sound?.('submit',true);
  try{
   const reply=await api('answer',{runId:run.runId,round:run.round,answer,timeout,confirm:correction===answer,previewCorrection:settings.corrections}) as unknown as Reply;
   if(reply.rejected){sound?.('reject');setMessage(reply.message??'Try another answer.');setCorrection('');if(settings.clearRejected){setAnswer('');save(draftKey(run),JSON.stringify(''));}}
   else if(reply.correction){setAnswer(reply.correction);setCorrection(reply.correction);save(draftKey(run),JSON.stringify(reply.correction));setMessage('Suggested correction: '+reply.correction+'. Submit again to confirm.');}
   else if(reply.state){const last=reply.state.results.at(-1);sound?.(last?.tier??'miss');if(reply.state.completed)sound?.('surface');adopt(reply.state);}
   else throw Error('The answer response could not be read.');
  }catch(error){setMessage(error instanceof Error?error.message:'The answer could not be submitted.');}
  finally{pending.current=false;setBusy(false);}
 }
 useEffect(()=>{
  if(phase!=='preview'&&phase!=='answer')return;
  const timer=window.setInterval(()=>setNow(Date.now()),100);
  return()=>window.clearInterval(timer);
 },[phase]);
 useEffect(()=>{
  if(run&&phase==='answer'&&remaining===0&&!busy){
   const key=run.runId+':'+run.round;
   if(auto.current!==key){auto.current=key;void submit(true);}
  }
 },[run,phase,remaining,busy]);
 useEffect(()=>{if(run&&phase==='answer'&&remaining>0&&remaining<=3){const key=run.runId+':'+run.round+':'+remaining;if(lastTick.current!==key){lastTick.current=key;sound?.('tick');}}},[run,phase,remaining,sound]);
 async function openReview(){
  if(!run?.completed||pending.current)return;
  pending.current=true;setBusy(true);setMessage('');
  try{const data=await api('review?run='+encodeURIComponent(run.runId),undefined) as unknown as Review;
   if(!Array.isArray(data.prompts)||data.prompts.length!==7)throw Error('Answer review is unavailable.');
   setReview(data);
  }catch(error){setMessage(error instanceof Error?error.message:'Review is unavailable.');}
  finally{pending.current=false;setBusy(false);}
 }
 return <section className="sl-stack" aria-label={daily?"Daily OpenKrillion":"Practice OpenKrillion"}>
  <h3>{daily?'Daily dive':'Practice dive'}</h3>
  <p>{daily?'Seven daily prompts from the original question bank. One run per day on this browser, using the original daily seed, timer, scoring and saved-run format.':'Seven random prompts from the original question bank. Practice does not affect the daily score or streak.'} No shared population rankings.</p>
  {!run&&<>{practiceId&&<Button disabled={busy} onClick={()=>void action('resume')}>Resume saved practice dive</Button>}<Button variant={practiceId?'outline':'primary'} disabled={busy} onClick={()=>void action('start')}>{daily?'Start or resume daily dive':practiceId?'Start new practice dive':'Start practice dive'}</Button></>}
  <DivePresentation score={run?.score??0} round={run?.round??0} completed={run?.completed??false} buddy={buddy} gold={run?.results.some(result=>result.tier==='krillion')??false} settings={presentation} phase={phase} remaining={remaining} tier={run?.results.at(-1)?.tier??null} sound={sound}/>
  {run&&<p>Dive #{run.dayNumber} · {run.date} · {run.score}/700 points · {run.score*10} m depth</p>}
  {run&&(phase==='preview'||phase==='answer'||phase==='paused')&&<><h4>{daily?'Daily prompt':'Prompt'} {run.round+1} of 7</h4><p>{run.prompts[run.round]?.text}</p><p role="status">{phase==='paused'?'Paused':phase==='preview'?'Read the prompt…':remaining+' seconds remaining'}</p><form className="sl-stack" onSubmit={event=>{event.preventDefault();void submit();}}><TextInput label={daily?"Daily answer":"Your answer"} value={answer} maxLength={256} disabled={phase!=='answer'||busy||remaining===0} onChange={event=>{setAnswer(event.target.value);setCorrection('');save(draftKey(run),JSON.stringify(event.target.value));}}/><Button type="submit" disabled={phase!=='answer'||busy||!answer.trim()||remaining===0}>{daily?'Submit daily answer':'Submit answer'}</Button></form><Button variant="outline" disabled={busy} onClick={()=>void action('pause')}>{phase==='paused'?(daily?'Resume daily dive':'Resume practice dive'):(daily?'Pause daily dive':'Pause practice dive')}</Button>{phase==='answer'&&remaining===0&&!busy&&<Button variant="outline" onClick={()=>void submit(true)}>Finish expired round</Button>}</>}
  {run&&phase==='landed'&&<><p role="status">{tierName(run.results.at(-1)?.tier??null)} · {run.results.at(-1)?.answer??'No answer'} · +{run.results.at(-1)?.score??0} points</p><Button disabled={busy} onClick={()=>void action('next')}>{daily?'Next daily prompt':'Next prompt'}</Button></>}
  {run&&phase==='done'&&<><h4>{bandFor(run.score)?.name??'Plankton'} — {run.score}/700</h4><DiveResultChart results={run.results} score={run.score} contrast={presentation.colorblind}/><ol>{run.results.map(result=><li key={result.round}>{run.prompts[result.round]?.text}: {result.answer??'No answer'} · {tierName(result.tier)} · {result.score}/100<div aria-hidden="true" style={{height:8,background:'var(--sl-border)',borderRadius:4,overflow:'hidden'}}><div style={{height:'100%',width:Math.max(0,Math.min(100,result.score))+'%',background:'currentColor'}}/></div></li>)}</ol><Button variant="outline" disabled={busy} onClick={()=>void openReview()}>Review all accepted answers</Button>{review&&<TextInput label="Filter accepted answers" value={reviewQuery} onChange={event=>setReviewQuery(event.target.value)}/>}{review?.prompts.map((prompt,i)=><details key={i}><summary>{i+1}. {prompt.text}</summary><ul>{prompt.answers.filter(item=>item.answer.toLowerCase().includes(reviewQuery.trim().toLowerCase())).map((item,j)=><li key={j}>{item.answer} · {tierName(item.tier)} · {item.score}</li>)}</ul></details>)}<Button variant="outline" onClick={()=>setShowShare(value=>!value)}>Show shareable result</Button><Button variant="outline" onClick={()=>{void (async()=>{try{await navigator.clipboard.writeText(share);setMessage('Result copied.');}catch{setShowShare(true);setMessage('Clipboard unavailable. Select and copy the result below.');}})();}}>Copy result</Button>{typeof navigator.share==='function'&&<Button variant="outline" onClick={()=>{void navigator.share({text:share}).catch(()=>{});}}>Share result</Button>}{showShare&&<pre style={{whiteSpace:'pre-wrap'}}>{share}</pre>}{daily?<p className="sl-help">Your daily dive is complete. Practice remains available separately.</p>:<Button disabled={busy} onClick={()=>void action('start')}>New practice dive</Button>}</>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
