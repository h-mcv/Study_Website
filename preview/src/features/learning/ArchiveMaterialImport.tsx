import {useEffect,useRef,useState} from 'react';
import {Button,SelectField,TextInput} from '../../ui/controls';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {type ExamCycle,type PaperDocument,schemeMatches,documentUrl} from '../papers/paper-catalogue';
import {loadMaterialArchive,extractArchiveMaterial,type ArchiveImportDraft} from './archive-material';
import {archiveSelection} from './exam-evidence';
import {findIndexedQuestions,indexedQuestionDraft} from './exam-question-index';
import {scanArchiveHeadings,type ArchiveHeadingCandidate} from './archive-heading-scan';

export function ArchiveMaterialImport({request,onUse,subjectKeys}:{subjectKeys?:readonly string[]|undefined;request:ReturnType<typeof createStudyAiJson>|undefined;onUse:(draft:ArchiveImportDraft)=>void}){
 const [cycle,setCycle]=useState<ExamCycle>('lc'),[docs,setDocs]=useState<PaperDocument[]>([]),[subject,setSubject]=useState(''),[paperId,setPaperId]=useState(''),[schemeId,setSchemeId]=useState(''),[paperPage,setPaperPage]=useState('1'),[schemePage,setSchemePage]=useState('1'),[drafts,setDrafts]=useState<ArchiveImportDraft[]>([]),[schemeText,setSchemeText]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [paperEnd,setPaperEnd]=useState(''),[schemeEnd,setSchemeEnd]=useState('');
 const [topicSearch,setTopicSearch]=useState(''),[indexedId,setIndexedId]=useState('');
 const [scan,setScan]=useState<{paperId:string;schemeId:string;candidates:ArchiveHeadingCandidate[];paperPages:number;schemePages:number}|null>(null),[scanRef,setScanRef]=useState('');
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
 const currentScan=scan?.paperId===paperId&&scan?.schemeId===schemeId?scan:null;
 const scanCandidate=currentScan?.candidates.find(c=>c.reference===scanRef);
 const validPage=(s:string)=>Number.isInteger(Number(s))&&Number(s)>=1&&Number(s)<=1000;
 const validEnd=(start:string,end:string)=>!end.trim()||validPage(end)&&validPage(start)&&Number(end)>Number(start)&&Number(end)-Number(start)<6;
 const validRange=validPage(paperPage)&&validPage(schemePage)&&validEnd(paperPage,paperEnd)&&validEnd(schemePage,schemeEnd);
 async function scanHeadings(){
  if(!paper||!scheme||busy||pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setScan(null);setScanRef('');setMessage('');
  try{
   const result=await scanArchiveHeadings(paper,scheme,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   setScan({paperId:paper.id,schemeId:scheme.id,...result});
   setMessage(result.candidates.length?'Possible question headings found. These are starting locations, not confirmed complete questions.':'No recognised question headings. Continue with manual page selection.');
  }catch(e){if(pending.current===controller&&!controller.signal.aborted)setMessage(e instanceof Error?e.message:'Heading scan unavailable. Use manual selection.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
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
  {docs.length>0&&<details className="sl-disclosure"><summary>Browse indexed questions by topic</summary><p className="sl-help">The index contains source-checked page references, marks and editorial topics. Topic labels are for discovery, not hints during assessment. Confirm original pages and class coverage before importing.</p><TextInput label="Search indexed topics or year" value={topicSearch} disabled={busy} onChange={e=>{setTopicSearch(e.target.value);setIndexedId('');}}/><SelectField label="Indexed question" value={indexedId} disabled={busy} options={[{id:'',label:'Choose indexed question'},...indexed.map(({entry,paper})=>({id:entry.id,label:paper.subjectName+' · '+paper.year+' · '+entry.reference+' · '+entry.topics[0]+' · '+entry.marks+' marks'}))]} onChange={v=>{const match=indexed.find(r=>r.entry.id===v);setIndexedId(v);setScanRef('');if(match){setSubject(match.paper.subjectId);setPaperId(match.paper.id);setSchemeId(match.scheme.id);setPaperPage(String(match.entry.paperPage));setSchemePage(String(match.entry.schemePage));setPaperEnd(match.entry.paperEndPage===undefined?'':String(match.entry.paperEndPage));setSchemeEnd(match.entry.schemeEndPage===undefined?'':String(match.entry.schemeEndPage));reset();}}}/>{indexed.length===0&&<p>No indexed questions match. Use the full archive below.</p>}{selectedIndex&&<><p>{selectedIndex.entry.topics.join(' · ')} · {selectedIndex.entry.marks} marks · {selectedIndex.entry.minutes} min suggested</p><p className="sl-help">Paper PDF page{selectedIndex.entry.paperEndPage?'s':''} {selectedIndex.entry.paperPage}{selectedIndex.entry.paperEndPage?'–'+selectedIndex.entry.paperEndPage:''} · scheme PDF page{selectedIndex.entry.schemeEndPage?'s':''} {selectedIndex.entry.schemePage}{selectedIndex.entry.schemeEndPage?'–'+selectedIndex.entry.schemeEndPage:''}. Pages may contain neighbouring questions. For multi-page questions use the indexed reference or bulk import to retain the full page range. Use only {selectedIndex.entry.reference}. {selectedIndex.entry.requiresOriginalPage?'Check all diagrams, tables and visual requirements. ':''}Topic tags do not establish curriculum coverage.</p><Button variant="outline" disabled={busy} onClick={()=>{const draft=indexedQuestionDraft(selectedIndex.entry,docs);if(draft)onUse(draft);}}>Use indexed question reference</Button></>}</details>}
  {docs.length>0&&subjects.length===0&&<p role="status">No examination papers for this subject in the selected cycle.</p>}
  {!!subjects.length&&<SelectField label="Archive subject" value={subject} disabled={busy} options={[{id:'',label:'Choose subject'},...subjects.map(([id,label])=>({id,label}))]} onChange={v=>{setSubject(v);setIndexedId('');setPaperId('');setSchemeId('');reset();}}/>}
  {subject&&<SelectField label="Examination paper" value={paperId} disabled={busy} options={[{id:'',label:'Choose paper'},...papers.filter(d=>d.subjectId===subject).map(d=>({id:d.id,label:d.year+' · '+d.label+' · '+d.language}))]} onChange={v=>{setPaperId(v);setIndexedId('');setSchemeId('');setPaperEnd('');setSchemeEnd('');reset();}}/>}
  {paper&&<><a href={documentUrl(paper)+(validPage(paperPage)?'#page='+Number(paperPage):'')} target="_blank" rel="noreferrer">Open original examination paper</a><TextInput label="Paper PDF page number" type="number" min={1} max={1000} value={paperPage} disabled={busy} onChange={e=>{setPaperPage(e.target.value);setIndexedId('');reset();}}/><TextInput label="Last question PDF page (optional)" type="number" min={1} max={1000} value={paperEnd} disabled={busy} onChange={e=>{setPaperEnd(e.target.value);setIndexedId('');reset();}}/><SelectField label="Compatible marking scheme" value={schemeId} disabled={busy} options={[{id:'',label:'Choose scheme'},...schemes.map(d=>({id:d.id,label:d.label+' · '+d.language}))]} onChange={v=>{setSchemeId(v);setIndexedId('');setSchemeEnd('');reset();}}/></>}
  {scheme&&<><Button variant="outline" disabled={busy} onClick={()=>void scanHeadings()}>Find possible question headings locally</Button>{currentScan&&<details className="sl-disclosure" open><summary>Unreviewed heading locations · {currentScan.candidates.length} questions</summary><p className="sl-help">Scanned {currentScan.paperPages} paper and {currentScan.schemePages} scheme pages locally. Missing, repeated or misleading headers are possible. Check all original pages, continuations and marks.</p><SelectField label="Detected question heading" value={scanRef} disabled={busy} options={[{id:'',label:'Choose a possible heading'},...currentScan.candidates.map(c=>({id:c.reference,label:c.reference+' · paper page '+c.paperStarts.join(', ')}))]} onChange={v=>{setScanRef(v);setIndexedId('');const found=currentScan.candidates.find(c=>c.reference===v);if(found){if(found.paperStarts.length===1)setPaperPage(String(found.paperStarts[0]));setPaperEnd('');if(found.schemeStarts.length===1)setSchemePage(String(found.schemeStarts[0]));setSchemeEnd('');reset();}}}/>{scanCandidate&&<><p>Paper heading pages: {scanCandidate.paperStarts.join(', ')}</p><p>Scheme heading pages: {scanCandidate.schemeStarts.join(', ')||'No reliable match; locate manually'}</p><p>{scanCandidate.marks===undefined?'Marks not detected; check the scheme.':scanCandidate.marks+' marks detected from a scheme heading; verify manually.'}</p><p className="sl-help">Select the exact start and last page for both documents below. No automatic question or scope confirmation.</p></>}</details>}<a href={documentUrl(scheme)+(validPage(schemePage)?'#page='+Number(schemePage):'')} target="_blank" rel="noreferrer">Open original marking scheme</a><TextInput label="Marking scheme PDF page number" type="number" min={1} max={1000} value={schemePage} disabled={busy} onChange={e=>{setSchemePage(e.target.value);setIndexedId('');reset();}}/><TextInput label="Last marking scheme PDF page (optional)" type="number" min={1} max={1000} value={schemeEnd} disabled={busy} onChange={e=>{setSchemeEnd(e.target.value);setIndexedId('');reset();}}/><p className="sl-help">Choose up to six consecutive pages per document. Use the complete question and scheme ranges; multi-page AI extraction is available through the indexed batch workflow only.</p><Button variant="outline" disabled={busy||!validRange} onClick={()=>{const archive=archiveSelection(paper!,scheme,Number(schemePage),Number(paperPage),paperEnd.trim()?Number(paperEnd):undefined,schemeEnd.trim()?Number(schemeEnd):undefined);if(archive)onUse({archive,row:{reference:scanCandidate?.reference??'',prompt:'',workings:'',solution:'',maxMarks:scanCandidate?.marks??null,teacherMarks:null,uncertain:true,notes:'Enter the exact question reference and wording, then review the relevant marking guidance.'}});}}>Use selected pages manually</Button>{request&&<Button disabled={busy||!!paperEnd.trim()||!!schemeEnd.trim()||!validRange} onClick={()=>void extract()}>Extract selected question page</Button>}</>}
  {busy&&<Button variant="outline" onClick={cancel}>Cancel</Button>}{message&&<p role="status">{message}</p>}
  {schemeText&&<details><summary>Original selected scheme page text</summary><p style={{whiteSpace:'pre-wrap'}}>{schemeText}</p></details>}
  {drafts.map((draft,i)=><div className="sl-card sl-stack" key={i}><strong>{draft.row.reference||'Reference missing'}</strong><p style={{whiteSpace:'pre-wrap'}}>{draft.row.prompt||'Missing question wording'}</p><p className="sl-help">{draft.row.notes||'Verify the complete question and required diagram.'}</p><Button variant="outline" onClick={()=>onUse(draft)}>Review in question editor</Button></div>)}
 </div>;
}
