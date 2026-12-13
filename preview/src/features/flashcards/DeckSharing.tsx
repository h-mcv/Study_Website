import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {inspectCommunitySnapshot, type PublicDeckDraft} from './community-model';
import {folderSubjects} from './folder-commands';
import type {CommunityDeckSnapshot} from './community-model';

export type SharedDeck = {topic:string; snapshot:CommunityDeckSnapshot; count:number};
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function createDeckShareCode() {
  const values=crypto.getRandomValues(new Uint8Array(6));
  return [...values].map(value=>alphabet[value & 31]).join('');
}
export function normalizeDeckShareCode(value:string) {
  const code=value.trim().toUpperCase();
  return code.length===6&&[...code].every(character=>alphabet.includes(character))?code:null;
}
export function readSharedDeck(value:unknown):SharedDeck|null {
  if(!isRecord(value)||typeof value.topic!=='string'||!value.topic.trim()||value.topic.length>120)return null;
  const inspection=inspectCommunitySnapshot(value.deck_snapshot);
  return inspection?.snapshot?{topic:value.topic.trim(),snapshot:inspection.snapshot,count:inspection.total}:null;
}
export function ShareDeck({draft,create,onPendingChange}:{
  draft:PublicDeckDraft|null;create:(draft:PublicDeckDraft, signal:AbortSignal)=>Promise<string|null>;
  onPendingChange:(pending:boolean)=>void;
}){
 const [code,setCode]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();onPendingChange(false);},[onPendingChange]);
 async function share(){
  if(!draft||pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);onPendingChange(true);setMessage('');
  try{
   const created=await create(draft,controller.signal);
   if(controller.signal.aborted)return;
   if(created)setCode(created);
   else setMessage('The share code could not be confirmed.');
  }catch{if(!controller.signal.aborted)setMessage('The share code could not be confirmed.');}
  finally{if(!controller.signal.aborted){pending.current=null;setBusy(false);onPendingChange(false);}}
 }
 if(!draft)return <p role="status">This deck contains cards that cannot be safely included in a share code.</p>;
 return code?<label className="field">Share this code with a classmate<NativeInput value={code} readOnly onFocus={event=>event.currentTarget.select()}/></label>
  :<><p>{draft.deck.topic} · {draft.deck.count} {draft.deck.count===1?'card':'cards'}</p>
   <p>Anyone signed in with the code can copy these cards and see the name from your account.</p>
   <NativeButton type="button" className="button primary" disabled={busy} onClick={()=>void share()}>Create share code</NativeButton>
   {message&&<p role="status">{message}</p>}</>;
}
export function ImportSharedDeck({snapshot,load,save,onPendingChange,subjectId}:{
 snapshot:LegacyStudySnapshot;load:(code:string,signal:AbortSignal)=>Promise<SharedDeck|null>;
 save:(deck:SharedDeck,title:string,subjectId:string)=>Promise<boolean>;onPendingChange:(pending:boolean)=>void;
 subjectId:string;
}){
 const subjects=folderSubjects(snapshot),[code,setCode]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [selected,setSelected]=useState(subjects.find(subject=>subject.id===subjectId)?.id??subjects[0]?.id??'');
 const [deck,setDeck]=useState<SharedDeck|null>(null),[title,setTitle]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();onPendingChange(false);},[onPendingChange]);
 async function lookup(){
  const valid=normalizeDeckShareCode(code);
  if(!valid||pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);onPendingChange(true);setMessage('');
  try{const found=await load(valid,controller.signal);if(controller.signal.aborted)return;if(found){setDeck(found);setTitle(found.topic);}else setMessage('No readable shared set was found with this code.');}
  catch{if(!controller.signal.aborted)setMessage('Could not load this shared set.');}
  finally{if(!controller.signal.aborted){pending.current=null;setBusy(false);onPendingChange(false);}}
 }
 return <form onSubmit={event=>{event.preventDefault();if(!deck)void lookup();}} className="sl-stack">
  {!deck?<><label className="field">Enter the 6-character share code<NativeInput maxLength={6} autoComplete="off" spellCheck={false} value={code} disabled={busy} onChange={event=>setCode(event.currentTarget.value.toUpperCase())}/></label>
   <NativeButton type="submit" className="button primary" disabled={busy||!normalizeDeckShareCode(code)}>Find shared set</NativeButton></>:<>
   <p>{deck.count} cards will be copied into a private deck.</p>
   <label className="field">Subject<NativeSelect value={selected} disabled={busy} onChange={event=>setSelected(event.currentTarget.value)}>{subjects.map(subject=><option key={subject.id} value={subject.id}>{subject.name}</option>)}</NativeSelect></label>
   <label className="field">Deck name<NativeInput value={title} disabled={busy} maxLength={120} onChange={event=>setTitle(event.currentTarget.value)}/></label>
   <NativeButton type="button" className="button primary" disabled={busy||!selected||!title.trim()} onClick={async()=>{
    setBusy(true);setMessage('');
    try{if(await save(deck,title,selected)){setDeck(null);setCode('');setMessage('Private deck imported.');}
     else setMessage('Import was not confirmed. Check your account and deck name before retrying.');}
    finally{setBusy(false);}
   }}>Import shared set</NativeButton>
   <NativeButton type="button" className="button ghost" disabled={busy} onClick={()=>setDeck(null)}>Back</NativeButton></>}
  {message&&<p role="status">{message}</p>}
 </form>;
}
