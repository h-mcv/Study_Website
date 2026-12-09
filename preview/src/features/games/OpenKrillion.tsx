import { useEffect, useRef, useState } from 'react';
import { DailyOpenKrillion } from './DailyOpenKrillion';
import { Button, TextInput, Segmented } from '../../ui/controls';
import { BANK } from '../../../../openkrillion/bank.js';
import { TIERS, matchAnswer, ROUND_MS, PREVIEW_MS, bandFor } from '../../../../openkrillion/rules.js';

type Result = { prompt:string; answer:string; score:number; tier:string };
type Tier = keyof typeof TIERS;
function sample(){const pool=[...BANK];for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j]!,pool[i]!];}return pool.slice(0,7);}
function PracticeDive(){
 const [prompts,setPrompts]=useState<typeof BANK>([]);
 const [results,setResults]=useState<Result[]>([]);
 const [phase,setPhase]=useState<'idle'|'preview'|'answer'|'landed'|'done'>('idle');
 const [answer,setAnswer]=useState(''),[message,setMessage]=useState(''),[correction,setCorrection]=useState('');
 const [remaining,setRemaining]=useState(25);
 const deadline=useRef(0),settled=useRef(false);
 const prompt=prompts[results.length];
 const score=results.reduce((sum,result)=>sum+result.score,0);
 function nextRound(){settled.current=false;setAnswer('');setCorrection('');setMessage('');deadline.current=Date.now()+PREVIEW_MS;setRemaining(25);setPhase('preview');}
 function start(){setPrompts(sample());setResults([]);nextRound();}
 function finish(raw:string,timeout:boolean){
  if(settled.current||!prompt||phase!=='answer')return;
  const late=Date.now()>=deadline.current;
  if(late&&!timeout)return;
  const match=raw.trim()&&(!timeout||Date.now()<=deadline.current+1500)?matchAnswer(raw,prompt.answers):null;
  if(!match&&!timeout){setMessage('Not in the built-in answer bank. Try again.');setCorrection('');return;}
  if(match?.correction&&!timeout&&correction!==raw){setAnswer(match.answer);setCorrection(match.answer);setMessage('Suggested correction: '+match.answer+'. Submit again to confirm.');return;}
  const tier=match?.tier as Tier|undefined;
  settled.current=true;
  setResults(previous=>[...previous,{prompt:prompt.text??'',answer:match?.answer??'',score:tier?TIERS[tier].score:0,tier:tier?TIERS[tier].name:'Miss'}]);setPhase('landed');
 }
 useEffect(()=>{
  if(phase!=='preview'&&phase!=='answer')return;
  const tick=()=>{const left=deadline.current-Date.now();if(phase==='preview'&&left<=0){deadline.current+=ROUND_MS;setRemaining(Math.max(0,Math.ceil((deadline.current-Date.now())/1000)));setPhase('answer');}else if(phase==='answer')setRemaining(Math.max(0,Math.ceil(left/1000)));};
  const timer=window.setInterval(tick,100);return()=>window.clearInterval(timer);
 },[phase]);
 useEffect(()=>{if(phase==='answer'&&remaining===0)finish(answer,true);},[phase,remaining,answer]);
 return <div className="sl-stack">
  <p>Practice dive · {score}/700 points · {score*10} m depth</p>
  <p className="sl-help">Seven prompts. Find uncommon answers in the original built-in bank. Rarity is assigned by the bank, not measured crowd statistics. This native practice mode does not modify original daily runs.</p>
  {phase==='idle'&&<Button onClick={start}>Start practice dive</Button>}
  {(phase==='preview'||phase==='answer')&&prompt&&<><h3>Prompt {results.length+1} of 7</h3><p>{prompt.text}</p><p role="status">{phase==='preview'?'Read the prompt…':remaining+' seconds remaining'}</p><form className="sl-stack" onSubmit={event=>{event.preventDefault();finish(answer,false);}}><TextInput label="Your answer" value={answer} maxLength={256} disabled={phase!=='answer'} onChange={event=>{setAnswer(event.target.value);setCorrection('');setMessage('');}}/><Button type="submit" disabled={phase!=='answer'||!answer.trim()}>Submit answer</Button></form>{message&&<p role="status">{message}</p>}</>}
  {phase==='landed'&&<><p role="status">{results.at(-1)?.tier}: {results.at(-1)?.answer||'No answer'} · +{results.at(-1)?.score} points</p><Button onClick={()=>results.length===7?setPhase('done'):nextRound()}>{results.length===7?'View results':'Next prompt'}</Button></>}
  {phase==='done'&&<><h3>{bandFor(score)?.name??'Plankton'} — {score}/700</h3><ol>{results.map((result,i)=><li key={i}>{result.prompt}: {result.answer||'No answer'} ({result.score})</li>)}</ol><Button onClick={start}>New practice dive</Button></>}
 </div>;
}

export function OpenKrillion(){const [mode,setMode]=useState(location.pathname.startsWith('/openkrillion')?'daily':'practice');return <div className="sl-stack"><Segmented label="Dive mode" options={[{id:'daily',label:'Daily dive'},{id:'practice',label:'Practice dive'}]} value={mode} onChange={setMode}/>{mode==='daily'?<DailyOpenKrillion/>:<PracticeDive/>}</div>;}
