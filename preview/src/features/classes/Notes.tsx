import { useState } from 'react';
import { Button, TextInput, TextArea, SelectField } from '../../ui/controls';
import { type ClassRecord } from './class-records.ts';
import { plainNoteText, type NoteCommand } from './note-commands.ts';
import { site } from '../../site';

export type NoteSave=(command:NoteCommand)=>Promise<boolean>;
type Draft={kind:'section';id:string;name:string}|{kind:'new';sectionId:string;title:string;text:string}|{kind:'organise';id:string;sectionId:string;title:string}|{kind:'text';id:string;text:string};
export function Notes({subject,save}:{subject:ClassRecord;save?:NoteSave}){
 const [section,setSection]=useState('');const [selected,setSelected]=useState('');const [query,setQuery]=useState('');const [draft,setDraft]=useState<Draft|null>(null);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
 const options=subject.sections.map(s=>({id:s.id,label:s.name}));
 const notes=subject.notes.filter(n=>(!section||n.sectionId===section)&&n.title.toLowerCase().includes(query.trim().toLowerCase()));
 const note=notes.find(n=>n.id===selected);
 const plain=note?.type==='document'?plainNoteText(note.html):null;
 async function commit(){
  if(!save||!draft||busy)return;
  const subjectId=subject.id;
  const command:NoteCommand=draft.kind==='section'?(draft.id?{kind:'rename-section',subjectId,id:draft.id,name:draft.name}:{kind:'add-section',subjectId,name:draft.name}):draft.kind==='new'?{kind:'add-note',subjectId,sectionId:draft.sectionId,title:draft.title,text:draft.text}:draft.kind==='organise'?{kind:'organise-note',subjectId,id:draft.id,sectionId:draft.sectionId,title:draft.title}:{kind:'edit-text',subjectId,id:draft.id,text:draft.text};
  setBusy(true);setMessage('');
  try{if(await save(command)){setDraft(null);setMessage('Saved to staging account.');}else setMessage('Save not confirmed. Review the account status before retrying.');}
  catch{setMessage('Could not save this notebook change.');}finally{setBusy(false);}
 }
 return <div className="sl-stack">
  <SelectField label="Notebook section" options={[{id:'',label:'All sections'},...options]} value={section} onChange={v=>{setSection(v);setSelected('');}} disabled={!!draft||busy}/>
  <TextInput label="Search notes" type="search" value={query} onChange={e=>setQuery(e.target.value)} onClear={()=>setQuery('')}/>
  {save&&!draft&&<div className="sl-row"><Button size="sm" onClick={()=>setDraft({kind:'section',id:'',name:''})}>Add section</Button>{section&&<Button size="sm" variant="outline" onClick={()=>setDraft({kind:'section',id:section,name:subject.sections.find(s=>s.id===section)?.name??''})}>Rename section</Button>}{options.length>0&&<Button size="sm" variant="outline" onClick={()=>setDraft({kind:'new',sectionId:section||options[0]!.id,title:'',text:''})}>New document</Button>}</div>}
  {draft&&<form className="sl-card sl-stack" onSubmit={e=>{e.preventDefault();void commit();}}>
   <h4>{draft.kind==='section'?(draft.id?'Rename section':'New section'):draft.kind==='new'?'New document':draft.kind==='organise'?'Organise note':'Edit document text'}</h4>
   {draft.kind==='section'?<TextInput label="Section name" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} required maxLength={70} disabled={busy}/>:<>
    {draft.kind!=='text'&&<><TextInput label="Note title" value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} required maxLength={120} disabled={busy}/><SelectField label="Save in section" options={options} value={draft.sectionId} onChange={sectionId=>setDraft({...draft,sectionId})} disabled={busy}/></>}
    {draft.kind!=='organise'&&<TextArea label="Document text" value={draft.text} onChange={e=>setDraft({...draft,text:e.target.value})} maxLength={100000} rows={10} disabled={busy}/>}
   </>}
   <div className="sl-row"><Button type="submit" disabled={busy}>{busy?'Saving…':'Save'}</Button><Button variant="ghost" disabled={busy} onClick={()=>setDraft(null)}>Cancel</Button></div>
  </form>}
  {message&&<p role="status">{message}</p>}
  {notes.map(n=><Button variant="outline" aria-pressed={selected===n.id} disabled={!!draft||busy} key={n.id} onClick={()=>setSelected(n.id)}>{n.title} · {n.type||'note'}</Button>)}
  {!notes.length&&<p>No saved notes in this section.</p>}
  {note&&<section className="sl-card sl-stack"><h4>{note.title}</h4>
    {note.type==='document'&&plain!==null?<div className="sl-note-paper" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{plain||'Empty document'}</div>:<><p>Saved {note.type||'note'} record. Rich formatting, maths fields and drawing layers remain in the original editor.</p>{note.type==='document'&&note.html&&<details className="sl-disclosure"><summary>View saved document source</summary><pre className="sl-code">{note.html}</pre></details>}</>}
    {save&&!draft&&<div className="sl-row"><Button size="sm" variant="outline" disabled={!options.length} onClick={()=>setDraft({kind:'organise',id:note.id,title:note.title,sectionId:note.sectionId})}>Rename or move</Button>{plain!==null&&<Button size="sm" onClick={()=>setDraft({kind:'text',id:note.id,text:plain})}>Edit text</Button>}</div>}
    <a href={site.origin+'/classes'}>Open original notebook</a>
  </section>}
  <p className="sl-help">{save?'Plain documents and notebook organisation use the guarded staging writer. Rich content is preserved, not converted.':'Opened backups remain read-only.'}</p>
 </div>;
}
