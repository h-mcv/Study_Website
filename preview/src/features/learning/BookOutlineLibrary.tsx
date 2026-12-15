import {useState} from 'react';
import {Button,Checkbox,SelectField,TextArea} from '../../ui/controls';
import {type PlannerData} from '../planner/planner-model';
import {type SavePlanner} from '../planner/PlannerWorkspace';
import {BOOK_CATALOGUE,exportOutlineTemplate,parseOutlineTemplate} from './book-catalogue';

export function BookOutlineLibrary({data,save,onChooseBook}:{data:PlannerData;save:SavePlanner;onChooseBook:(book:string,edition:string)=>void}){
 const [cycle,setCycle]=useState('all'),[bookId,setBookId]=useState(''),[subject,setSubject]=useState(''),[text,setText]=useState(''),[reviewed,setReviewed]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[exportKey,setExportKey]=useState(''),[includeTopicLabels,setIncludeTopicLabels]=useState(false);
 const book=BOOK_CATALOGUE.find(b=>b.id===bookId),template=parseOutlineTemplate(text);
 const groups=[...new Map((data.learningCoverage?.chapters??[]).map(c=>[JSON.stringify([c.subjectId,c.book,c.edition]),c])).entries()];
 const group=groups.find(([id])=>id===exportKey)?.[1];
 async function importOutline(){
  if(!template||!subject||!reviewed||busy)return;
  setBusy(true);setMessage('');
  try{
   if(await save({kind:'import-learning-outline',subjectId:subject,template,reviewed:true})){setText('');setReviewed(false);setMessage('New chapter outlines saved. All new sections start as unseen. Existing progress and mappings are unchanged.');}
   else setMessage('Import was not confirmed. Check the edition, duplicate chapters and account status.');
  }catch{setMessage('Import not confirmed. Your outline remains available.');}finally{setBusy(false);}
 }
 function prepareExport(){
  if(!group)return;
  const outline=exportOutlineTemplate(data.learningCoverage,group.subjectId,group.book,group.edition,includeTopicLabels);
  if(!outline){setMessage('Enter a specific edition and valid distinct chapter headings before exporting.');return;}
  if(text.trim()&&!window.confirm('Replace the current unsaved outline text?'))return;
  setText(JSON.stringify(outline,null,2));setReviewed(false);setMessage('Metadata-only outline prepared. Check the headings and any included topic labels before sharing with someone who uses this edition.');
 }
 return <details className="sl-disclosure"><summary>Textbook catalogue and reusable chapter outlines</summary><div className="sl-stack">
  <p>Find a book by its bibliographic identity, then enter or import an outline for your actual edition. The catalogue does not contain textbook pages or imply that a chapter has been taught.</p>
  <SelectField label="Catalogue exam cycle" value={cycle} options={[{id:'all',label:'All cycles'},{id:'lc',label:'Leaving Certificate'},{id:'jc',label:'Junior Cycle'}]} onChange={v=>{setCycle(v);setBookId('');}}/>
  <SelectField label="Textbook catalogue" value={bookId} options={[{id:'',label:'Choose a textbook'},...BOOK_CATALOGUE.filter(b=>cycle==='all'||b.cycle===cycle).map(b=>({id:b.id,label:b.title+' · '+b.edition+' · '+b.subject}))]} onChange={setBookId}/>
  {book&&<div className="sl-card sl-stack"><p><strong>{book.title}</strong> · {book.publisher}</p><p>{book.edition}{book.isbn?' · ISBN '+book.isbn:''}</p><a href={book.source} target="_blank" rel="noreferrer">Publisher or library record</a><Button variant="outline" onClick={()=>onChooseBook(book.title,book.isbn?book.edition+' · ISBN '+book.isbn:book.edition==='Confirm edition'?'':book.edition)}>Use book identity in chapter editor</Button></div>}
  {groups.length>0&&<><h5>Prepare a reusable outline</h5><SelectField label="Existing book outline" value={exportKey} options={[{id:'',label:'Choose existing edition'},...groups.map(([id,c])=>({id,label:c.book+' · '+c.edition+' · '+(data.subjects.find(s=>s.id===c.subjectId)?.name??'Previous subject')}))]} onChange={setExportKey}/><Checkbox label="Include my reviewed topic labels in the export" checked={includeTopicLabels} disabled={!group||busy} onChange={setIncludeTopicLabels}/><Button variant="outline" disabled={!group||busy} onClick={prepareExport}>Prepare shareable metadata</Button></>}
  <h5>Import a reviewed edition outline</h5><p className="sl-help">Paste a metadata-only JSON outline from another student or teacher. It contains book/edition, chapter titles, section headings and optional reviewed topic labels. Private progress, question banks, deck IDs and notes are never imported from this format.</p>
  <TextArea label="Reusable outline JSON" rows={6} maxLength={85000} disabled={busy} value={text} onChange={e=>{setText(e.target.value);setReviewed(false);}}/>
  {text.trim()&&!template&&<p role="status">Outline not valid. Use version 1 with book, edition and chapters containing title and sections.</p>}
  {template&&<><p><strong>{template.book}</strong> · {template.edition}</p><p>{template.chapters.length} chapters · {template.chapters.reduce((n,c)=>n+c.sections.length,0)} sections</p><details><summary>Review outline headings</summary><ul>{template.chapters.map(c=><li key={c.title}>{c.title}<ul>{c.sections.map(s=><li key={s}>{s}{c.topicLabels?.find(m=>m.section===s)?.tags.length?': '+c.topicLabels.find(m=>m.section===s)!.tags.join(', '):''}</li>)}</ul></li>)}</ul></details>
   <SelectField label="Import into subject" value={subject} options={[{id:'',label:'Choose subject'},...data.subjects.map(s=>({id:s.id,label:s.name}))]} disabled={busy} onChange={v=>{setSubject(v);setReviewed(false);}}/>
   <Checkbox label="I checked the edition, headings, any topic labels and subject, and am authorised to use this outline" checked={reviewed} disabled={busy} onChange={setReviewed}/>
   <Button disabled={busy||!subject||!reviewed} onClick={()=>void importOutline()}>Import new chapters as unseen</Button></>}
  {message&&<p role="status">{message}</p>}
 </div></details>;
}
