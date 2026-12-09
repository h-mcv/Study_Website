import { useState } from 'react';
import { Button,Checkbox,Segmented } from '../../ui/controls';
import { DailyOpenKrillion } from './DailyOpenKrillion';
import { changeDiveSetting,diveRecords,diveStats,readDiveSettings,type DiveMode,type DiveSettings } from './krillion-model';
import { etDate } from '../../../../openkrillion/rules.js';

function stored(key:string):unknown{
 const raw=localStorage.getItem(key);
 return raw===null?null:JSON.parse(raw);
}
function initialSettings(){try{return readDiveSettings(stored('ok:settings'));}catch{return readDiveSettings(null);}}
function initialHistory(){try{return stored('ok:history');}catch{return null;}}
export function OpenKrillion({initialMode='practice'}:{initialMode?:DiveMode}={}){
 const [mode,setMode]=useState<DiveMode>(initialMode),[settings,setSettings]=useState(initialSettings),[history,setHistory]=useState<unknown>(initialHistory),[message,setMessage]=useState('');
 const records=diveRecords(history),stats=diveStats(records,etDate());
 function refreshHistory(){try{setHistory(stored('ok:history'));}catch{setMessage('The existing game logbook could not be read.');}}
 function setting(key:keyof DiveSettings,enabled:boolean){
  try{const next=changeDiveSetting(stored('ok:settings'),key,enabled);localStorage.setItem('ok:settings',JSON.stringify(next));setSettings(readDiveSettings(next));setMessage('');}
  catch(error){setMessage(error instanceof Error?error.message:'Game settings could not be saved.');}
 }
 function exportHistory(){
  try{
   const raw=stored('ok:history');
   if(raw!==null&&(!raw||typeof raw!=='object'||Array.isArray(raw)))throw Error('Existing game history cannot be safely exported.');
   const url=URL.createObjectURL(new Blob([JSON.stringify(raw??{},null,2)],{type:'application/json'}));
   const link=document.createElement('a');link.href=url;link.download='openkrillion-history.json';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){setMessage(error instanceof Error?error.message:'Game history could not be exported.');}
 }
 return <div className="sl-stack">
  <Segmented label="Dive mode" options={[{id:'practice',label:'Practice'},{id:'daily',label:'Daily dive'}]} value={mode} onChange={value=>{if(value==='practice'||value==='daily')setMode(value);}}/>
  <DailyOpenKrillion key={mode} mode={mode} settings={settings} onHistoryChange={refreshHistory}/>
  <details className="sl-card"><summary>Game settings</summary><div className="sl-stack">
   <Checkbox label="Preview answer corrections" checked={settings.corrections} onChange={value=>setting('corrections',value)}/>
   <Checkbox label="Clear rejected entries" checked={settings.clearRejected} onChange={value=>setting('clearRejected',value)}/>
   <Checkbox label="Include original game link when sharing" checked={settings.shareLink} onChange={value=>setting('shareLink',value)}/>
  </div></details>
  <details className="sl-card" onToggle={event=>{if(event.currentTarget.open)refreshHistory();}}><summary>Dive logbook</summary><div className="sl-stack">
   <p>{stats.played} daily dives · Current streak {stats.streak} · Best streak {stats.bestStreak} · Average {stats.average} · Best score {stats.best}</p>
   {!records.length&&<p>No completed dives are recorded on this browser.</p>}
   {records.slice(0,100).map(row=><p key={row.id}>{row.date} · {row.mode==='daily'?'Daily':'Practice'} #{row.dayNumber} · {row.score}/700</p>)}
   {records.length>100&&<p>Showing the latest 100 recorded dives. Export includes the original complete logbook.</p>}
   <Button variant="outline" onClick={exportHistory}>Export game history</Button>
  </div></details>
  {message&&<p role="status">{message}</p>}
 </div>;
}
