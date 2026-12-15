import {SettingsHelp} from './SettingsHelp';
import { useRef, useState } from 'react';
import { NativeButton, NativeInput } from '../../ui/native-controls';
import { type AccountStudyWriter, type FileBackupReview } from '../../data/account-study-writer.ts';
import { type StudySessionState } from '../../data/study-session.ts';
import { maxBackupFileBytes } from '../../data/study-file-backup.ts';

type Account=Extract<StudySessionState,{status:'account'}>;

export function FileBackupPanel({account,writer,disabled=false}:{
 account:Account;writer:AccountStudyWriter;disabled?:boolean;
}){
 const [active,setActive]=useState<{account:Account;review:FileBackupReview;name:string}|null>(null);
 const [selected,setSelected]=useState<string[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false);
 const review=active?.account===account?active.review:null;
 if(account.cloud.status!=='ready'&&account.cloud.status!=='absent')return null;
 async function inspect(file:File){
  if(disabled||pending.current)return;
  setActive(null);setSelected([]);setMessage('');
  if(file.size>maxBackupFileBytes){setMessage('Choose a JSON backup no larger than 20 MB.');return;}
  pending.current=true;setBusy(true);
  try{
   const result=writer.reviewFileBackup(await file.text(),account);
   if(result)setActive({account,review:result,name:file.name});
   else setMessage('This backup could not be reviewed safely or the account changed. No data was imported.');
  }catch{setMessage('The backup file could not be read.');}
  finally{pending.current=false;setBusy(false);}
 }
 async function restore(){
  if(!review||disabled||pending.current)return;
  const empty=review.destination==='empty';
  if(empty&&!review.full||!empty&&!selected.length)return;
  if(!window.confirm(empty?'Import this complete backup into your empty account? Only continue if the file contains your own study data.':'Recover only the selected independent private decks? Other data in the file and existing account will not be replaced. Only continue if the file contains your own study data.'))return;
  pending.current=true;setBusy(true);setMessage('');
  try{
   const result=await writer.restoreFileBackup(review,empty?[]:selected);
   setMessage(result.status==='saved'?(empty?'Backup imported into the empty account.':'Selected private decks recovered. Existing account records were retained.'):
    'message' in result?result.message:'The import could not be confirmed. Refresh the account and review the file again.');
   setActive(null);setSelected([]);
  }finally{pending.current=false;setBusy(false);}
 }
 return <section className="planner-form" aria-label="Import a study backup file">
  <div className="settings-title"><h3>Import a study backup file</h3><SettingsHelp label="Import a study backup file">Review your exported JSON file. Full import is only available to an empty account with no conflicting device work; existing accounts can recover independent decks without replacing current records.</SettingsHelp></div>
  <label>Study backup file<NativeInput type="file" accept=".json,application/json" disabled={disabled||busy} onChange={event=>{
   const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void inspect(file);
  }}/></label>
  {review&&<>
   <p>{active?.name} · {review.destination==='empty'?'Empty account':'Existing account'}</p>
   {review.subjectCount!==null&&<p>Subjects: {review.subjectCount}</p>}
   {review.deckCount!==null&&<p>Flashcard decks: {review.deckCount}</p>}
   <details><summary>Data groups in this file</summary><ul>{review.domains.map(domain=><li key={domain}>{domain}</li>)}</ul></details>
   {review.destination==='empty'?
    <><p>{review.full?'Complete backup structure detected.':'This file lacks the expected full-backup structure.'}</p>
    <NativeButton type="button" disabled={disabled||busy||!review.full} onClick={()=>void restore()}>Import into empty account</NativeButton></>:
    <fieldset disabled={disabled||busy}><legend>Independent private decks</legend>
     {review.independentDecks.length?<ul>{review.independentDecks.map(deck=><li key={deck.id}><label>
      <NativeInput type="checkbox" checked={selected.includes(deck.id)} onChange={event=>{
       const checked=event.currentTarget.checked;
       setSelected(previous=>checked?[...previous,deck.id]:previous.filter(id=>id!==deck.id));
      }}/>{deck.topic}</label></li>)}</ul>:<p>No independent decks can safely be recovered from this file.</p>}
     <NativeButton type="button" disabled={!selected.length} onClick={()=>void restore()}>Recover selected file decks</NativeButton>
    </fieldset>}
   <NativeButton type="button" disabled={busy} onClick={()=>{setActive(null);setSelected([]);}}>Close file review</NativeButton>
  </>}
  {active&&!review&&<p role="status">Account data changed. Choose the file again to review the current account.</p>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
