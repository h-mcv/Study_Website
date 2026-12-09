import { useState, type FormEvent } from 'react';
import { NativeButton, NativeTextArea } from '../../ui/native-controls';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot';
import { type AccountStudyWriter } from '../../data/account-study-writer';
import { setupSubjects } from './account-setup';

export function AccountSetup({snapshot,revision,writer,onSaved}:{snapshot:LegacyStudySnapshot;revision:string;writer:AccountStudyWriter;onSaved:()=>void}){
 const [names,setNames]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 if(snapshot.settings.onboarded===true||snapshot.subjects!==undefined&&(!Array.isArray(snapshot.subjects)||snapshot.subjects.length))return null;
 async function submit(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   if(busy)return;
   setBusy(true);setMessage('');
   try{
    const result=await writer.commit(revision,current=>setupSubjects(current,names.split(/\\r?\\n/).map(name=>name.trim()).filter(Boolean)));
    if(result.status==='saved')onSaved();
    else setMessage('message' in result?result.message:'Setup could not be confirmed. Refresh account data before trying again.');
   }finally{setBusy(false);}
 }
 return <section className="planner-form" aria-label="Set up your study subjects"><h3>Set up your study subjects</h3>
   <p>Add the subjects you study, one per line. You can add further subjects and classes in the planner.</p>
   <form onSubmit={submit}><label>Subject names<NativeTextArea value={names} onChange={event=>setNames(event.currentTarget.value)} rows={6} maxLength={4800} required disabled={busy}/></label>
   <NativeButton type="submit" disabled={busy||!names.trim()}>Save study subjects</NativeButton></form>
   {message&&<p role="status">{message}</p>}
 </section>;
}
