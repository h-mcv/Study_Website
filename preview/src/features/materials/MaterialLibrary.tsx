import {useContext,useEffect,useRef,useState,type DragEvent,type FormEvent} from 'react';
import {Button,Checkbox,SelectField,TextInput} from '../../ui/controls';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {isRecord} from '../../data/legacy-snapshot';
import {readStudyMaterials,type MaterialKind} from '../learning/study-materials';
import {prepareMarkedExam} from '../assessments/marked-exam-processing';
import {examAttachmentAccept} from '../assessments/exam-attachment-format';
import {applyLibraryCommand,readMaterialFiles,type LibraryCommand,type LibraryResult} from './material-library';
import {MaterialContext,type MaterialServices} from './MaterialServices';
import {MaterialDetail} from './MaterialDetail';
import './materials.css';

export const materialKinds:{id:MaterialKind;label:string;hint:string}[]=[
 {id:'notes',label:'Notes',hint:'Your own or class notes'},
 {id:'textbook',label:'Textbook',hint:'A chapter or a few pages'},
 {id:'school-exam',label:'School test',hint:'A marked test you got back'},
 {id:'worksheet',label:'Worksheet',hint:'Handouts and homework sheets'},
 {id:'solutions',label:'Solutions',hint:'Worked answers'}
];
export const kindLabel=(kind:MaterialKind)=>materialKinds.find(k=>k.id===kind)?.label??(kind==='sec-paper'?'Exam paper':'Other');
export function subjectList(snapshot:MaterialServices['snapshot']){
 return (Array.isArray(snapshot.subjects)?snapshot.subjects:[]).flatMap(s=>isRecord(s)&&typeof s.id==='string'&&typeof s.name==='string'&&s.active!==false?[{id:s.id,name:s.name,color:typeof s.color==='string'?s.color:''}]:[]);
}
/** Check against what is on screen first, so the student sees the real reason. */
export async function runLibraryCommand(services:MaterialServices,command:LibraryCommand):Promise<LibraryResult>{
 const preview=applyLibraryCommand(services.snapshot,command);
 if('error' in preview)return preview;
 let done:LibraryResult|undefined;
 const saved=await services.save(current=>{
  const result=applyLibraryCommand(current,command);
  if('error' in result)return result;
  done=result;return {snapshot:result.snapshot};
 });
 return saved&&done?done:{error:'That was not saved. Check your connection and try again.'};
}

function AddMaterial({services,subjectId,done,cancel}:{services:MaterialServices;subjectId?:string|undefined;done:(materialId:string,note:string)=>void;cancel:()=>void}){
 const subjects=subjectList(services.snapshot);
 const [files,setFiles]=useState<File[]>([]),[kind,setKind]=useState<MaterialKind>('notes'),[title,setTitle]=useState(''),[subject,setSubject]=useState(subjectId??''),[allowed,setAllowed]=useState(false),[over,setOver]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState('');
 const typed=useRef(false);
 const job=useRef<AbortController|null>(null),latest=useRef(services);latest.current=services;
 useEffect(()=>()=>job.current?.abort(),[]);
 function choose(list:FileList|null){
  const next=Array.from(list??[]);
  if(!next.length)return;
  setFiles(next);setError('');
  // The name follows the file until the student types their own.
  if(!typed.current||!title.trim())setTitle(next[0]!.name.replace(/\.[^.]+$/,'').slice(0,200));
 }
 function drop(event:DragEvent){event.preventDefault();setOver(false);if(!busy)choose(event.dataTransfer.files);}
 async function add(event:FormEvent){
  event.preventDefault();
  if(job.current||!files.length||!title.trim()||!subject||!allowed)return;
  const controller=new AbortController();job.current=controller;setError('');setBusy('Preparing your pages…');
  const id=crypto.randomUUID();
  try{
   const prepared=await prepareMarkedExam(files,controller.signal);
   setBusy('Saving…');
   const kept=await services.store.put(id,prepared.pdf);
   if(!kept.device&&!kept.cloud)throw Error('This browser could not store the file. Free some space and try again.');
   // Preparing pages takes a while: save against the newest revision, not the one at submit.
   const result=await runLibraryCommand(latest.current,{kind:'add-material-upload',subjectId:subject,title:title.trim(),materialKind:kind,file:{id,pages:prepared.pageCount,bytes:prepared.pdf.size,cloud:kept.cloud}});
   if('error' in result){await services.store.remove([id]);throw Error(result.error);}
   done(result.materialId!,kept.cloud?'':'Saved on this device. It will not appear on your other devices yet.');
  }catch(e){if(!controller.signal.aborted){const why=e instanceof Error?e.message:'';
   setError(/password/i.test(why)?'That PDF is locked with a password. Save an unlocked copy, or photograph the pages.':/PDF structure|invalid pdf|missing pdf/i.test(why)?'That PDF could not be opened. It may be damaged. Try saving it again, or photograph the pages.':why||'That file could not be added.');}}
  finally{job.current=null;setBusy('');}
 }
 return <form className="lib-add" onSubmit={add}>
  <label className={'lib-drop'+(over?' over':'')} onDragOver={e=>{e.preventDefault();setOver(true);}} onDragLeave={()=>setOver(false)} onDrop={drop}>
   <NativeInput type="file" multiple accept={examAttachmentAccept} aria-label="Choose a PDF or photos" disabled={!!busy} onChange={e=>choose(e.target.files)}/>
   <strong>{files.length?files.length===1?files[0]!.name:files.length+' photos, in the order chosen':'Drop a PDF or photos here'}</strong>
   <span>{files.length?'Choose again to replace':'or tap to choose · up to 60 pages, so add a textbook chapter by chapter'}</span>
  </label>
  <div className="lib-kinds" role="group" aria-label="What is it?">{materialKinds.map(k=><NativeButton unstyled type="button" key={k.id} className="lib-kind" aria-pressed={kind===k.id} disabled={!!busy} onClick={()=>setKind(k.id)}><strong>{k.label}</strong><span>{k.hint}</span></NativeButton>)}</div>
  <div className="lib-fields">
   <TextInput label="Name" value={title} maxLength={200} required disabled={!!busy} onChange={e=>{typed.current=true;setTitle(e.target.value);}}/>
   {!subjectId&&<SelectField label="Subject" value={subject} disabled={!!busy} options={[{id:'',label:'Choose a subject'},...subjects.map(s=>({id:s.id,label:s.name}))]} onChange={setSubject}/>}
  </div>
  <Checkbox label="This is for my own study, and I have covered up any names" checked={allowed} disabled={!!busy} onChange={setAllowed}/>
  {error&&<p role="alert">{error}</p>}
  <div className="lib-row"><Button type="submit" disabled={!!busy||!files.length||!title.trim()||!subject||!allowed}>{busy||'Add to library'}</Button><Button variant="outline" onClick={()=>{job.current?.abort();cancel();}}>Cancel</Button></div>
 </form>;
}

