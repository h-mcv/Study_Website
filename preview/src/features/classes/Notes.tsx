import {NativeButton} from '../../ui/native-controls';
import {useEffect,useRef,useState} from 'react';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {downloadStudyBackup} from '../account/download-study-backup';
import type {ClassRecord} from './class-records';
import {lookupNotebookNote} from './notebook-blocks';
import type {NoteCommand,NotePageFields} from './note-commands';
import {notebookType,noteTypes,noteTypeDetails,type NotebookType} from './notebook-type';
import {NotebookWorkspace} from './NotebookWorkspace';
import type {NotebookMathsHandoff} from './NotebookOutput';
import './notebook.css';

export type NoteSave=(command:NoteCommand)=>Promise<boolean>;
export type NotebookNote=ClassRecord['notes'][number];
export type NotebookSection=ClassRecord['sections'][number];

function initialPage(note:NotebookNote,raw:unknown):NotePageFields{
 return {title:isRecord(raw)&&typeof raw.title==='string'?raw.title:note.title,html:note.html,marginHtml:note.marginHtml,pageStyle:note.pageStyle,marginEnabled:note.marginEnabled};
}
function dateLabel(value:number){
 if(!value)return 'Just created';
 return new Date(value).toLocaleDateString(undefined,{day:'numeric',month:'short'});
}
export function Notes({subject,save,mathsHandoff,onPendingChange,snapshot}:{subject:ClassRecord;save?:NoteSave;mathsHandoff?:NotebookMathsHandoff;onPendingChange?:(pending:boolean)=>void;snapshot?:LegacyStudySnapshot}){
 const [sectionId,setSectionId]=useState(''),[selected,setSelected]=useState(''),[busy,setBusy]=useState(false),[workspacePending,setWorkspacePending]=useState(false),[message,setMessage]=useState('');
 const pending=busy||workspacePending;
 const openTrigger=useRef<HTMLButtonElement|null>(null);
 const generation=useRef(0);
 useEffect(()=>()=>{generation.current++;},[]);
 useEffect(()=>{onPendingChange?.(pending);return ()=>onPendingChange?.(false);},[pending,onPendingChange]);
 useEffect(()=>{
  if(!pending)return;
  function guard(event:BeforeUnloadEvent){event.preventDefault();event.returnValue='';}
  window.addEventListener('beforeunload',guard);
  return ()=>window.removeEventListener('beforeunload',guard);
 },[pending]);
 const rawSections=Array.isArray(snapshot?.subjectNoteSections)?snapshot.subjectNoteSections.filter(isRecord):[];
 const rawNotes=Array.isArray(snapshot?.subjectNotes)?snapshot.subjectNotes.filter(isRecord):[];
 const orderById=new Map(rawSections.map(row=>[row.id,typeof row.order==='number'?row.order:0]));
 const datesById=new Map(rawNotes.map(row=>[row.id,typeof row.updatedAt==='number'&&row.updatedAt||typeof row.createdAt==='number'&&row.createdAt||0]));
 const blockCountById=new Map(rawNotes.map(row=>[row.id,Array.isArray(row.blocks)?row.blocks.length:0]));
 const sections=[...subject.sections].sort((a,b)=>(orderById.get(a.id)??0)-(orderById.get(b.id)??0));
 const notes=[...subject.notes].sort((a,b)=>(datesById.get(b.id)??b.updatedAt??0)-(datesById.get(a.id)??a.updatedAt??0));
 const section=sections.find(row=>row.id===sectionId)??sections[0]??{id:'',name:'General'};
 const visibleNotes=notes.filter(note=>note.sectionId===section.id);
 const note=notes.find(row=>row.id===selected);
 const rawNote=note?lookupNotebookNote(snapshot,subject.id,note.id):null;
 async function apply(command:NoteCommand){
  if(!save||busy)return false;
  const attempt=generation.current;
  setBusy(true);setMessage('');
  try{
   if(await save(command))return attempt===generation.current;
  }catch{ /* The current data must be reviewed before retrying. */ }
  finally{if(attempt===generation.current)setBusy(false);}
  if(attempt===generation.current)setMessage('Save could not be confirmed. Review the current notebook before retrying.');
  return false;
 }
 async function create(type:NotebookType,target:string){
  const id=crypto.randomUUID(),destination=target||crypto.randomUUID(),title=noteTypeDetails(type)[3];
  const identity={id,subjectId:subject.id,sectionId:destination,title,...(!target?{defaultSectionId:destination}:{})};
  const command:NoteCommand=type==='document'?{...identity,kind:'add-note',text:''}:{...identity,kind:'add-board',noteType:type};
  if(await apply(command)){setSectionId(destination);setSelected(id);}
 }
 async function addSection(){
  const name=window.prompt('New section name:')?.trim().slice(0,70);
  if(!name)return;
  const id=crypto.randomUUID();
  if(await apply({kind:'add-section',id,name,subjectId:subject.id}))setSectionId(id);
 }
 async function sectionMenu(row:NotebookSection){
  const choice=window.prompt('Section: '+row.name+'\nType R to rename or D to delete:','R')?.toLowerCase();
  if(choice==='r'){
   const name=window.prompt('Rename section:',row.name)?.trim().slice(0,70);
   if(name)await apply({kind:'rename-section',subjectId:subject.id,id:row.id,name,expectedName:row.name});
  }else if(choice==='d'){
   const destination=sections.find(other=>other.id!==row.id);
   if(!destination){setMessage('A subject must keep at least one notes section.');return;}
   if(window.confirm('Delete the section “'+row.name+'”? Its notes will be moved to another section.')&&await apply({kind:'remove-section',subjectId:subject.id,id:row.id,expectedName:row.name,targetId:destination.id,confirmed:true})&&section.id===row.id)setSectionId(destination.id);
  }
 }
 function close(){
  setSelected('');
  requestAnimationFrame(()=>openTrigger.current?.focus());
 }
 if(note&&notebookType(note.type))return <NotebookWorkspace key={note.id+':'+note.type} note={note} page={initialPage(note,rawNote)} rawNote={rawNote} notes={notes} sections={sections} subject={subject} snapshot={snapshot}
  busy={busy} message={message} apply={save?apply:undefined} onPendingChange={setWorkspacePending} close={close} select={setSelected} create={type=>create(type,note.sectionId)} mathsHandoff={mathsHandoff}/>;
 return <div className="notes-hub">
  <aside className="notes-hub-side">
   <div className="notes-hub-side-head"><strong>Notebook sections</strong><NativeButton unstyled type="button" className="button ghost icon" title="Add section" aria-label="Add section" disabled={!save||pending} onClick={()=>void addSection()}>＋</NativeButton></div>
   <div className="notes-section-list">{(sections.length?sections:[section]).map(row=><div className="notes-section-row" key={row.id}><NativeButton unstyled type="button" className={'notes-section-pick'+(row.id===section.id?' active':'')} aria-pressed={row.id===section.id} disabled={pending} onClick={()=>setSectionId(row.id)}>▸ {row.name} <span className="notes-section-count">{notes.filter(item=>item.sectionId===row.id).length}</span></NativeButton>{row.id&&<NativeButton unstyled type="button" className="notes-icon-button" title="Rename or delete section" aria-label={'Rename or delete '+row.name} disabled={!save||pending} onClick={()=>void sectionMenu(row)}>···</NativeButton>}</div>)}</div>
   <p className="small notes-section-help">Group notes by chapter, topic or unit.</p>
  </aside>
  <section className="notes-hub-main">
   <div className="notes-list-head"><div><h2>{section.name}</h2><span className="small">{visibleNotes.length} {visibleNotes.length===1?'note':'notes'} in {subject.name}</span></div></div>
   <div className="notes-create-row">{noteTypes.map(([type,,label])=><NativeButton unstyled type="button" className={'button'+(type==='document'?' primary':'')} key={type} disabled={!save||pending} onClick={event=>{openTrigger.current=event.currentTarget;void create(type,section.id);}}>＋ {label}</NativeButton>)}</div>
   {message&&<p role="status">{message}</p>}
   <div className="notes-list">{visibleNotes.map(row=>{
    const [,icon,label]=noteTypeDetails(row.type);
    const blocks=blockCountById.get(row.id)??0;
    return <NativeButton unstyled type="button" className="notes-list-card" key={row.id} disabled={pending} ref={element=>{if(element&&row.id===openTrigger.current?.dataset.note)openTrigger.current=element;}} data-note={row.id} onClick={event=>{openTrigger.current=event.currentTarget;setSelected(row.id);}}>
     <span className="notes-card-type">{icon} {label}</span><strong>{row.title}</strong><span className="notes-card-meta"><span>Edited {dateLabel(datesById.get(row.id)??row.updatedAt??0)}</span><span>·</span><span>{row.type==='whiteboard'||row.type==='maths'?blocks+' text box'+(blocks===1?'':'es'):'Document'}</span></span>
    </NativeButton>;
   })}{visibleNotes.length===0&&<div className="card section notes-note-empty"><p className="empty">No notes in this section yet. Create a document, whiteboard or maths page to get started.</p></div>}</div>
   {note&&rawNote&&!notebookType(note.type)&&<div className="card section"><p>This saved note type could not be opened safely. Its original content is preserved.</p><NativeButton unstyled type="button" className="button" onClick={()=>downloadStudyBackup(JSON.stringify(rawNote,null,2),'study-note-original.json')}>Export original note</NativeButton></div>}
  </section>
 </div>;
}
