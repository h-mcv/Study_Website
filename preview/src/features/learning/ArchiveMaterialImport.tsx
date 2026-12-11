import {useEffect,useRef,useState} from 'react';
import {Button,SelectField,TextInput} from '../../ui/controls';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {type ExamCycle,type PaperDocument,schemeMatches,documentUrl} from '../papers/paper-catalogue';
import {loadMaterialArchive,extractArchiveMaterial,type ArchiveImportDraft} from './archive-material';
import {archiveSelection} from './exam-evidence';
import {findIndexedQuestions,indexedQuestionDraft} from './exam-question-index';

export function ArchiveMaterialImport({request,onUse,subjectKeys}:{subjectKeys?:readonly string[]|undefined;request:ReturnType<typeof createStudyAiJson>|undefined;onUse:(draft:ArchiveImportDraft)=>void}){
 const [cycle,setCycle]=useState<ExamCycle>('lc'),[docs,setDocs]=useState<PaperDocument[]>([]),[subject,setSubject]=useState(''),[paperId,setPaperId]=useState(''),[schemeId,setSchemeId]=useState(''),[paperPage,setPaperPage]=useState('1'),[schemePage,setSchemePage]=useState('1'),[drafts,setDrafts]=useState<ArchiveImportDraft[]>([]),[schemeText,setSchemeText]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [paperEnd,setPaperEnd]=useState(''),[schemeEnd,setSchemeEnd]=useState('');
 const [topicSearch,setTopicSearch]=useState(''),[indexedId,setIndexedId]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 function cancel(){pending.current?.abort();pending.current=null;setBusy(false);}
 function reset(){setDrafts([]);setSchemeText('');setMessage('');}
 async function load(){
  if(pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);reset();setDocs([]);setSubject('');setPaperId('');setSchemeId('');setIndexedId('');setPaperEnd('');setSchemeEnd('');
  try{const rows=await loadMaterialArchive(cycle,controller.signal);if(pending.current===controller&&!controller.signal.aborted)setDocs(rows);}
  catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Archive catalogue unavailable.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 const papers=docs.filter(d=>d.kind==='paper'&&(!subjectKeys||subjectKeys.includes(d.subjectId))),subjects=[...new Map(papers.map(d=>[d.subjectId,d.subjectName])).entries()];
 const indexed=findIndexedQuestions(docs,subject,topicSearch).filter(r=>!subjectKeys||subjectKeys.includes(r.paper.subjectId));
 const selectedIndex=indexed.find(r=>r.entry.id===indexedId);
 const paper=papers.find(d=>d.id===paperId),schemes=paper?schemeMatches(paper,docs).map(m=>m.document):[],scheme=schemes.find(d=>d.id===schemeId);
 const validPage=(s:string)=>Number.isInteger(Number(s))&&Number(s)>=1&&Number(s)<=1000;
 const validEnd=(start:string,end:string)=>!end.trim()||validPage(end)&&validPage(start)&&Number(end)>Number(start)&&Number(end)-Number(start)<6;
 const validRange=validPage(paperPage)&&validPage(schemePage)&&validEnd(paperPage,paperEnd)&&validEnd(schemePage,schemeEnd);
 async function extract(){
  if(!request||!paper||!scheme||!validRange||paperEnd.trim()||schemeEnd.trim()||pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);reset();
  try{const result=await extractArchiveMaterial(paper,scheme,Number(paperPage),Number(schemePage),request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'&&'drafts' in result&&result.drafts&&result.schemeText){setDrafts(result.drafts);setSchemeText(result.schemeText);if(!result.drafts.length)setMessage('No readable questions found on this page.');}
   else setMessage('Extraction unavailable. Check the original pages or import manually.');
  }catch(e){if(pending.current===controller&&!controller.signal.aborted)setMessage(e instanceof Error?e.message:'Archive extraction unavailable.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 return <div className="sl-card sl-stack" aria-label="Import from SEC archive"><h5>Import from past papers</h5><p className="sl-help">Choose the original examination and compatible marking scheme. Optional AI extraction sends only the selected question page. You can instead prepare a manual reference without AI. Check diagrams, missing text and the relevant scheme excerpt yourself.</p>
  <SelectField label="Exam cycle" value={cycle} disabled={busy} options={[{id:'lc',label:'Leaving Certificate'},{id:'jc',label:'Junior Cycle'}]} onChange={v=>{if(v==='lc'||v==='jc'){setCycle(v);setIndexedId('');setDocs([]);setSubject('');setPaperId('');setSchemeId('');setPaperEnd('');setSchemeEnd('');reset();}}}/>
  <Button disabled={busy} variant="outline" onClick={()=>void load()}>Load exam catalogue</Button>
  {docs.length>0&&<details className="sl-disclosure"><summary>Browse indexed questions by topic</summary><p className="sl-help">The index contains source-checked page references, marks and editorial topics. Topic labels are for discovery, not hints during assessment. Confirm original pages and class coverage before importing.</p><TextInput label="Search indexed topics or year" value={topicSearch} disabled={busy} onChange={e=>{setTopicSearch(e.target.value);setIndexedId('');}}/><SelectField label="Indexed question" value={indexedId} disabled={busy} options={[{id:'',label:'Choose indexed question'},...indexed.map(({entry,paper})=>({id:entry.id,label:paper.subjectName+' · '+paper.year+' · '+entry.reference+' · '+entry.topics[0]+' · '+entry.marks+' marks'}))]} onChange={v=>{const match=indexed.find(r=>r.entry.id===v);setIndexedId(v);if(match){setSubject(match.paper.subjectId);setPaperId(match.paper.id);setSchemeId(match.scheme.id);setPaperPage(String(match.entry.paperPage));setSchemePage(String(match.entry.schemePage));setPaperEnd(match.entry.paperEndPage===undefined?'':String(match.entry.paperEndPage));setSchemeEnd(match.entry.schemeEndPage===undefined?'':String(match.entry.schemeEndPage));reset();}}}/>{indexed.length===0&&<p>No indexed questions match. Use the full archive below.</p>}{selectedIndex&&<><p>{selectedIndex.entry.topics.join(' · ')} · {selectedIndex.entry.marks} marks · {selectedIndex.entry.minutes} min suggested</p><p className="sl-help">Paper PDF page{selectedIndex.entry.paperEndPage?'s':''} {selectedIndex.entry.paperPage}{selectedIndex.entry.paperEndPage?'–'+selectedIndex.entry.paperEndPage:''} · scheme PDF page{selectedIndex.entry.schemeEndPage?'s':''} {selectedIndex.entry.schemePage}{selectedIndex.entry.schemeEndPage?'–'+selectedIndex.entry.schemeEndPage:''}. Pages may contain neighbouring questions. For multi-page questions use the indexed reference or bulk import to retain the full page range. Use only {selectedIndex.entry.reference}. {selectedIndex.entry.requiresOriginalPage?'Check all diagrams, tables and visual requirements. ':''}Topic tags do not establish curriculum coverage.</p><Button variant="outline" disabled={busy} onClick={()=>{const draft=indexedQuestionDraft(selectedIndex.entry,docs);if(draft)onUse(draft);}}>Use indexed question reference</Button></>}</details>}
  {docs.length>0&&subjects.length===0&&<p role="status">No examination papers for this subject in the selected cycle.</p>}
  {!!subjects.length&&<SelectField label="Archive subject" value={subject} disabled={busy} options={[{id:'',label:'Choose subject'},...subjects.map(([id,label])=>({id,label}))]} onChange={v=>{setSubject(v);setIndexedId('');setPaperId('');setSchemeId('');reset();}}/>}
  {subject&&<SelectField label="Examination paper" value={paperId} disabled={busy} options={[{id:'',label:'Choose paper'},...papers.filter(d=>d.subjectId===subject).map(d=>({id:d.id,label:d.year+' · '+d.label+' · '+d.language}))]} onChange={v=>{setPaperId(v);setIndexedId('');setSchemeId('');setPaperEnd('');setSchemeEnd('');reset();}}/>}
  {paper&&<><a href={documentUrl(paper)+(validPage(paperPage)?'#page='+Number(paperPage):'')} target="_blank" rel="noreferrer">Open original examination paper</a><TextInput label="Paper PDF page number" type="number" min={1} max={1000} value={paperPage} disabled={busy} onChange={e=>{setPaperPage(e.target.value);setIndexedId('');reset();}}/><TextInput label="Last question PDF page (optional)" type="number" min={1} max={1000} value={paperEnd} disabled={busy} onChange={e=>{setPaperEnd(e.target.value);setIndexedId('');reset();}}/><SelectField label="Compatible marking scheme" value={schemeId} disabled={busy} options={[{id:'',label:'Choose scheme'},...schemes.map(d=>({id:d.id,label:d.label+' · '+d.language}))]} onChange={v=>{setSchemeId(v);setIndexedId('');setSchemeEnd('');reset();}}/></>}
  {scheme&&<><a href={documentUrl(scheme)+(validPage(schemePage)?'#page='+Number(schemePage):'')} target="_blank" rel="noreferrer">Open original marking scheme</a><TextInput label="Marking scheme PDF page number" type="number" min={1} max={1000} value={schemePage} disabled={busy} onChange={e=>{setSchemePage(e.target.value);setIndexedId('');reset();}}/><TextInput label="Last marking scheme PDF page (optional)" type="number" min={1} max={1000} value={schemeEnd} disabled={busy} onChange={e=>{setSchemeEnd(e.target.value);setIndexedId('');reset();}}/><p className="sl-help">Choose up to six consecutive pages per document. Use the complete question and scheme ranges; multi-page AI extraction is available through the indexed batch workflow only.</p><Button variant="outline" disabled={busy||!validRange} onClick={()=>{const archive=archiveSelection(paper!,scheme,Number(schemePage),Number(paperPage),paperEnd.trim()?Number(paperEnd):undefined,schemeEnd.trim()?Number(schemeEnd):undefined);if(archive)onUse({archive,row:{reference:'',prompt:'',workings:'',solution:'',maxMarks:null,teacherMarks:null,uncertain:true,notes:'Enter the exact question reference and wording, then review the relevant marking guidance.'}});}}>Use selected pages manually</Button>{request&&<Button disabled={busy||!!paperEnd.trim()||!!schemeEnd.trim()||!validRange} onClick={()=>void extract()}>Extract selected question page</Button>}</>}
  {busy&&<Button variant="outline" onClick={cancel}>Cancel</Button>}{message&&<p role="status">{message}</p>}
  {schemeText&&<details><summary>Original selected scheme page text</summary><p style={{whiteSpace:'pre-wrap'}}>{schemeText}</p></details>}
  {drafts.map((draft,i)=><div className="sl-card sl-stack" key={i}><strong>{draft.row.reference||'Reference missing'}</strong><p style={{whiteSpace:'pre-wrap'}}>{draft.row.prompt||'Missing question wording'}</p><p className="sl-help">{draft.row.notes||'Verify the complete question and required diagram.'}</p><Button variant="outline" onClick={()=>onUse(draft)}>Review in question editor</Button></div>)}
 </div>;
}