export function MaterialLibrary({subjectId,onDirty}:{subjectId?:string|undefined;
 /** True while there are unsaved questions or cards. */
 onDirty?:((dirty:boolean)=>void)|undefined}){
 const services=useContext(MaterialContext);
 const [open,setOpen]=useState(''),[adding,setAdding]=useState(false),[filter,setFilter]=useState(''),[note,setNote]=useState('');
 if(!services)return <p className="lib-empty">Sign in to keep notes, books and tests here.</p>;
 const library=readStudyMaterials(services.snapshot);
 if(!library)return <p role="alert">Your saved study materials could not be read. Nothing has been changed.</p>;
 const subjects=subjectList(services.snapshot),files=readMaterialFiles(services.snapshot);
 const material=library.materials.find(m=>m.id===open);
 if(material)return <MaterialDetail key={material.id} services={services} material={material} note={note} onDirty={onDirty} back={()=>{setOpen('');setNote('');}}/>;
 const mine=library.materials.filter(m=>(!subjectId||m.subjectId===subjectId)&&(!filter||m.subjectId===filter)&&subjects.some(s=>s.id===m.subjectId)).sort((a,b)=>b.createdAt-a.createdAt);
 return <div className="lib">
  <div className="lib-head">
   <div><h3>Your material</h3><p>Turn notes, books and marked tests into questions and flashcards.</p></div>
   {!adding&&<Button onClick={()=>setAdding(true)}>+ Add material</Button>}
  </div>
  {adding&&<AddMaterial services={services} subjectId={subjectId??(filter||undefined)} cancel={()=>setAdding(false)} done={(id,message)=>{setAdding(false);setNote(message);setOpen(id);}}/>}
  {!subjectId&&subjects.length>1&&<div className="lib-chips" role="group" aria-label="Show subject">{[{id:'',name:'All'},...subjects].map(s=><NativeButton unstyled type="button" key={s.id} aria-pressed={filter===s.id} onClick={()=>setFilter(s.id)}>{s.name}</NativeButton>)}</div>}
  {!mine.length&&!adding&&<div className="lib-empty"><strong>Nothing here yet</strong><span>Add a photo of your notes, a textbook chapter or a test you got back.</span></div>}
  <ul className="lib-grid">{mine.map(m=>{
   const file=files.find(f=>f.materialId===m.id),count=library.questions.filter(q=>q.materialId===m.id).length,subject=subjects.find(s=>s.id===m.subjectId);
   return <li key={m.id} className="lib-card" style={subject?.color?{['--subject' as string]:subject.color}:undefined}>
    <NativeButton unstyled type="button" className="lib-card-open" onClick={()=>setOpen(m.id)}>
     <span className="lib-badge">{kindLabel(m.kind)}</span><strong>{m.title}</strong>
     <span className="lib-meta">{[subjectId?'':subject?.name,file?file.pages+(file.pages===1?' page':' pages'):'',count+(count===1?' question':' questions')].filter(Boolean).join(' · ')}</span>
    </NativeButton>
    {count>0&&services.practise&&<Button variant="outline" size="sm" aria-label={'Practise '+m.title} onClick={()=>services.practise!({type:'material',materialId:m.id})}>Practise</Button>}
   </li>;
  })}</ul>
 </div>;
}
