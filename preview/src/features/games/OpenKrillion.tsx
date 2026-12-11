import { useEffect,useRef,useState } from 'react';
import { Button,Checkbox,Segmented,TextArea } from '../../ui/controls';
import { DailyOpenKrillion } from './DailyOpenKrillion';
import { useDiveSound } from './DivePresentation';
import { changeDiveSetting,changeDiveBuddy,changeDivePresentation,readDivePresentation,appendDiveFeedback,type DivePresentationSettings,diveBuddies,readDiveBuddy,diveRecords,diveStats,readDiveSettings,type DiveBuddy,type DiveMode,type DiveSettings } from './krillion-model';
import { etDate } from './krillion-rules';
import {variant} from '../../site';
import {diveStoragePrefix,diveStorageKey,hasUnscopedPreviewDives} from './krillion-storage';
const prefix=diveStoragePrefix(window.location.origin,variant);
const keyFor=(name:string)=>diveStorageKey(prefix,name);

function stored(key:string):unknown{
 const raw=localStorage.getItem(key);
 return raw===null?null:JSON.parse(raw);
}
function initialSettings(){try{return readDiveSettings(stored(keyFor('settings')));}catch{return readDiveSettings(null);}}
function initialHistory(){try{return stored(keyFor('history'));}catch{return null;}}
export function OpenKrillion({initialMode='practice'}:{initialMode?:DiveMode}={}){
 const [mode,setMode]=useState<DiveMode>(initialMode),[settings,setSettings]=useState(initialSettings),[history,setHistory]=useState<unknown>(initialHistory),[message,setMessage]=useState(''),[presentation,setPresentation]=useState<unknown>(()=>{try{return stored(keyFor('settings'));}catch{return null;}});
 const records=diveRecords(history),stats=diveStats(records,etDate());
 const visual=readDivePresentation(presentation),sound=useDiveSound(visual.muted),buddy=readDiveBuddy(presentation,stats.bestStreak);
 const root=useRef<HTMLDivElement>(null),[fullscreen,setFullscreen]=useState(false),[suggestion,setSuggestion]=useState(''),[rating,setRating]=useState('');
 useEffect(()=>{const changed=()=>setFullscreen(document.fullscreenElement===root.current);document.addEventListener('fullscreenchange',changed);return()=>document.removeEventListener('fullscreenchange',changed);},[]);
 function visualSetting(key:keyof DivePresentationSettings,enabled:boolean){try{const next=changeDivePresentation(stored(keyFor('settings')),key,enabled);localStorage.setItem(keyFor('settings'),JSON.stringify(next));setPresentation(next);setMessage('');}catch(error){setMessage(error instanceof Error?error.message:'Setting could not be saved.');}}
 function feedback(kind:'rating'|'suggestion',text:string){try{const next=appendDiveFeedback(stored(keyFor('local-feedback')),kind,text,etDate());localStorage.setItem(keyFor('local-feedback'),JSON.stringify(next));setMessage('Feedback saved on this browser only.');if(kind==='rating')setRating(text);else setSuggestion('');}catch(error){setMessage(error instanceof Error?error.message:'Feedback could not be saved.');}}
 async function toggleFullscreen(){try{if(document.fullscreenElement===root.current)await document.exitFullscreen();else if(root.current?.requestFullscreen)await root.current.requestFullscreen();else throw Error('Fullscreen is unavailable on this device.');}catch{setMessage('Fullscreen is unavailable on this device.');}}
 function refreshHistory(){try{setHistory(stored(keyFor('history')));}catch{setMessage('The existing game logbook could not be read.');}}
 function setting(key:keyof DiveSettings,enabled:boolean){
  try{const next=changeDiveSetting(stored(keyFor('settings')),key,enabled);localStorage.setItem(keyFor('settings'),JSON.stringify(next));setSettings(readDiveSettings(next));setPresentation(next);setMessage('');}
  catch(error){setMessage(error instanceof Error?error.message:'Game settings could not be saved.');}
 }
 function selectBuddy(id:DiveBuddy){
  try{const next=changeDiveBuddy(stored(keyFor('settings')),id,diveStats(diveRecords(stored(keyFor('history'))),etDate()).bestStreak);localStorage.setItem(keyFor('settings'),JSON.stringify(next));setPresentation(next);setMessage('Dive buddy selected.');}
  catch(error){setMessage(error instanceof Error?error.message:'Buddy could not be saved.');}
 }
 function exportHistory(){
  try{
   const raw=stored(keyFor('history'));
   if(raw!==null&&(!raw||typeof raw!=='object'||Array.isArray(raw)))throw Error('Existing game history cannot be safely exported.');
   const url=URL.createObjectURL(new Blob([JSON.stringify(raw??{},null,2)],{type:'application/json'}));
   const link=document.createElement('a');link.href=url;link.download='openkrillion-history.json';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){setMessage(error instanceof Error?error.message:'Game history could not be exported.');}
 }
 return <div ref={root} className="sl-stack" style={fullscreen?{overflow:'auto',background:'var(--sl-surface, white)',padding:16}:undefined}>
  <Segmented label="Dive mode" options={[{id:'practice',label:'Practice'},{id:'daily',label:'Daily dive'}]} value={mode} onChange={value=>{if(value==='practice'||value==='daily')setMode(value);}}/>
  <div className="sl-row"><Button size="sm" variant="outline" onClick={()=>visualSetting('muted',!visual.muted)}>{visual.muted?'Turn sound on':'Mute sound'}</Button><Button size="sm" variant="outline" onClick={()=>void toggleFullscreen()}>{fullscreen?'Exit fullscreen':'Fullscreen'}</Button></div>
  {hasUnscopedPreviewDives(localStorage,prefix)&&<p className="sl-help">Older unscoped preview game data is retained in this browser, but is not automatically copied into this brand’s isolated preview. The canonical student sites continue to use their original game storage.</p>}
  <DailyOpenKrillion key={mode} mode={mode} settings={settings} onHistoryChange={refreshHistory} presentation={visual} buddy={buddy} sound={sound}/>
  <details className="sl-card"><summary>How to play</summary><p>Answer seven prompts, each with a three-second preview and a 25-second answer window. Uncommon accepted answers earn more points and take your buddy deeper. Rejected answers can be retried before the clock runs out. Daily games share a deterministic question set; practice is random. The rarity tiers are assigned by the built-in question bank, not live player statistics.</p></details>
  <details className="sl-card"><summary>Game settings</summary><div className="sl-stack">
   <Checkbox label="Reduced animation / low power" checked={visual.lowPower} onChange={value=>visualSetting('lowPower',value)}/>
   <Checkbox label="Colourblind-friendly indicators" checked={visual.colorblind} onChange={value=>visualSetting('colorblind',value)}/>
   <Checkbox label="Preview answer corrections" checked={settings.corrections} onChange={value=>setting('corrections',value)}/>
   <Checkbox label="Clear rejected entries" checked={settings.clearRejected} onChange={value=>setting('clearRejected',value)}/>
   <Checkbox label="Include StudyLC or StudyJC game link when sharing" checked={settings.shareLink} onChange={value=>setting('shareLink',value)}/>
  </div></details>
  <details className="sl-card"><summary>Dive buddies</summary><div className="sl-stack"><p>Best daily streak: {stats.bestStreak} days. Selected: {diveBuddies.find(b=>b.id===readDiveBuddy(presentation,stats.bestStreak))?.name}.</p>{diveBuddies.map(b=><Button key={b.id} variant="outline" disabled={stats.bestStreak<b.streak} aria-pressed={readDiveBuddy(presentation,stats.bestStreak)===b.id} onClick={()=>selectBuddy(b.id)}>{b.name}{b.streak?' · '+b.streak+' day streak':''}</Button>)}</div></details>
  <details className="sl-card" onToggle={event=>{if(event.currentTarget.open)refreshHistory();}}><summary>Dive logbook</summary><div className="sl-stack">
   <p>{stats.played} daily dives · Current streak {stats.streak} · Best streak {stats.bestStreak} · Average {stats.average} · Best score {stats.best}</p>
   {!records.length&&<p>No completed dives are recorded on this browser.</p>}
   {records.slice(0,100).map(row=><p key={row.id}>{row.date} · {row.mode==='daily'?'Daily':'Practice'} #{row.dayNumber} · {row.score}/700</p>)}
   {records.length>100&&<p>Showing the latest 100 recorded dives. Export includes the original complete logbook.</p>}
   <Button variant="outline" onClick={exportHistory}>Export game history</Button>
  </div></details>
  <details className="sl-card"><summary>Game feedback</summary><div className="sl-stack"><p>Feedback is kept locally on this browser; it is not sent to a server.</p><Segmented label="Rate this game" value={rating} options={['1','2','3','4','5'].map(id=>({id,label:id}))} onChange={value=>feedback('rating',value)}/><TextArea label="Suggest a question or improvement" value={suggestion} maxLength={1000} rows={3} onChange={e=>setSuggestion(e.target.value)}/><Button variant="outline" disabled={!suggestion.trim()} onClick={()=>feedback('suggestion',suggestion)}>Save local feedback</Button></div></details>
  {message&&<p role="status">{message}</p>}
 </div>;
}
