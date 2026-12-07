import { useState, type FormEvent } from 'react';
import { Button, SelectField, TextInput } from '../../ui/controls';
import { bibliographyText, formatReference, type Reference, type ReferenceInput, type SourceType } from './referencing';
import '../../ui/tokens.css';

const types=[{id:'book',label:'Book'},{id:'website',label:'Website'},{id:'journal',label:'Journal article'},{id:'report',label:'Report'},{id:'video',label:'Video'},{id:'official',label:'Official publication'}] as const;
const initial:ReferenceInput={type:'book',author:'',citationAuthor:'',year:'',title:'',publisher:'',url:'',accessed:'',volume:'',issue:'',pages:''};
type Entry={id:string;input:ReferenceInput;reference:Reference};
export function ReferencingGenerator(){
 const [input,setInput]=useState<ReferenceInput>(initial);
 const [entries,setEntries]=useState<Entry[]>([]);
 const [editing,setEditing]=useState<string|null>(null);
 const [preview,setPreview]=useState<Reference|null>(null);
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const update=(patch:Partial<ReferenceInput>)=>{setInput(current=>({...current,...patch}));setPreview(null);setError('');setMessage('');};
 function calculate(event:FormEvent<HTMLFormElement>){event.preventDefault();try{setPreview(formatReference(input));setError('');setMessage('');}catch(reason){setPreview(null);setError(reason instanceof Error?reason.message:'Check the source details.');}}
 function add(){
  if(!preview)return;
  if(entries.some(entry=>entry.id!==editing&&entry.reference.bibliography===preview.bibliography)){setError('This reference is already in the bibliography.');return;}
  if(entries.length>=200&&!editing){setError('The bibliography is limited to 200 entries.');return;}
  setEntries(current=>editing?current.map(entry=>entry.id===editing?{id:entry.id,input:{...input},reference:preview}:entry):[...current,{id:crypto.randomUUID(),input:{...input},reference:preview}]);
  setMessage(editing?'Reference updated.':'Reference added.');setError('');setEditing(null);setInput({...initial,type:input.type});setPreview(null);
 }
 async function copy(value:string){
  try{await navigator.clipboard.writeText(value);setMessage('Copied.');}catch{setMessage('Clipboard unavailable. Select and copy the displayed text.');}
 }
 function download(){
  const url=URL.createObjectURL(new Blob([bibliographyText(entries.map(entry=>entry.reference))+'\n'],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='bibliography.txt';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const field=(key:Exclude<keyof ReferenceInput,'type'>,label:string,maxLength:number,required=false)=><TextInput key={key} label={label} value={input[key]} maxLength={maxLength} required={required} onChange={event=>update({[key]:event.target.value})}/>;
 const journal=input.type==='journal';
 return <>
  <h1>Bibliography generator</h1>
  <p>Create a Harvard-style reference from source details you supply. Harvard conventions vary by school; check the required style before submitting.</p>
  <form className="study-panel matrix-form sl-ui sl-tool" onSubmit={calculate}>
    <h2>{editing?'Edit reference':'New reference'}</h2>
    <SelectField label="Source type" options={types} value={input.type} onChange={value=>{if(types.some(type=>type.id===value))update({type:value as SourceType});}}/>
    {field('author','Author or organisation',300)}
    {field('citationAuthor','In-text author surname or short organisation name (optional)',160)}
    {field('year','Publication year (blank if unknown)',12)}
    {field('title','Source title',500,true)}
    {field('publisher',journal?'Journal name':'Publisher, website or organisation',250,journal)}
    {journal&&<div className="planner-fields">{field('volume','Volume',30)}{field('issue','Issue',30)}{field('pages','Page range',40)}</div>}
    <TextInput label="Source URL" type="url" value={input.url} maxLength={1000} required={input.type==='website'||input.type==='video'} onChange={event=>update({url:event.target.value})}/>
    <TextInput label="Access date (optional)" type="date" value={input.accessed} onChange={event=>update({accessed:event.target.value})}/>
    <div className="sl-row"><Button type="submit">Format reference</Button>{editing&&<Button variant="outline" onClick={()=>{setEditing(null);setInput(initial);setPreview(null);setError('');}}>Cancel edit</Button>}</div>
  </form>
  {error&&<p role="alert">{error}</p>}
  {preview&&<section className="study-panel sl-ui sl-tool sl-stack">
    <h2>Formatted reference</h2><p>{preview.bibliography}</p><p><strong>In-text citation:</strong> {preview.inText}</p>
    <div className="sl-row"><Button onClick={add}>{editing?'Update bibliography entry':'Add to bibliography'}</Button><Button variant="outline" onClick={()=>void copy(preview.bibliography)}>Copy reference</Button><Button variant="outline" onClick={()=>void copy(preview.inText)}>Copy in-text citation</Button></div>
  </section>}
  <section className="study-panel sl-ui sl-tool sl-stack" aria-label="Bibliography">
    <h2>Bibliography ({entries.length})</h2>
    {!entries.length?<p>No references added yet.</p>:<>
      <ol className="planner-list">{entries.slice().sort((a,b)=>a.reference.sortKey.localeCompare(b.reference.sortKey,'en-IE')||a.reference.bibliography.localeCompare(b.reference.bibliography,'en-IE')).map(entry=><li key={entry.id}><p>{entry.reference.bibliography}</p><div className="sl-row"><Button variant="outline" onClick={()=>{setInput({...entry.input});setEditing(entry.id);setPreview(null);setError('');setMessage('Editing reference.');}}>Edit {entry.input.title}</Button><Button variant="ghost" onClick={()=>{setEntries(current=>current.filter(item=>item.id!==entry.id));if(editing===entry.id){setEditing(null);setInput(initial);setPreview(null);}setMessage('Reference removed.');}}>Remove {entry.input.title}</Button></div></li>)}</ol>
      <div className="sl-row"><Button variant="outline" onClick={()=>void copy(bibliographyText(entries.map(entry=>entry.reference)))}>Copy bibliography</Button><Button onClick={download}>Download bibliography</Button></div>
    </>}
    <p className="sl-help">No source details are looked up or invented. Missing years use n.d.; missing authors use the title. References are kept in this tab only, so download before leaving.</p>
    <p role="status">{message}</p>
  </section>
 </>;
}
