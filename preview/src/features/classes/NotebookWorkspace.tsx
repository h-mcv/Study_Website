import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {downloadStudyBackup} from '../account/download-study-backup';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import type {ClassRecord} from './class-records';
import {NotebookDocument} from './NotebookDocument';
import {NotebookBoardWorkspace} from './NotebookBoardWorkspace';
import {useNotebookPrint,type NotebookMathsHandoff} from './NotebookOutput';
import {notebookType,noteTypeDetails,noteTypes,type NotebookType} from './notebook-type';
import type {NotePageChanges,NotePageFields} from './note-commands';
import {editableNoteHtml} from './rich-note';
import type {NotebookNote,NotebookSection,NoteSave} from './Notes';

const fields=['title','html','marginHtml','pageStyle','marginEnabled'] as const;
function changesBetween(expected:NotePageFields,value:NotePageFields):NotePageChanges{
 function field<K extends keyof NotePageFields>(key:K){
  return expected[key]===value[key]?undefined:{expected:expected[key],value:value[key]};
 }
 const title=field('title'),html=field('html'),marginHtml=field('marginHtml'),pageStyle=field('pageStyle'),marginEnabled=field('marginEnabled');
 return {...(title?{title}:{}),...(html?{html}:{}),...(marginHtml?{marginHtml}:{}),...(pageStyle?{pageStyle}:{}),...(marginEnabled?{marginEnabled}:{})};
}
function hasChanges(expected:NotePageFields,actual:NotePageFields){
 return fields.some(field=>expected[field]!==actual[field]);
}

