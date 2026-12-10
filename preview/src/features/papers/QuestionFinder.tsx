import { useEffect,useMemo,useRef,useState } from 'react';
import { Button,Checkbox,SelectField,TextInput,Segmented } from '../../ui/controls';
import { documentUrl,type PaperDocument } from './paper-catalogue';
import { addPracticePage,batchForPage,practiceList,questionKey,searchTerms,type QuestionHit,type SearchMode,type Difficulty } from './question-search';
import { scanQuestions,type SearchSummary } from './pdf-question-search';
import { printPracticeSet } from './practice-print';

type Props={documents:readonly PaperDocument[];initialSection:string;onOpen:(doc:PaperDocument,page?:number)=>void;onMark?:(doc:PaperDocument,page:number)=>void;markingDisabled?:boolean};
export function QuestionFinder({documents,initialSection,onOpen,onMark,markingDisabled}:Props){
 const params=new URLSearchParams(location.search);
 const subjects=useMemo(()=>[...new Map(documents.filter(doc=>doc.kind==='paper').map(doc=>[doc.subjectId,doc.subjectName]))].sort((a,b)=>a[1].localeCompare(b[1])),[documents]);
 const [subject,setSubject]=useState(params.get('subject')??''),[query,setQuery]=useState(params.get('topic')??'');
 const [mode,setMode]=useState<SearchMode>('phrase'),[difficulty,setDifficulty]=useState<Difficulty>('all'),[level,setLevel]=useState(''),[selected,setSelected]=useState<string[]>([]),[page,setPage]=useState(0);
 const [summary,setSummary]=useState<SearchSummary|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [practice,setPractice]=useState<QuestionHit[]>([]);
 const [printing,setPrinting]=useState(false),[printMessage,setPrintMessage]=useState('');
 const printControl=useRef<AbortController|null>(null);
 useEffect(()=>()=>{printControl.current?.abort();},[]);
 async function printPages(){
  if(printControl.current||!practice.length)return;
  const request=new AbortController();printControl.current=request;setPrinting(true);setPrintMessage('');
  try{await printPracticeSet(practice,documents,request.signal,setPrintMessage);}
  catch(error){setPrintMessage(error instanceof Error?error.message:'Could not prepare practice pages.');}
  finally{if(printControl.current===request){printControl.current=null;setPrinting(false);}}
 }
 const [tab,setTab]=useState(initialSection==='mock'?'mock':'questions');
 const [manualFile,setManualFile]=useState(''),[manualPage,setManualPage]=useState('1');
 const control=useRef<AbortController|null>(null);
 useEffect(()=>()=>{control.current?.abort();},[]);
 const papers=useMemo(()=>documents.filter(doc=>doc.kind==='paper'&&(!subject||doc.subjectId===subject)&&(!level||doc.level===level)).sort((a,b)=>b.year-a.year||a.label.localeCompare(b.label)),[documents,subject,level]);
 const selectedDocs=papers.filter(doc=>selected.includes(doc.id)),bytes=selectedDocs.reduce((sum,doc)=>sum+doc.bytes,0);
 function filters(nextSubject:string,nextLevel:string){setSubject(nextSubject);setLevel(nextLevel);setPage(0);setSelected([]);setSummary(null);setManualFile('');}
 function toggle(id:string,on:boolean){setSummary(null);setSelected(previous=>on?[...previous,id].slice(0,8):previous.filter(value=>value!==id));}
 async function run(batch:readonly PaperDocument[]=selectedDocs){
  if(control.current||!searchTerms(query,mode)||!batch.length||batch.reduce((sum,doc)=>sum+doc.bytes,0)>64*1024*1024)return;
  const request=new AbortController();control.current=request;setBusy(true);setSummary(null);setMessage('');
  try{const result=await scanQuestions(batch,query,mode,request.signal,setMessage,undefined,difficulty);if(control.current===request)setSummary(result);}
  catch(error){setMessage(error instanceof Error?error.message:'Question search could not be completed.');}
  finally{if(control.current===request){control.current=null;setBusy(false);}}
 }
 function searchBatch(target:number){
  const batch=batchForPage(papers,target);
  setPage(target);setSelected(batch.selected.map(doc=>doc.id));setSummary(null);
  if(!batch.selected.length){setMessage('No searchable PDFs in this batch within the size limits. Choose another batch.');return;}
  void run(batch.selected);
 }
 function add(hit:QuestionHit){setPractice(previous=>addPracticePage(previous,hit,documents));}
 function exportPractice(){
  if(!practice.length)return;
  const url=URL.createObjectURL(new Blob([practiceList(practice,documents)],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='study-practice-set.txt';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section className="sl-card sl-stack" aria-label="Question finder and practice builder">
  <h2>Question finder and practice builder</h2>
  <Segmented label="Question workspace" options={[{id:'questions',label:'Find questions'},{id:'mock',label:'Build practice set ('+practice.length+')'}]} value={tab} onChange={setTab}/>
  <div className="planner-fields">
   <SelectField label="Question subject" options={[{id:'',label:'All subjects'},...subjects.map(([id,label])=>({id,label}))]} value={subject} onChange={value=>filters(value,level)} disabled={busy}/>
   <SelectField label="Question level" options={[{id:'',label:'All levels'},{id:'higher',label:'Higher'},{id:'ordinary',label:'Ordinary'},{id:'foundation',label:'Foundation'},{id:'common',label:'Common'}]} value={level} onChange={value=>filters(subject,value)} disabled={busy}/>
  </div>
  {tab==='questions'?<>
   <p>Search the actual PDF text of selected papers. This is a keyword search, not an AI classification; it returns matching pages, not guaranteed question boundaries. Scanned pages without readable text may be missed.</p>
   <TextInput label="Search topic" value={query} maxLength={160} onChange={event=>{setQuery(event.target.value);setSummary(null);}} disabled={busy}/>
   <Segmented label="Match type" options={[{id:'phrase',label:'Exact phrase'},{id:'words',label:'All words'},{id:'topic',label:'Topic and related words'}]} value={mode} onChange={value=>{if(!busy){setMode(value==='topic'?'topic':value==='words'?'words':'phrase');setSummary(null);}}}/>
   <SelectField label="Estimated question length" options={[{id:'all',label:'Any length'},{id:'short',label:'Short'},{id:'extended',label:'Extended'}]} value={difficulty} onChange={value=>{setDifficulty(value==='short'||value==='extended'?value:'all');setSummary(null);}} disabled={busy}/>
   <p className="sl-help">Related words use the original topic alias catalogue and skip the cover page. Length is estimated from printed mark mentions and subpart counts, not a verified difficulty rating.</p>
   <p>{selectedDocs.length} of 8 papers selected · {(bytes/1048576).toFixed(1)} MB of 64 MB</p>
   <div className="sl-row"><Button variant="outline" disabled={busy} onClick={()=>{setSelected(batchForPage(papers,page).selected.map(doc=>doc.id));setSummary(null);}}>Select these papers</Button><Button variant="outline" disabled={busy} onClick={()=>{setSelected([]);setSummary(null);}}>Clear selection</Button></div>
   {papers.slice(page*8,(page+1)*8).map(doc=><Checkbox key={doc.id} label={doc.subjectName+' · '+doc.year+' · '+doc.label+' · '+doc.language} checked={selected.includes(doc.id)} disabled={busy||selected.length>=8&&!selected.includes(doc.id)} onChange={value=>toggle(doc.id,value)}/>)}
   {!papers.length&&<p>No papers match these filters.</p>}
   {papers.length>8&&<div className="sl-row"><Button variant="outline" disabled={busy||page===0} onClick={()=>setPage(value=>value-1)}>Previous search papers</Button><span>Page {page+1} of {Math.ceil(papers.length/8)}</span><Button variant="outline" disabled={busy||(page+1)*8>=papers.length} onClick={()=>setPage(value=>value+1)}>Next search papers</Button></div>}
   <div className="sl-row"><Button variant="outline" disabled={busy||!searchTerms(query,mode)||!batchForPage(papers,page).selected.length} onClick={()=>searchBatch(page)}>Search this batch automatically</Button><Button variant="outline" disabled={busy||!searchTerms(query,mode)||(page+1)*8>=papers.length} onClick={()=>searchBatch(page+1)}>Search next batch</Button><Button disabled={busy||!selectedDocs.length||!searchTerms(query,mode)||bytes>64*1024*1024} onClick={()=>void run()}>Search selected PDFs</Button>{busy&&<Button variant="outline" onClick={()=>control.current?.abort()}>Cancel search</Button>}</div>
   {batchForPage(papers,page).omitted>0&&<p className="sl-help">{batchForPage(papers,page).omitted} PDFs in this batch exceed the automatic size limits; select them separately if supported or open the original files.</p>}
   {busy&&<p role="status">{message}</p>}
   {!busy&&!summary&&message&&<p role="status">{message}</p>}
   {summary&&<section className="sl-stack" aria-label="Question search results"><h3>{summary.hits.length} matching pages</h3>
    <p>{summary.scanned} fully searched · {summary.partial} partial · {summary.failed} unavailable · {summary.emptyPages} pages without readable text{summary.cancelled?' · Search cancelled':''}.</p>
    {!summary.hits.length&&<p>No keyword matches in the text that was searched. Try another wording or other papers.</p>}
    {summary.hits.map(hit=>{const doc=documents.find(paper=>paper.id===hit.file);if(!doc)return null;return <article key={questionKey(hit)} className="sl-card sl-stack"><strong>{doc.subjectName} · {doc.year} · {doc.label} · Page {hit.page}</strong><p>{hit.snippet}</p>{hit.difficulty&&<p className="sl-help">Estimated length: {hit.difficulty}</p>}<div className="sl-row"><Button variant="outline" onClick={()=>onOpen(doc,hit.page)}>Open matching page</Button>{onMark&&<Button variant="outline" disabled={markingDisabled} onClick={()=>onMark(doc,hit.page)}>Mark an answer from this page</Button>}<Button variant="outline" disabled={practice.length>=40||practice.some(row=>questionKey(row)===questionKey(hit))} onClick={()=>add(hit)}>Add to practice set</Button></div></article>;})}
   </section>}
  </>:<>
   <p>Assemble up to 40 pages from official papers into a practice list. This does not create a new SEC paper or infer the marks for a question.</p>
   <SelectField label="Add paper to practice set" options={[{id:'',label:'Choose an exam paper'},...papers.slice(0,200).map(doc=>({id:doc.id,label:doc.subjectName+' · '+doc.year+' · '+doc.label+' · '+doc.language}))]} value={manualFile} onChange={setManualFile}/>
   <TextInput label="PDF page number" type="number" min={1} max={1000} value={manualPage} onChange={event=>setManualPage(event.target.value)}/>
   <Button variant="outline" disabled={!manualFile||!Number.isInteger(Number(manualPage))||Number(manualPage)<1||Number(manualPage)>1000||practice.length>=40} onClick={()=>add({file:manualFile,page:Number(manualPage),snippet:''})}>Add selected page</Button>
   {papers.length>200&&<p className="sl-help">Filter by subject or level to see more papers.</p>}
   {!practice.length&&<p>Your practice set is empty. Add pages from the question search or choose a paper manually.</p>}
   {practice.map((hit,index)=>{const doc=documents.find(p=>p.id===hit.file);if(!doc)return null;const move=(offset:number)=>setPractice(previous=>{const next=[...previous],target=index+offset;if(target<0||target>=next.length)return previous;const [item]=next.splice(index,1);next.splice(target,0,item!);return next;});return <article key={questionKey(hit)} className="sl-card sl-stack"><strong>{index+1}. {doc.subjectName} · {doc.year} · {doc.label} · Page {hit.page}</strong><a href={documentUrl(doc)+'#page='+hit.page} target="_blank" rel="noopener noreferrer">Open original PDF page</a><div className="sl-row"><Button variant="outline" disabled={index===0} onClick={()=>move(-1)}>Move up</Button><Button variant="outline" disabled={index===practice.length-1} onClick={()=>move(1)}>Move down</Button><Button variant="outline" onClick={()=>setPractice(previous=>previous.filter(row=>questionKey(row)!==questionKey(hit)))}>Remove page</Button></div></article>;})}
   <div className="sl-row"><Button disabled={!practice.length} onClick={exportPractice}>Download practice list</Button><Button disabled={!practice.length||printing} onClick={()=>void printPages()}>Print selected PDF pages</Button>{printing&&<Button variant="outline" onClick={()=>printControl.current?.abort()}>Cancel print preparation</Button>}</div>
   {printMessage&&<p role="status">{printMessage}</p>}
   <p className="sl-help">Print uses complete selected source pages, including their original instructions and numbering. Choose Save as PDF in your browser print dialog to retain a copy.</p>
   <p className="sl-help">The list stays in this tab until downloaded. Manually entered page numbers must be checked against the actual PDF.</p>
  </>}
 </section>;
}
