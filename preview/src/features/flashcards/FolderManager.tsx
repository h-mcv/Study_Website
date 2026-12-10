import {useEffect,useRef,useState} from 'react';
import {Button,SelectField,TextInput} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {applyFolderCommand,folderSubjects,readFolders,type FolderCommand} from './folder-commands.ts';
import {readLegacyFlashcardLibrary} from './legacy-library.ts';
import type {SaveAccountChange} from './AccountFlashcardEditor.tsx';
export function FolderManager({snapshot,revision,save}:{snapshot:LegacyStudySnapshot;revision:string;save:SaveAccountChange}){
 const folders=readFolders(snapshot),subjects=folderSubjects(snapshot),library=readLegacyFlashcardLibrary(snapshot);
 const [subject,setSubject]=useState(''),[name,setName]=useState(''),[editing,setEditing]=useState(''),[deckId,setDeckId]=useState(''),[target,setTarget]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false);
 const selectedSubject=subjects.some(row=>row.id===subject)?subject:subjects[0]?.id??'';
 const decks=library.status==='ready'?library.decks.flatMap(row=>row.status==='identified'&&row.raw.subjectId===selectedSubject?[{id:row.raw.id,topic:String(row.raw.topic??'Untitled deck')}]:[]):[];
 const choices=folders?.filter(row=>row.subjectId===selectedSubject)??[];
 const selectedDeck=decks.some(row=>row.id===deckId)?deckId:'';
 const memberships=folders?.filter(row=>row.deckIds.includes(selectedDeck))??[];
 useEffect(()=>{setTarget(memberships.length===1&&memberships[0]?.subjectId===selectedSubject?memberships[0].id:'');},[selectedDeck,selectedSubject,JSON.stringify(memberships.map(row=>row.id))]);
 async function commit(command:FolderCommand,success:string){
  if(pending.current)return false;pending.current=true;setBusy(true);setMessage('');
  try{const result=await save(revision,current=>applyFolderCommand(current,command));setMessage(result?success:'Save not confirmed. Review the account status.');return result;}
  catch{setMessage('Folder change could not be saved.');return false;}finally{pending.current=false;setBusy(false);}
 }
 if(!folders)return <p role="status">Saved folders need recovery before editing. Existing records have been retained.</p>;
 return <details className="sl-card sl-stack"><summary>Organise flashcard folders</summary><p>Folders organise existing decks without changing cards or review history. Removing a folder does not delete decks.</p>
 <SelectField label="Folder subject" options={subjects.map(row=>({id:row.id,label:row.name}))} value={selectedSubject} disabled={busy} onChange={value=>{setSubject(value);setEditing('');setName('');setDeckId('');}}/>
 {choices.map(row=><div key={row.id} className="sl-row"><strong>{row.name} · {row.deckIds.length} decks</strong><Button variant="outline" disabled={busy} onClick={()=>{setEditing(row.id);setName(row.name);}}>Rename folder {row.name}</Button><Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Remove this folder? Its decks and cards will remain.'))void commit({kind:'delete-folder',id:row.id},'Folder removed; decks retained.');}}>Remove folder {row.name}</Button></div>)}
 <TextInput label={editing?'Rename folder':'New folder name'} value={name} onChange={event=>setName(event.target.value)} maxLength={120} disabled={busy}/>
 <div className="sl-row"><Button disabled={busy||!selectedSubject||!name.trim()} onClick={async()=>{if(await commit({kind:'save-folder',subjectId:selectedSubject,name,...(editing?{id:editing}:{})},'Folder saved.')){setName('');setEditing('');}}}>{editing?'Save folder name':'Create folder'}</Button>{editing&&<Button variant="outline" disabled={busy} onClick={()=>{setEditing('');setName('');}}>Cancel rename</Button>}</div>
 <SelectField label="Deck to organise" options={[{id:'',label:'Choose a deck'},...decks.map(row=>({id:row.id,label:row.topic}))]} value={selectedDeck} onChange={setDeckId} disabled={busy}/>
 {selectedDeck&&<><SelectField label="Move deck to folder" options={[{id:'',label:'No folder'},...choices.map(row=>({id:row.id,label:row.name}))]} value={target} disabled={busy} onChange={setTarget}/>{memberships.length>1&&<p role="status">This deck is in multiple folders. Confirm a single destination to resolve its membership.</p>}<Button disabled={busy||!!target&&!choices.some(row=>row.id===target)} onClick={()=>void commit({kind:'assign-folder',deckId:selectedDeck,folderId:target},'Deck folder updated.')}>Save deck folder</Button></>}
 {message&&<p role="status">{message}</p>}</details>;
}