export function NotebookWorkspace({note,page,rawNote,notes,sections,subject,snapshot,busy,message,apply,onPendingChange,close,select,create,mathsHandoff}:{
 note:NotebookNote;page:NotePageFields;rawNote:unknown;notes:NotebookNote[];sections:NotebookSection[];subject:ClassRecord;snapshot:LegacyStudySnapshot|undefined;
 busy:boolean;message:string;apply:NoteSave|undefined;onPendingChange:(pending:boolean)=>void;close:()=>void;select:(id:string)=>void;create:(type:NotebookType)=>Promise<void>;mathsHandoff:NotebookMathsHandoff|undefined;
}){
 const saved=useRef(page),local=useRef(page),write=useRef(apply),saving=useRef(false),failed=useRef(false);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null),version=useRef(0);
 const [draft,setDraft]=useState(page),[formStatus,setFormStatus]=useState(''),[collapsed,setCollapsed]=useState(false),[boardPending,setBoardPending]=useState(false),[lost,setLost]=useState(false);
 const source=useRef<HTMLDivElement>(null),printNote=useNotebookPrint();
 const [sidebar,setSidebar]=useState<HTMLElement|null>(null);
 const dirty=hasChanges(saved.current,draft);
 useEffect(()=>{write.current=apply;},[apply]);
 useEffect(()=>{
  if(!saving.current&&!hasChanges(saved.current,local.current)&&hasChanges(saved.current,page)){
   saved.current=page;local.current=page;setDraft(page);
  }
 },[page]);
 useEffect(()=>{
  onPendingChange(dirty||boardPending||busy);
  return ()=>onPendingChange(false);
 },[dirty,boardPending,busy,onPendingChange]);
 useEffect(()=>{
  const body=document.body,alreadyOpen=body.classList.contains('notes-workspace-open');
  body.classList.add('notes-workspace-open');
  const visibility=()=>{if(document.hidden)void flush();};
  document.addEventListener('visibilitychange',visibility);
  return ()=>{
   version.current++;if(timer.current!==null)clearTimeout(timer.current);
   document.removeEventListener('visibilitychange',visibility);
   if(!alreadyOpen)body.classList.remove('notes-workspace-open');
  };
 },[]);
 async function flush(){
  if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}
  const send=write.current;
  if(saving.current||failed.current)return false;
  const next=local.current,changes=changesBetween(saved.current,next);
  if(!Object.keys(changes).length)return true;
  if(!send||changes.html&&!editableNoteHtml(changes.html.value)||changes.marginHtml&&!editableNoteHtml(changes.marginHtml.value)){
   setFormStatus('Undo unsupported formatting before closing this note.');
   return false;
  }
  const attempt=version.current;
  saving.current=true;
  const confirmed=await send({kind:'edit-page',subjectId:subject.id,id:note.id,changes});
  if(attempt!==version.current)return false;
  saving.current=false;
  if(!confirmed){failed.current=true;setLost(true);return false;}
  saved.current=next;
  setDraft({...local.current});
  if(hasChanges(next,local.current))timer.current=setTimeout(()=>void flush(),750);
  else setFormStatus('');
  return !hasChanges(next,local.current);
 }
 function change<K extends keyof NotePageFields>(field:K,value:NotePageFields[K]){
  if(!apply||failed.current)return;
  local.current={...local.current,[field]:value};
  setDraft(local.current);
  if(timer.current!==null)clearTimeout(timer.current);
  timer.current=setTimeout(()=>void flush(),750);
 }
 async function finish(action:()=>void|Promise<void>){
  if(busy||boardPending||!await flush())return;
  await action();
 }
 function move(sectionId:string){
  if(sectionId===note.sectionId||!apply)return;
  void finish(async()=>{
   await apply({kind:'organise-note',subjectId:subject.id,id:note.id,sectionId,title:saved.current.title||'Untitled note',expectedTitle:saved.current.title||'Untitled note',expectedSectionId:note.sectionId});
  });
 }
 function convert(target:string){
  if(!apply||!notebookType(target)||target===note.type||!notebookType(note.type)||note.updatedAt===null||dirty)return;
  if(window.confirm('Change this note to '+noteTypeDetails(target)[2].toLowerCase()+'? Its saved content will be preserved if compatible.'))void apply({kind:'change-type',subjectId:subject.id,id:note.id,target,expectedType:note.type,expectedUpdatedAt:note.updatedAt,expectedNote:rawNote,confirmed:true});
 }
 function remove(){
  if(!apply||dirty||note.updatedAt===null)return;
  if(!window.confirm('Delete “'+note.title+'”? This cannot be undone.'))return;
  void apply({kind:'remove-note',subjectId:subject.id,id:note.id,expectedTitle:note.title,expectedSectionId:note.sectionId,expectedUpdatedAt:note.updatedAt,confirmed:true}).then(ok=>{if(ok)close();});
 }
 function print(){
  try{if(source.current)printNote(source.current,draft.title||'Untitled note');}
  catch{setFormStatus('Could not print the selected note.');}
 }
 const disabled=!apply||busy||boardPending||lost;
 const host=document.querySelector('.parity-surface')??document.body;
 return createPortal(<section className={'notes-workspace'+(collapsed?' is-sidebar-collapsed':'')} aria-label="Notebook workspace" onKeyDown={event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){
   event.preventDefault();void flush();
  }else if(event.key==='Escape'&&!event.defaultPrevented){
   event.preventDefault();void finish(close);
  }
 }}>
  <div className="notes-workspace-top">
   <NativeButton unstyled type="button" className="notes-workspace-close notes-toggle" title="Show or hide notebook" aria-label="Toggle notebook sidebar" aria-expanded={!collapsed} onClick={()=>setCollapsed(value=>!value)}>☰</NativeButton>
   <div className="notes-workspace-title-wrap">
    <NativeInput unstyled className="notes-workspace-title" aria-label="Note title" type="text" maxLength={120} value={draft.title} placeholder="Untitled note" readOnly={disabled} onChange={event=>change('title',event.currentTarget.value)}/>
    <span className={'notes-save-state'+(lost?' notes-save-warning':'')} role="status">{lost?'Could not save':dirty||busy?'Saving…':'Saved'}</span>
   </div>
   <div className="notes-top-meta">
    <span className="small notes-workspace-subject">{subject.name}</span>
    <NativeSelect unstyled aria-label="Move note to section" disabled={disabled||dirty} value={note.sectionId} onChange={event=>move(event.currentTarget.value)}>{sections.map(row=><option value={row.id} key={row.id}>{row.name}</option>)}</NativeSelect>
    <NativeSelect unstyled aria-label="Note type" disabled={disabled||dirty||note.updatedAt===null} value={note.type} onChange={event=>convert(event.currentTarget.value)}>{noteTypes.map(([type,,label])=><option value={type} key={type}>{type==='maths'?'Maths':label}</option>)}</NativeSelect>
   </div>
   <div className="notes-top-actions">
    <NativeButton unstyled type="button" className="notes-workspace-close notes-delete" disabled={disabled||dirty||note.updatedAt===null} onClick={remove}>Delete</NativeButton>
    <NativeButton unstyled type="button" className="notes-workspace-close notes-done" disabled={busy||boardPending||lost} onClick={()=>void finish(close)}>Done</NativeButton>
   </div>
  </div>
  {(message||formStatus)&&<p role="alert" className="notes-workspace-status">{formStatus||message}</p>}
  {lost&&<div className="notes-workspace-status">
   <NativeButton unstyled className="notes-workspace-close" type="button" onClick={()=>downloadStudyBackup(JSON.stringify({noteId:note.id,...local.current},null,2),'study-note-unsaved.json')}>Download unsaved changes</NativeButton>
   <NativeButton unstyled className="notes-workspace-close" type="button" onClick={close}>Close without saving</NativeButton>
  </div>}
  <div className="notes-workspace-body">
   <aside className="notes-workspace-side" ref={setSidebar}>
    <div className="notes-side-heading"><span>Notebook</span><NativeButton unstyled type="button" className="notes-icon-button" title="Hide notebook panel" aria-label="Hide notebook panel" onClick={()=>setCollapsed(true)}>‹</NativeButton></div>
    {sections.map(row=><div key={row.id}><div className="notes-side-section">{row.name}</div>
     {notes.filter(item=>item.sectionId===row.id&&notebookType(item.type)).map(item=><NativeButton unstyled type="button" className={'notes-side-item'+(item.id===note.id?' active':'')} aria-current={item.id===note.id?'page':undefined} key={item.id} disabled={busy||boardPending||lost} onClick={()=>void finish(()=>select(item.id))}><b aria-hidden="true">{noteTypeDetails(item.type)[1]}</b><span>{item.title}</span></NativeButton>)}
    </div>)}
    <div className="notes-side-create">{noteTypes.map(([type,,label])=><NativeButton unstyled type="button" key={type} disabled={disabled} onClick={()=>void finish(()=>create(type))}>＋ New {label.toLowerCase()}</NativeButton>)}</div>
   </aside>
   <div className="notes-workspace-main">
    {note.type==='document'?<NotebookDocument page={draft} persisted={page} change={change} source={source} editable={Boolean(apply)&&!lost} print={print} status={setFormStatus} onPendingChange={setBoardPending}/>:
     <NotebookBoardWorkspace note={note} rawNote={rawNote} subjectId={subject.id} snapshot={snapshot} apply={dirty?undefined:apply} busy={busy} source={source} print={print} onPendingChange={setBoardPending} mathsHandoff={dirty||lost||busy?undefined:mathsHandoff} status={setFormStatus} sidebar={sidebar}/>}
    {rawNote!=null&&((note.type==='document'&&(!editableNoteHtml(page.html)||!editableNoteHtml(page.marginHtml)))||note.canvasPending)&&<div className="notes-workspace-recovery"><NativeButton unstyled type="button" className="notes-workspace-close" onClick={()=>downloadStudyBackup(JSON.stringify(rawNote,null,2),'study-note-original.json')}>Export original note</NativeButton></div>}
   </div>
  </div>
 </section>,host);
}
