import { useState } from 'react';
import { Button, TextInput, TextArea, SelectField, Checkbox } from '../../ui/controls';
import { type ClassRecord } from './class-records.ts';
import { plainNoteText, type NoteCommand } from './note-commands.ts';
import { editableNoteHtml } from './rich-note';
import { RichNoteEditor, RichNoteView } from './RichNoteEditor';
import { CardBoardEditor } from '../flashcards/CardBoardEditor';
import { LegacyBoardPreview } from '../flashcards/LegacyBoardPreview';
import { type BoardAddition } from '../flashcards/legacy-board';
import { noteBoardSize } from './note-board';
import { isRecord } from '../../data/legacy-snapshot';
import { site } from '../../site';

export type NoteSave=(command:NoteCommand)=>Promise<boolean>;
type Draft={kind:'section';id:string;name:string}|{kind:'new';sectionId:string;title:string;text:string}|{kind:'new-board';sectionId:string;title:string;noteType:'whiteboard'|'maths'}|{kind:'drawing';id:string;expectedCount:number;additions:BoardAddition[]}|{kind:'organise';id:string;sectionId:string;title:string}|{kind:'text';id:string;text:string}|{kind:'rich';id:string;html:string;expectedHtml:string}|{kind:'margin';id:string;html:string;expectedHtml:string}|{kind:'layout';id:string;pageStyle:'blank'|'lined';marginEnabled:boolean};
export function Notes({subject,save}:{subject:ClassRecord;save?:NoteSave}){
 const [section,setSection]=useState('');const [selected,setSelected]=useState('');const [query,setQuery]=useState('');const [draft,setDraft]=useState<Draft|null>(null);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
 const options=subject.sections.map(s=>({id:s.id,label:s.name}));
 const notes=subject.notes.filter(n=>(!section||n.sectionId===section)&&n.title.toLowerCase().includes(query.trim().toLowerCase()));
 const note=notes.find(n=>n.id===selected);
 const plain=note?.type==='document'?plainNoteText(note.html):null;
 const drawing=note&&(note.type==='maths'||note.type==='whiteboard')?noteBoardSize(note.board):null;
 const boardCount=note&&isRecord(note.board)&&Array.isArray(note.board.shapes)?note.board.shapes.length:0;
 async function commit(){
  if(!save||!draft||busy)return;
  const subjectId=subject.id;
  const command:NoteCommand=draft.kind==='section'?(draft.id?{kind:'rename-section',subjectId,id:draft.id,name:draft.name}:{kind:'add-section',subjectId,name:draft.name}):draft.kind==='new'?{kind:'add-note',subjectId,sectionId:draft.sectionId,title:draft.title,text:draft.text}:draft.kind==='new-board'?{kind:'add-board',subjectId,sectionId:draft.sectionId,title:draft.title,noteType:draft.noteType}:draft.kind==='drawing'?{kind:'append-board',subjectId,id:draft.id,expectedCount:draft.expectedCount,additions:draft.additions}:draft.kind==='organise'?{kind:'organise-note',subjectId,id:draft.id,sectionId:draft.sectionId,title:draft.title}:draft.kind==='text'?{kind:'edit-text',subjectId,id:draft.id,text:draft.text}:draft.kind==='layout'?{kind:'page-layout',subjectId,id:draft.id,pageStyle:draft.pageStyle,marginEnabled:draft.marginEnabled}:{kind:draft.kind==='rich'?'edit-rich':'edit-margin',subjectId,id:draft.id,html:draft.html,expectedHtml:draft.expectedHtml};
  setBusy(true);setMessage('');
  try{if(await save(command)){setDraft(null);setMessage('Saved to staging account.');}else setMessage('Save not confirmed. Review the account status before retrying.');}
  catch{setMessage('Could not save this notebook change.');}finally{setBusy(false);}
 }
 return <div className="sl-stack">
  <SelectField label="Notebook section" options={[{id:'',label:'All sections'},...options]} value={section} onChange={v=>{setSection(v);setSelected('');}} disabled={!!draft||busy}/>
  <TextInput label="Search notes" type="search" value={query} onChange={e=>setQuery(e.target.value)} onClear={()=>setQuery('')} disabled={!!draft||busy}/>
  {save&&!draft&&<div className="sl-row"><Button size="sm" onClick={()=>setDraft({kind:'section',id:'',name:''})}>Add section</Button>{section&&<Button size="sm" variant="outline" onClick={()=>setDraft({kind:'section',id:section,name:subject.sections.find(s=>s.id===section)?.name??''})}>Rename section</Button>}{options.length>0&&<><Button size="sm" variant="outline" onClick={()=>setDraft({kind:'new',sectionId:section||options[0]!.id,title:'',text:''})}>New document</Button>{(['whiteboard','maths'] as const).map(noteType=><Button key={noteType} size="sm" variant="outline" onClick={()=>setDraft({kind:'new-board',sectionId:section||options[0]!.id,title:'',noteType})}>{noteType==='maths'?'New maths page':'New whiteboard'}</Button>)}</>}</div>}
  {draft&&<form className="sl-card sl-stack" onSubmit={e=>{e.preventDefault();void commit();}}>
   <h4>{draft.kind==='section'?(draft.id?'Rename section':'New section'):draft.kind==='new'?'New document':draft.kind==='new-board'?(draft.noteType==='maths'?'New maths page':'New whiteboard'):draft.kind==='drawing'?'Add drawing elements':draft.kind==='organise'?'Organise note':draft.kind==='rich'?'Format document':draft.kind==='margin'?'Edit margin':draft.kind==='layout'?'Page layout':'Edit document text'}</h4>
   {draft.kind==='section'?<TextInput label="Section name" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} required maxLength={70} disabled={busy}/>:draft.kind==='drawing'?drawing&&note&&!note.canvasPending?<CardBoardEditor board={note.board} size={drawing} grid={note.type==='maths'?note.gridSize:0} additions={draft.additions} change={update=>setDraft(current=>current?.kind==='drawing'?{...current,additions:typeof update==='function'?update(current.additions):update}:current)}/>:<p>The original drawing is unavailable.</p>:draft.kind==='rich'||draft.kind==='margin'?<RichNoteEditor key={draft.kind+draft.id} initial={draft.expectedHtml} change={html=>setDraft({...draft,html})} disabled={busy} label={draft.kind==='margin'?'Margin content':'Rich document'}/>:draft.kind==='layout'?<><SelectField label="Page style" options={[{id:'blank',label:'Blank'},{id:'lined',label:'Lined'}]} value={draft.pageStyle} onChange={v=>{if(v==='blank'||v==='lined')setDraft({...draft,pageStyle:v});}} disabled={busy}/><Checkbox label="Show margin" checked={draft.marginEnabled} onChange={marginEnabled=>setDraft({...draft,marginEnabled})} disabled={busy}/></>:<>
    {draft.kind!=='text'&&<><TextInput label="Note title" value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} required maxLength={120} disabled={busy}/><SelectField label="Save in section" options={options} value={draft.sectionId} onChange={sectionId=>setDraft({...draft,sectionId})} disabled={busy}/></>}
    {draft.kind==='new-board'&&<p className="sl-help">{draft.noteType==='maths'?'A grid-lined 2200 × 1600 drawing page.':'A 2200 × 1450 whiteboard.'}</p>}
    {(draft.kind==='new'||draft.kind==='text')&&<TextArea label="Document text" value={draft.text} onChange={e=>setDraft({...draft,text:e.target.value})} maxLength={100000} rows={10} disabled={busy}/>}
   </>}
   <div className="sl-row"><Button type="submit" disabled={busy||(draft.kind==='drawing'&&(!draft.additions.length||!drawing||note?.canvasPending))||((draft.kind==='rich'||draft.kind==='margin')&&!editableNoteHtml(draft.html))}>{busy?'Saving…':'Save'}</Button><Button variant="ghost" disabled={busy} onClick={()=>setDraft(null)}>Cancel</Button></div>
  </form>}
  {message&&<p role="status">{message}</p>}
  {notes.map(n=><Button variant="outline" aria-pressed={selected===n.id} disabled={!!draft||busy} key={n.id} onClick={()=>setSelected(n.id)}>{n.title} · {n.type||'note'}</Button>)}
  {!notes.length&&<p>No saved notes in this section.</p>}
  {note&&<section className="sl-card sl-stack"><h4>{note.title}</h4>
    {drawing?<><LegacyBoardPreview board={note.board} size={drawing} grid={note.type==='maths'?note.gridSize:0}/>{note.canvasPending&&<p>Some legacy ink or text blocks require the original editor to migrate them before editing.</p>}</>:note.type==='document'&&editableNoteHtml(note.html)?<div style={{display:'grid',gridTemplateColumns:note.marginEnabled?'minmax(75px, 1fr) minmax(0, 4fr)':'minmax(0,1fr)',gap:12,backgroundImage:note.pageStyle==='lined'?'repeating-linear-gradient(transparent, transparent 27px, var(--sl-border) 28px)':'none'}}>{note.marginEnabled&&<aside style={{borderRight:'1px solid #c44',paddingRight:8}}>{editableNoteHtml(note.marginHtml)?<RichNoteView html={note.marginHtml}/>:<p>Open original margin.</p>}</aside>}{plain!==null?<div className="sl-note-paper" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{plain||'Empty document'}</div>:<RichNoteView html={note.html}/>}</div>:<><p>Saved {note.type||'note'} record. Rich formatting, maths fields and drawing layers remain in the original editor.</p>{note.type==='document'&&note.html&&<details className="sl-disclosure"><summary>View saved document source</summary><pre className="sl-code">{note.html}</pre></details>}</>}
    {save&&!draft&&<div className="sl-row">{drawing&&!note.canvasPending&&<Button size="sm" variant="outline" onClick={()=>setDraft({kind:'drawing',id:note.id,expectedCount:boardCount,additions:[]})}>Edit drawing</Button>}<Button size="sm" variant="outline" disabled={!options.length} onClick={()=>setDraft({kind:'organise',id:note.id,title:note.title,sectionId:note.sectionId})}>Rename or move</Button>{plain!==null&&<Button size="sm" onClick={()=>setDraft({kind:'text',id:note.id,text:plain})}>Edit text</Button>}{note.type==='document'&&editableNoteHtml(note.html)&&<Button size="sm" variant="outline" onClick={()=>setDraft({kind:'rich',id:note.id,html:note.html,expectedHtml:note.html})}>Format document</Button>}{note.type==='document'&&<Button size="sm" variant="outline" onClick={()=>setDraft({kind:'layout',id:note.id,pageStyle:note.pageStyle,marginEnabled:note.marginEnabled})}>Page layout</Button>}{note.type==='document'&&note.marginEnabled&&editableNoteHtml(note.marginHtml)&&<Button size="sm" variant="outline" onClick={()=>setDraft({kind:'margin',id:note.id,html:note.marginHtml,expectedHtml:note.marginHtml})}>Edit margin</Button>}</div>}
    <a href={site.origin+'/classes'}>Open original notebook</a>
  </section>}
  <p className="sl-help">{save?'Supported rich documents, margins, whiteboard additions and notebook organisation use the guarded staging writer. Unsupported content is preserved, not converted.':'Opened backups remain read-only.'}</p>
 </div>;
}
