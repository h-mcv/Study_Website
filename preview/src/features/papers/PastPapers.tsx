import {paperSectionFor} from '../../workspace-navigation';
import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {ParityContext} from '../../parity/presentation';
import {NativeButton} from '../../ui/native-controls';
import { Button, SelectField, TextInput, Segmented } from '../../ui/controls';
import { documentUrl, manifestUrl, readPaperCatalogue, schemeMatches, suggestedScheme, type ExamCycle, type PaperDocument } from './paper-catalogue';
import {createGuestPaperService,type LegacyPaperReadPort,type LegacyPaperRecentsPort} from '../../data/legacy-paper-device';
import type { PaperAnswerService } from '../../data/paper-answer-service';
import { QuestionFinder } from './QuestionFinder';
import { PaperAnswers } from './PaperAnswers';
import { recentPapers, touchRecent, type RecentPaper } from './paper-workspace';
import {PaperResults} from './PaperResults';
import {PracticeMarking} from './PracticeMarking';
import {buildMarkingSource,type MarkingSource} from './marking-source.ts';
import type {ExamPrepSave} from '../exam-prep/exam-prep-history.ts';
import type {MockSave,MockCommand} from './mock-commands.ts';
import type {createStudyAiJson} from '../../data/study-ai-json.ts';
import type {PaperResultSave} from './paper-results.ts';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import { site, variant, liveRelease } from '../../site';

type State={status:'loading'}|{status:'error'}|{status:'ready';documents:PaperDocument[];skipped:number};
const PAGE_SIZE=24;
function PdfPanel({document,title,page}:{document:PaperDocument;title:string;page?:number}){
 const url=documentUrl(document)+(page?'#page='+page:'');
 return <section className="sl-stack paper-viewer" aria-label={title}>
  <h3>{title}</h3><p>{document.subjectName} · {document.year} · {document.label} · {document.language}</p>
  <a href={url} target="_blank" rel="noopener noreferrer">Open PDF in a new tab</a>
  <iframe className="paper-pdf" title={title+' PDF'} src={url} referrerPolicy="no-referrer"/>
  <p className="sl-help">If your browser cannot display this PDF inline, use the direct link.</p>
 </section>;
}
export function PastPapers({account,onDirtyChange,snapshot,savePaperResult,onGradePendingChange,markingRequest,onMarkingPendingChange,savePracticeResult,saveMock,onMockPendingChange,legacyDeviceRead,legacyRecentsRead,recentScope='guest'}:{account?:PaperAnswerService;legacyDeviceRead?:LegacyPaperReadPort;legacyRecentsRead?:LegacyPaperRecentsPort;recentScope?:string;onDirtyChange?:(dirty:boolean)=>void;snapshot?:LegacyStudySnapshot;savePaperResult?:PaperResultSave;onGradePendingChange?:((pending:boolean)=>void)|undefined;markingRequest?:ReturnType<typeof createStudyAiJson>;onMarkingPendingChange?:((pending:boolean)=>void)|undefined;savePracticeResult?:ExamPrepSave;saveMock?:(command:MockCommand,documents:readonly PaperDocument[])=>Promise<boolean>;onMockPendingChange?:((pending:boolean)=>void)|undefined}={}){
 const parity=!!useContext(ParityContext);
 const guestAnswers=useMemo(()=>parity&&!account?createGuestPaperService({getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value)},(liveRelease?'live:':'preview:')+variant,typeof navigator.locks==='undefined'?undefined:(key,action)=>navigator.locks.request(key,action)):undefined,[parity,account]);
 const answerStore=account??guestAnswers;
 const cycle:ExamCycle=variant==='jc'?'jc':'lc';
 const [browseCycle,setBrowseCycle]=useState<ExamCycle|null>(null),[subjectSearch,setSubjectSearch]=useState('');
 const [state,setState]=useState<State>({status:'loading'});
 const [loadVersion,setLoadVersion]=useState(0);
 const [subject,setSubject]=useState(''),[year,setYear]=useState(''),[level,setLevel]=useState(''),[language,setLanguage]=useState('');
 const [kind,setKind]=useState('paper'),[query,setQuery]=useState(''),[page,setPage]=useState(0);
 const recentKey=liveRelease?'studylc-react-live:'+cycle+':paper-recents:'+recentScope:'studylc-react-preview:'+cycle+':paper-recents';
 const [recentsMessage,setRecentsMessage]=useState('');
 const [recents,setRecents]=useState<RecentPaper[]>(()=>{try{const raw:unknown=JSON.parse(localStorage.getItem(recentKey)??'[]');return Array.isArray(raw)&&raw.length<=100?raw:[];}catch{return [];}});
 const [dirty,updateDirty]=useState(false);
 const setDirty=useCallback((value:boolean)=>{updateDirty(value);onDirtyChange?.(value);},[onDirtyChange]);
 const [gradePending,setGradePending]=useState(false);
 const reportGrade=useCallback((pending:boolean)=>{setGradePending(pending);onGradePendingChange?.(pending);},[onGradePendingChange]);
 const [markingPending,setMarkingPending]=useState(false);
 const reportMarking=useCallback((pending:boolean)=>{setMarkingPending(pending);onMarkingPendingChange?.(pending);},[onMarkingPendingChange]);
 const [pdfPage,setPdfPage]=useState<number|undefined>(undefined);
 const [workspace,setWorkspace]=useState<string>(()=>paperSectionFor(location.search));
 const [markingSource,setMarkingSource]=useState<MarkingSource|undefined>(undefined);
 const [paper,setPaper]=useState<PaperDocument|null>(null),[scheme,setScheme]=useState<PaperDocument|null>(null);
 useEffect(()=>{
  let active=true;const abort=new AbortController();
  void (async()=>{
   try{
    const response=await fetch(manifestUrl,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('Unavailable');
    const text=await response.text();
    if(text.length>8_000_000)throw Error('Oversized catalogue');
    const raw:unknown=JSON.parse(text);
    const result=readPaperCatalogue(raw,cycle);
    if(parity){const other=readPaperCatalogue(raw,cycle==='lc'?'jc':'lc');result.documents.push(...other.documents);result.skipped=Math.max(result.skipped,other.skipped);}
    if(active)setState({status:'ready',...result});
   }catch{if(active)setState({status:'error'});}
  })();
  return()=>{active=false;abort.abort();};
 },[cycle,loadVersion,parity]);
 const docs=useMemo(()=>state.status==='ready'?state.documents:[],[state]);
 const browseDocs=parity?docs.filter(doc=>doc.cycle===(browseCycle??cycle)):docs;
 const subjects=[...new Map(browseDocs.map(doc=>[doc.subjectId,doc.subjectName]))].sort((a,b)=>a[1].localeCompare(b[1]));
 const years=[...new Set(browseDocs.filter(doc=>!subject||doc.subjectId===subject).map(doc=>doc.year))].sort((a,b)=>b-a);
 const languages=[...new Set(browseDocs.map(doc=>doc.language))].sort();
 const q=query.trim().toLowerCase();
 const results=browseDocs.filter(doc=>(!subject||doc.subjectId===subject)&&(!year||String(doc.year)===year)&&(!level||doc.level===level)&&(!language||doc.language===language)&&(!kind||doc.kind===kind)&&(!q||(doc.subjectName+' '+doc.year+' '+doc.label+' '+doc.language).toLowerCase().includes(q)));
 const matches=paper?schemeMatches(paper,docs):[];
 const candidates=matches.map(match=>match.document);
 const suggestion=paper?suggestedScheme(paper,docs):null;
 function markFrom(doc:PaperDocument,pageNumber?:number,preferred?:string){
  if(gradePending||markingPending)return;
  const source=buildMarkingSource(doc,docs,preferred??suggestedScheme(doc,docs)?.id,pageNumber);
  if(source){setMarkingSource(source);setWorkspace('ai-marking');}
 }
 const clearPage=()=>setPage(0);
 const visibleRecents=recentPapers(recents,docs);
 function recoverRecents(){
  if(!legacyRecentsRead||!window.confirm('The original recent-paper list is shared on this browser. Import it only if it is your own study history. Continue?'))return;
  const result=legacyRecentsRead(docs);
  if(result.status!=='ready'){setRecentsMessage(result.status==='foreign-cache'?'This browser has a different account marker. The original list was not read.':result.status==='absent'?'No original recent papers were found.':'The original list could not be verified. No data was changed.');return;}
  const next=recentPapers([...visibleRecents,...result.recents],docs);
  setRecents(next);
  try{localStorage.setItem(recentKey,JSON.stringify(next));setRecentsMessage('Original recent papers restored. The original list is unchanged.');}catch{setRecentsMessage('Original recent papers restored for this visit only. Browser storage is unavailable.');}
 }
 const canLeave=()=>!dirty||window.confirm('Leave this paper? Unexported answers will be lost.');
 const open=(doc:PaperDocument,pageNumber?:number)=>{
  if(paper?.id===doc.id){setPdfPage(pageNumber);return;}
  if(!canLeave())return;
  setPdfPage(pageNumber);
  const next=touchRecent(recents,doc,docs,Date.now());
  setRecents(next);
  try{localStorage.setItem(recentKey,JSON.stringify(next));}catch{/* In-memory recents still work. */}
  setPaper(doc);setScheme(null);setDirty(false);
 };
 const section=new URLSearchParams(location.search).get('section');
 function chooseCycle(next:ExamCycle|null){setBrowseCycle(next);setSubject('');setSubjectSearch('');setYear('');setLevel('');setLanguage('');setKind('paper');setQuery('');clearPage();}
 function chooseSubject(next:string){setSubject(next);setYear('');setLevel('');setLanguage('');setKind('paper');setQuery('');clearPage();}
 const archiveYears=[...new Set(results.map(doc=>doc.year))].sort((a,b)=>b-a);
 const heading=parity&&paper?paper.subjectName+' — '+paper.label:null;
 return <section className={parity?'parity-landing parity-papers sl-stack':'study-panel sl-stack'} aria-label="Past papers">
  {parity?<div className="page-header"><p className="muted">{paper?paper.cycle.toUpperCase()+' · '+paper.year:"Real state exam papers you can fill in right on screen — pick a level to get started."}</p></div>:<p>Browse the existing SEC document mirror for {cycle==='lc'?'Leaving Certificate':'Junior Cycle'}. The archive may not contain every document or edition.</p>}
  {!liveRelease&&section&&section!=='papers'&&section!=='questions'&&section!=='mock'&&section!=='marking'&&section!=='ai-marking'&&section!=='results'&&<div className="sl-notice" data-tone="info">The original {section==='questions'?'question finder':section==='mock'?'mock builder':section==='marking'?'marking workspace':'past-papers section'} is still available on the original website. This React view currently browses documents. <a href={site.origin+'/past-papers?section='+encodeURIComponent(section)}>Open original section</a></div>}
   <Segmented label="Past paper workspace" options={[{id:'papers',label:'Browse papers'},{id:'questions',label:'Find questions & practice sets'},{id:'marking',label:'Record results'},{id:'ai-marking',label:'AI answer correction'}].map(option=>({...option,disabled:(gradePending&&option.id!=='marking')||(markingPending&&option.id!=='ai-marking')}))} value={workspace} onChange={value=>{if(!gradePending&&!markingPending){if(value==='ai-marking')setMarkingSource(undefined);setWorkspace(value);}}}/>
   {workspace==='marking'&&(snapshot?<PaperResults snapshot={snapshot} onPendingChange={reportGrade} {...(savePaperResult?{save:savePaperResult}:{})}/>:<p>Sign in to record your past paper results. Use the marking schemes in Browse papers to calculate your grade.</p>)}
   {workspace==='ai-marking'&&<PracticeMarking key={markingSource?.paper.id+':'+markingSource?.page+':'+markingSource?.preferred} onPendingChange={reportMarking} {...(markingSource?{source:markingSource}:{})} {...(markingRequest?{request:markingRequest}:{})} {...(snapshot?{snapshot}:{})} {...(savePracticeResult?{save:savePracticeResult}:{})}/>}
  {state.status==='loading'?<p role="status">Loading exam archive…</p>:state.status==='error'?<div className="sl-stack"><p role="alert">The exam archive could not be loaded. No saved data has changed.</p><Button variant="outline" onClick={()=>{setState({status:'loading'});setLoadVersion(n=>n+1);}}>Retry archive</Button>{liveRelease?<a href="https://www.examinations.ie/" target="_blank" rel="noopener noreferrer">Open the official exam archive</a>:<a href={site.origin+'/past-papers'}>Open original past papers</a>}</div>:<>
   <div hidden={workspace!=='questions'}><QuestionFinder documents={browseDocs} initialSection={section??'questions'} onOpen={open} onMark={(doc,pageNumber)=>markFrom(doc,pageNumber)} markingDisabled={gradePending||markingPending} onMockPendingChange={onMockPendingChange} {...(snapshot?{snapshot}:{})} {...(saveMock?{saveMock:(command:Parameters<MockSave>[0])=>saveMock(command,browseDocs)}:{})}/></div>
   {parity?<div hidden={workspace!=='papers'||!!paper} className="sl-stack">
    {!browseCycle?<>{visibleRecents.length>0&&<section aria-label="Recently opened documents"><h2>Continue where you left off</h2><div className="exam-year-list">{visibleRecents.slice(0,5).map(recent=>{const doc=docs.find(d=>d.id===recent.file)!;return <div className="exam-paper-row" key={doc.id}><span>{doc.subjectName} — {doc.label} ({doc.year})</span><NativeButton type="button" className="button" onClick={()=>open(doc)}>Continue</NativeButton></div>;})}</div></section>}
    {legacyRecentsRead&&<div className="sl-row"><Button variant="outline" onClick={recoverRecents}>Restore original recent papers</Button>{recentsMessage&&<p role="status">{recentsMessage}</p>}</div>}
    <div className="exam-level-grid">{(['lc','jc'] as const).map(item=><NativeButton type="button" key={item} className="class-tile" onClick={()=>chooseCycle(item)}><strong>{item==='lc'?'Leaving Certificate':'Junior Cycle'}</strong><span className="class-tile-count">{docs.filter(d=>d.cycle===item&&d.kind==='paper').length} papers available</span></NativeButton>)}</div></>:!subject?<><NativeButton type="button" className="subject-page-back" onClick={()=>chooseCycle(null)}>← Back to levels</NativeButton><div className="page-header"><div><h2>{browseCycle==='lc'?'Leaving Certificate':'Junior Cycle'} — Past Papers</h2><p className="muted">Pick a subject.</p></div><TextInput label="Search subjects" value={subjectSearch} onChange={event=>setSubjectSearch(event.target.value)} type="search" placeholder="Search subjects…"/></div>
    <div className="class-grid">{subjects.filter(([,label])=>label.toLocaleLowerCase().includes(subjectSearch.trim().toLocaleLowerCase())).map(([id,label])=><NativeButton type="button" key={id} className="class-tile" onClick={()=>chooseSubject(id)}><strong>{label}</strong><span className="class-tile-count">{browseDocs.filter(d=>d.subjectId===id&&d.kind==='paper').length} papers</span></NativeButton>)}</div></>:<>
    <NativeButton type="button" className="subject-page-back" onClick={()=>chooseSubject('')}>← Back to subjects</NativeButton><div className="page-header"><div><h2>{subjects.find(([id])=>id===subject)?.[1]} — Past Papers</h2><p className="muted">Pick a paper to open it and start filling it in.</p></div></div>
    <div className="sl-row"><Button onClick={()=>setWorkspace('questions')}>Questions by topic</Button><Button variant="outline" onClick={()=>{setMarkingSource(undefined);setWorkspace('ai-marking');}}>AI answer correction</Button></div>
    <details className="prep-secondary-search"><summary>Filter documents</summary><div className="planner-fields">
      <SelectField label="Year" options={[{id:'',label:'All years'},...years.map(y=>({id:String(y),label:String(y)}))]} value={year} onChange={setYear}/>
      <SelectField label="Exam level" options={[{id:'',label:'All levels'},{id:'higher',label:'Higher'},{id:'ordinary',label:'Ordinary'},{id:'foundation',label:'Foundation'},{id:'common',label:'Common'}]} value={level} onChange={setLevel}/>
      <SelectField label="Language edition" options={[{id:'',label:'All editions'},...languages.map(id=>({id,label:id.replaceAll('-',' ')}))]} value={language} onChange={setLanguage}/>
      <SelectField label="Document type" options={[{id:'paper',label:'Exam papers'},{id:'scheme',label:'Marking schemes'},{id:'',label:'All documents'}]} value={kind} onChange={setKind}/>
    </div><TextInput label="Search exam documents" type="search" value={query} onChange={event=>setQuery(event.target.value)} onClear={()=>setQuery('')}/></details>
    <div className="exam-year-list">{archiveYears.length?archiveYears.map(y=><section className="exam-year-group" key={y} aria-label={'Papers for '+y}><h3>{y}</h3>{results.filter(doc=>doc.year===y).map(doc=>{const paired=suggestedScheme(doc,docs);return <div className="exam-paper-row" key={doc.id}><span>{doc.label} · {doc.language.replaceAll('-',' ')}</span><div className="sl-row">{paired&&<NativeButton type="button" className="button primary paper-scheme-button" onClick={()=>open(paired)}>Open marking scheme</NativeButton>}<NativeButton type="button" className="button primary" aria-label={'Open '+doc.subjectName+' '+doc.year+' '+doc.label+' '+doc.language} onClick={()=>open(doc)}>Open</NativeButton></div></div>;})}</section>):<p className="empty">No matching papers.</p>}</div>
    </>}
   </div>:<div hidden={workspace!=='papers'} className="sl-stack">
   {visibleRecents.length>0&&<section className="sl-card sl-stack" aria-label="Recently opened documents"><h2>Continue where you left off</h2>{visibleRecents.slice(0,5).map(recent=>{const doc=docs.find(d=>d.id===recent.file)!;return <Button key={doc.id} variant="outline" onClick={()=>open(doc)}>{doc.subjectName} · {doc.year} · {doc.label}</Button>;})}<p className="sl-help">Recent documents are stored separately for this preview and cycle.</p></section>}
   <div className="planner-fields">
    <SelectField label="Subject" options={[{id:'',label:'All subjects'},...subjects.map(([id,label])=>({id,label}))]} value={subject} onChange={v=>{setSubject(v);setYear('');clearPage();}}/>
    <SelectField label="Year" options={[{id:'',label:'All years'},...years.map(y=>({id:String(y),label:String(y)}))]} value={year} onChange={v=>{setYear(v);clearPage();}}/>
    <SelectField label="Exam level" options={[{id:'',label:'All levels'},{id:'higher',label:'Higher'},{id:'ordinary',label:'Ordinary'},{id:'foundation',label:'Foundation'},{id:'common',label:'Common'}]} value={level} onChange={v=>{setLevel(v);clearPage();}}/>
    <SelectField label="Language edition" options={[{id:'',label:'All editions'},...languages.map(id=>({id,label:id.replaceAll('-',' ')}))]} value={language} onChange={v=>{setLanguage(v);clearPage();}}/>
    <SelectField label="Document type" options={[{id:'paper',label:'Exam papers'},{id:'scheme',label:'Marking schemes'},{id:'',label:'All documents'}]} value={kind} onChange={v=>{setKind(v);clearPage();}}/>
   </div>
   <TextInput label="Search exam documents" type="search" value={query} onChange={event=>{setQuery(event.target.value);clearPage();}} onClear={()=>{setQuery('');clearPage();}}/>
   <p role="status">{results.length} matching documents{state.skipped?' · '+state.skipped+' invalid or duplicate records excluded':''}</p>
   <div className="app-tool-grid">{results.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE).map(doc=><article key={doc.id} className="sl-card sl-stack">
     <strong>{doc.subjectName} · {doc.year}</strong><p>{doc.label}</p><p className="sl-help">{doc.language.replaceAll('-',' ')} · {(doc.bytes/1048576).toFixed(2)} MB</p>
     <Button variant="outline" onClick={()=>open(doc)} aria-label={'Preview '+doc.subjectName+' '+doc.year+' '+doc.label+' '+doc.language}>Preview PDF</Button>
     <a href={documentUrl(doc)} target="_blank" rel="noopener noreferrer">Open PDF</a>
   </article>)}</div>
   {results.length>PAGE_SIZE&&<div className="sl-row"><Button variant="outline" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous page</Button><span>Page {page+1} of {Math.ceil(results.length/PAGE_SIZE)}</span><Button variant="outline" disabled={(page+1)*PAGE_SIZE>=results.length} onClick={()=>setPage(p=>p+1)}>Next page</Button></div>}
   </div>}
   {paper&&<section className="sl-card sl-stack" aria-label="Selected exam document">
    <div className="sl-row">{parity&&<NativeButton type="button" className="subject-page-back" onClick={()=>{if(canLeave()){setPaper(null);setScheme(null);setDirty(false);}}}>← Back to Past Papers</NativeButton>}<h2>{heading??'Selected document'}</h2><span className="sl-grow"/>{!parity&&<Button variant="outline" onClick={()=>{if(canLeave()){setPaper(null);setScheme(null);setDirty(false);}}}>Close document viewer</Button>}</div>
    {paper.kind==='paper'&&<>{suggestion&&<Button variant="outline" onClick={()=>setScheme(scheme?.id===suggestion.id?null:suggestion)}>{parity?(scheme?.id===suggestion.id?'Close Marking Scheme':'Marking Scheme'):(scheme?.id===suggestion.id?'Close suggested marking scheme':'Open suggested marking scheme')}</Button>}<SelectField label="Possible marking schemes" options={[{id:'',label:'Choose a scheme'},...matches.map(match=>({id:match.document.id,label:match.document.label+' · '+match.document.language+' · '+(match.explicit?'archive-linked':match.part==='same-component'?'matching component':match.part==='unnumbered'?'unnumbered scheme':'component unconfirmed')+' · '+match.document.id.split('/').at(-1)}))]} value={scheme?.id??''} onChange={v=>setScheme(candidates.find(doc=>doc.id===v)??null)}/><p className="sl-help">{candidates.length?(matches[0]?.sameLanguage?'Matches prefer the same language and paper component.':'Only other language editions are available. ' )+' Check the printed paper number, component and SEC code before marking. An unnumbered scheme may cover multiple papers.':'No compatible scheme is identified. Browse marking schemes separately or open the SEC archive.'}</p></>}
    {parity&&paper.kind==='paper'?<><div className="sl-row"><a href={documentUrl(paper)+(pdfPage?'#page='+pdfPage:'')} target="_blank" rel="noopener noreferrer">Open original PDF in a new tab</a><Button variant="outline" disabled={gradePending||markingPending} onClick={()=>markFrom(paper,pdfPage,scheme?.id)}>Mark a question from this paper</Button></div><div className={'parity-paper-viewers'+(scheme?' parity-paper-viewers-split':'')}><div className="parity-paper-editor"><PaperAnswers key={(account?'account:':'guest:')+paper.id} document={paper} {...(pdfPage?{requestedPage:pdfPage}:{})} dirty={dirty} onDirty={setDirty} {...(answerStore?{account:answerStore}:{})} deviceOnly={!!guestAnswers} {...(legacyDeviceRead?{legacyDeviceRead}:{})}/></div>{scheme&&<aside className="parity-paper-scheme"><PdfPanel document={scheme} title="Selected marking scheme"/></aside>}</div></>:<>
    <div className={'paper-viewers'+(scheme?' paper-viewers-split':'')}><PdfPanel document={paper} title={paper.kind==='paper'?'Exam paper':'Marking scheme'} {...(pdfPage?{page:pdfPage}:{})}/>{scheme&&<PdfPanel document={scheme} title="Selected marking scheme"/>}</div>
    {paper.kind==='paper'&&<Button variant="outline" disabled={gradePending||markingPending} onClick={()=>markFrom(paper,pdfPage,scheme?.id)}>Mark a question from this paper</Button>}
    {paper.kind==='paper'&&<PaperAnswers key={(account?'account:':'guest:')+paper.id} document={paper} {...(pdfPage?{requestedPage:pdfPage}:{})} dirty={dirty} onDirty={setDirty} {...(answerStore?{account:answerStore}:{})} deviceOnly={!!guestAnswers} {...(legacyDeviceRead?{legacyDeviceRead}:{})}/>}
    </>}
   </section>}
  </>}
  <p className="sl-help">{account?'Save answers to your verified account after checking the saved version. Use the official marking scheme to calculate and record your grade.':parity?'Guest answers are saved in this browser only. Sign in to synchronise account work and record results.':'Sign in to synchronise answers and record manually marked results. Positioned editing is optional in this preview.'}</p><a href="https://www.examinations.ie/" target="_blank" rel="noopener noreferrer">State Examinations Commission</a>
 </section>;
}
