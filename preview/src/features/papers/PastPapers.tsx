import {TopicBank,ArchiveSearch} from './TopicBank';
import {paperSectionFor} from '../../workspace-navigation';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {ListeningPanel} from '../listening/ListeningPanel';
import {linkedPaper} from '../listening/listening-papers';
import {ParityContext} from '../../parity/presentation';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import { Button, SelectField, TextInput, Segmented } from '../../ui/controls';
import { browseSubjectId, documentUrl, manifestUrl, readPaperCatalogue, schemeMatches, suggestedScheme, type ExamCycle, type PaperDocument } from './paper-catalogue';
import {createGuestPaperService,type LegacyPaperReadPort,type LegacyPaperRecentsPort} from '../../data/legacy-paper-device';
import type { PaperAnswerService } from '../../data/paper-answer-service';
import { QuestionFinder } from './QuestionFinder';
import {NativeSchemeViewer} from './NativeSchemeViewer';
import { PaperAnswers } from './PaperAnswers';
import {PaperMarking} from './PaperMarking';
import type {PaperDraft} from './paper-workspace';
import {ExamGenerator} from './ExamGenerator';
import {subjectExamTemplates,unavailableExamReason} from './exam-generator';
import type {AiPaperCloud} from './generated-exam-cloud.ts';
import {listAiPapers,aiPaperFiles,type SavedAiPaper} from './generated-exam-store.ts';
import { recentPapers, touchRecent, type RecentPaper } from './paper-workspace';
import {PaperResults} from './PaperResults';
import {PracticeMarking} from './PracticeMarking';
import {buildMarkingSource,type MarkingSource} from './marking-source.ts';
import type {ExamPrepSave} from '../exam-prep/exam-prep-history.ts';
import type {MockSave,MockCommand} from './mock-commands.ts';
import type {createStudyAiJson} from '../../data/study-ai-json.ts';
import type {PaperResultSave} from './paper-results.ts';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {localArchiveFiles,readLocalArchivePdf} from './local-paper-archive';
import { site, variant, liveRelease } from '../../site';
import './legacy-paper-archive.css';

type State={status:'loading'}|{status:'error'}|{status:'ready';documents:PaperDocument[];searchable:PaperDocument[];skipped:number};
const PAGE_SIZE=24;
function PdfPanel({document,title,page,localFile}:{document:PaperDocument;title:string;page?:number;localFile?:File|undefined}){
 const [localUrl,setLocalUrl]=useState(''),[localError,setLocalError]=useState('');
 useEffect(()=>{
  let active=true,objectUrl='';
  setLocalUrl('');setLocalError('');
  if(localFile)void readLocalArchivePdf(localFile,32*1024*1024).then(()=>{
   if(active){objectUrl=URL.createObjectURL(new Blob([localFile],{type:'application/pdf'}));setLocalUrl(objectUrl);}
  }).catch(()=>{if(active)setLocalError('The selected local marking scheme could not be opened.');});
  return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[localFile]);
 const baseUrl=localUrl||(document.generated?'':documentUrl(document));
 const url=baseUrl+(baseUrl&&page?'#page='+page:'');
 return <section className="sl-stack paper-viewer" aria-label={title}>
  <h3>{title}</h3><p>{document.subjectName} · {document.year} · {document.label} · {document.language}</p>
  <a href={url} target="_blank" rel="noopener noreferrer">Open PDF in a new tab</a>
  <iframe className="paper-pdf" title={title+' PDF'} src={url} referrerPolicy="no-referrer"/>
  {localError&&<p role="status">{localError}</p>}
  <p className="sl-help">If your browser cannot display this PDF inline, use the direct link.</p>
 </section>;
}
export function PastPapers({account,onDirtyChange,snapshot,savePaperResult,onGradePendingChange,markingRequest,onMarkingPendingChange,savePracticeResult,saveMock,onMockPendingChange,legacyDeviceRead,legacyRecentsRead,aiPaperCloud,recentScope='guest'}:{account?:PaperAnswerService;legacyDeviceRead?:LegacyPaperReadPort;legacyRecentsRead?:LegacyPaperRecentsPort;recentScope?:string;aiPaperCloud?:AiPaperCloud;onDirtyChange?:(dirty:boolean)=>void;snapshot?:LegacyStudySnapshot;savePaperResult?:PaperResultSave;onGradePendingChange?:((pending:boolean)=>void)|undefined;markingRequest?:ReturnType<typeof createStudyAiJson>;onMarkingPendingChange?:((pending:boolean)=>void)|undefined;savePracticeResult?:ExamPrepSave;saveMock?:(command:MockCommand,documents:readonly PaperDocument[])=>Promise<boolean>;onMockPendingChange?:((pending:boolean)=>void)|undefined}={}){
 const parity=!!useContext(ParityContext);
 const guestAnswers=useMemo(()=>parity&&!account?createGuestPaperService({getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value)},(liveRelease?'live:':'preview:')+variant,typeof navigator.locks==='undefined'?undefined:(key,action)=>navigator.locks.request(key,action)):undefined,[parity,account]);
 const answerStore=account??guestAnswers;
 const cycle:ExamCycle=variant==='jc'?'jc':'lc';
 const [subjectSearch,setSubjectSearch]=useState('');
 const [state,setState]=useState<State>({status:'loading'});
 const [folder,setFolder]=useState<ReadonlyMap<string,File>|null>(null),[folderMessage,setFolderMessage]=useState('');
 const localManifest=folder?.get('manifest.json');
 function connectFolder(files:FileList|null){
  if(!files?.length)return;
  const archive=localArchiveFiles(files);
  if(![...archive.keys()].some(path=>path.endsWith('.pdf'))){setFolderMessage('Choose the unzipped archive folder containing the lc or jc folders.');return;}
  setFolder(archive);setFolderMessage('');
 }
 const folderControl=<><div className="exam-archive-optional-link">
  <span>{folder?'Using your own local copy of these papers when the online file is unavailable.':'Papers load automatically online. Prefer your own local copies instead?'}</span>
  <label className="button ghost">{folder?'Change folder':'Connect a folder'}<NativeInput type="file" aria-label="Connect a papers folder" unstyled multiple {...{webkitdirectory:''}} onChange={event=>{connectFolder(event.currentTarget.files);event.currentTarget.value='';}}/></label>
 </div>{folderMessage&&<p role="status">{folderMessage}</p>}</>;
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
 const aiScope=(liveRelease?'live:':'preview:')+cycle+':'+recentScope;
 const [aiPapers,setAiPapers]=useState<SavedAiPaper[]>([]),[aiMessage,setAiMessage]=useState('');
 useEffect(()=>{
  const controller=new AbortController();let active=true;setAiPapers([]);setAiMessage('');
  void (async()=>{
   try{
    const rows=await listAiPapers(aiScope);if(!active)return;
    const merge=(incoming:SavedAiPaper[])=>setAiPapers(previous=>[...new Map([...previous,...incoming].map(row=>[row.id,row])).values()].sort((a,b)=>b.createdAt-a.createdAt));
    merge(rows);
    if(aiPaperCloud){try{await aiPaperCloud.sync(aiScope,cycle,rows,controller.signal,row=>{if(active)merge([row]);});}catch{if(active)setAiMessage('Account sync unavailable. Saved browser copies remain accessible.');}}
   }catch{if(active)setAiMessage('Saved AI papers could not be loaded from this browser.');}
  })();return()=>{active=false;controller.abort();};
 },[aiScope,aiPaperCloud,cycle]);
 const aiFiles=useMemo(()=>aiPaperFiles(aiPapers),[aiPapers]);
 const fileFor=(doc:PaperDocument)=>doc.generated?aiFiles.get(doc.id):folder?.get(doc.id);
 const [pdfPage,setPdfPage]=useState<number|undefined>(undefined);
 const [workspace,setWorkspace]=useState<string>(()=>paperSectionFor(location.search));
 const [markingSource,setMarkingSource]=useState<MarkingSource|undefined>(undefined);
 const [paper,setPaper]=useState<PaperDocument|null>(null),[scheme,setScheme]=useState<PaperDocument|null>(null),[pdfFailed,setPdfFailed]=useState(false);
 useEffect(()=>{
  let active=true;const abort=new AbortController();
  void (async()=>{
   try{
    let raw:unknown;
    try{
     const response=await fetch(manifestUrl,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'});
     if(!response.ok)throw Error('Unavailable');
     const text=await response.text();
     if(text.length>8_000_000)throw Error('Oversized catalogue');
     raw=JSON.parse(text);
    }catch(error){
     if(!localManifest||localManifest.size>8_000_000||abort.signal.aborted)throw error;
     raw=JSON.parse(await localManifest.text());
    }
    const result=readPaperCatalogue(raw,cycle);
    if(active)setState({status:'ready',...result,searchable:[...result.documents,...readPaperCatalogue(raw,cycle==='lc'?'jc':'lc').documents]});
   }catch{if(active)setState({status:'error'});}
  })();
  return()=>{active=false;abort.abort();};
 },[cycle,loadVersion,localManifest]);
 const docs=useMemo(()=>state.status==='ready'?state.documents:[],[state]);
 const allDocs=useMemo(()=>[...docs,...aiPapers.flatMap(row=>[row.paper,row.scheme])],[docs,aiPapers]);
 const browseDocs=docs;
 const examTemplates=useMemo(()=>subject?subjectExamTemplates(docs,subject):[],[docs,subject]);
 const [generationFormat,setGenerationFormat]=useState('');
 const eligibleFormats=examTemplates.filter(d=>(!level||d.level===level)&&(!language||d.language===language));
 const generatorTemplate=eligibleFormats.find(d=>d.id===generationFormat)??eligibleFormats[0];
 const subjects=[...new Map(allDocs.map(doc=>[browseSubjectId(doc.subjectId),doc.subjectName]))].sort((a,b)=>a[1].localeCompare(b[1]));
 const years=[...new Set(browseDocs.filter(doc=>!subject||browseSubjectId(doc.subjectId)===subject).map(doc=>doc.year))].sort((a,b)=>b-a);
 const languages=[...new Set(browseDocs.map(doc=>doc.language))].sort();
 const q=query.trim().toLowerCase();
 const results=browseDocs.filter(doc=>(!subject||browseSubjectId(doc.subjectId)===subject)&&(!year||String(doc.year)===year)&&(!level||doc.level===level)&&(!language||doc.language===language)&&(!kind||doc.kind===kind)&&(!q||(doc.subjectName+' '+doc.year+' '+doc.label+' '+doc.language).toLowerCase().includes(q)));
 const matches=paper?schemeMatches(paper,allDocs):[];
 const candidates=matches.map(match=>match.document);
 const suggestion=paper?suggestedScheme(paper,allDocs):null;
 function markFrom(doc:PaperDocument,pageNumber?:number,preferred?:string){
  if(gradePending||markingPending)return;
  const source=buildMarkingSource(doc,docs,preferred??suggestedScheme(doc,docs)?.id,pageNumber);
  if(source){setMarkingSource(source);setWorkspace('ai-marking');}
 }
 const clearPage=()=>setPage(0);
 const visibleRecents=recentPapers(recents,allDocs);
 function recoverRecents(){
  if(!legacyRecentsRead||!window.confirm('The original recent-paper list is shared on this browser. Import it only if it is your own study history. Continue?'))return;
  const result=legacyRecentsRead(docs);
  if(result.status!=='ready'){setRecentsMessage(result.status==='foreign-cache'?'This browser has a different account marker. The original list was not read.':result.status==='absent'?'No original recent papers were found.':'The original list could not be verified. No data was changed.');return;}
  const next=recentPapers([...visibleRecents,...result.recents],docs);
  setRecents(next);
  try{localStorage.setItem(recentKey,JSON.stringify(next));setRecentsMessage('Original recent papers restored. The original list is unchanged.');}catch{setRecentsMessage('Original recent papers restored for this visit only. Browser storage is unavailable.');}
 }
 const [draft,setDraft]=useState<PaperDraft|null>(null);
 const canLeave=()=>!dirty||window.confirm('Leave this paper? Unexported answers will be lost.');
 const open=(doc:PaperDocument,pageNumber?:number)=>{
  if(paper?.id===doc.id){setPdfPage(pageNumber);return;}
  if(!canLeave())return;
  setPdfPage(pageNumber);
  const next=touchRecent(recents,doc,allDocs,Date.now());
  setRecents(next);
  try{localStorage.setItem(recentKey,JSON.stringify(next));}catch{/* In-memory recents still work. */}
  setPaper(doc);setDraft(null);setScheme(null);setPdfFailed(false);setDirty(false);
 };
 // A link from Listening practice opens that paper once the archive has loaded.
 const followedLink=useRef(false);
 useEffect(()=>{
  if(followedLink.current||state.status!=='ready')return;
  followedLink.current=true;
  const linked=linkedPaper(location.search,state.documents);
  if(linked){setSubject(browseSubjectId(linked.subjectId));open(linked);}
 },[state]);
 const section=new URLSearchParams(location.search).get('section');
 function chooseSubject(next:string){setGenerationFormat('');setSubject(next);setYear('');setLevel('');setLanguage('');setKind('paper');setQuery('');clearPage();}
 const archiveYears=[...new Set(results.map(doc=>doc.year))].sort((a,b)=>b-a);
 const heading=paper?paper.subjectName+' — '+paper.label:undefined;
 const browseName=subjects.find(([id])=>id===subject)?.[1];
 const levelName=cycle==='lc'?'Leaving Certificate':'Junior Cycle';
 const displayName=(subject&&browseName?browseName:levelName)+' — Past Papers';
 const closeViewer=()=>{if(canLeave()){setPaper(null);setDraft(null);setScheme(null);setDirty(false);}};
 const subjectsShown=subjects.filter(([,label])=>label.toLocaleLowerCase().includes(subjectSearch.trim().toLocaleLowerCase()));
 const paperOptions=paper&&!paper.generated?<><SelectField label="Possible marking schemes" options={[{id:'',label:'Choose a scheme'},...matches.map(match=>({id:match.document.id,label:match.document.label+' · '+match.document.language+' · '+(match.explicit?'archive-linked':match.part==='same-component'?'matching component':match.part==='unnumbered'?'unnumbered scheme':'component unconfirmed')+' · '+match.document.id.split('/').at(-1)}))]} value={scheme?.id??''} onChange={v=>setScheme(candidates.find(doc=>doc.id===v)??null)}/><p className="sl-help">{candidates.length?(matches[0]?.sameLanguage?'Matches prefer the same language and paper component.':'Only other language editions are available. ' )+' Check the printed paper number, component and SEC code before marking. An unnumbered scheme may cover multiple papers.':'No compatible scheme is identified. Browse marking schemes separately or open the SEC archive.'}</p>{parity&&paper&&<div className="row"><a href={documentUrl(paper)+(pdfPage?'#page='+pdfPage:'')} target="_blank" rel="noopener noreferrer">Open original PDF in a new tab</a><Button variant="outline" disabled={gradePending||markingPending} onClick={()=>markFrom(paper,pdfPage,scheme?.id)}>Mark a question from this paper</Button></div>}</>:null;
 function savedAi(row:SavedAiPaper,synced:boolean,warnings:readonly string[]){
  setAiPapers(previous=>[row,...previous.filter(p=>p.id!==row.id)]);
  setAiMessage('New AI paper saved to '+row.paper.subjectName+(synced?' and synced to your account.':'. Browser copy retained; account sync will retry when you reopen Past Papers.')+(warnings.length?' '+(warnings.length===1?'1 item needs':warnings.length+' items need')+' checking: see the end of the marking scheme.':''));
  if(!canLeave())return;
  setSubject(browseSubjectId(row.paper.subjectId));setPdfPage(undefined);setDraft(null);setPaper(row.paper);setScheme(null);setPdfFailed(false);setDirty(false);
 }
 const generationPanel=subject&&(generatorTemplate?<><div className="sl-stack">{eligibleFormats.length>1&&<SelectField label="AI paper format" options={eligibleFormats.map(d=>({id:d.id,label:d.label+' · '+d.language+' · '+d.year+' reference'}))} value={generatorTemplate.id} onChange={setGenerationFormat}/>}<ExamGenerator key={aiScope+':'+generatorTemplate.id} paper={generatorTemplate} docs={docs} folder={folder} request={markingRequest} scope={aiScope} cloud={aiPaperCloud} onSaved={savedAi}/></div></>:<p className="sl-help">{unavailableExamReason(docs,subject,level)}</p>);
 const aiList=(subjectId:string)=><section className="sl-stack" aria-label="AI papers"><h3>AI papers</h3>{aiMessage&&<p role="status">{aiMessage}</p>}{aiPapers.filter(row=>!subjectId||browseSubjectId(row.paper.subjectId)===subjectId).map(row=><div key={row.id} className="exam-paper-row"><span>{row.paper.subjectName} · {row.paper.label}</span><div className="row"><Button variant="outline" onClick={()=>open(row.scheme)}>Marking scheme</Button><Button onClick={()=>open(row.paper)}>Open AI paper</Button></div></div>)}{!aiPapers.some(row=>!subjectId||browseSubjectId(row.paper.subjectId)===subjectId)&&<p className="sl-help">No AI papers saved yet.{generatorTemplate?' Create a new practice paper above.':''}</p>}</section>;
 const paperActions=(paper?.kind==='paper'||paper?.generated)&&<div className="archive-viewer-actions row">{suggestion&&<Button variant="outline" onClick={()=>setScheme(scheme?.id===suggestion.id?null:suggestion)}>{parity?(scheme?.id===suggestion.id?'Close Marking Scheme':'Marking Scheme'):(scheme?.id===suggestion.id?'Close suggested marking scheme':'Open suggested marking scheme')}</Button>}{paper.generated?<Button variant="outline" onClick={()=>{const file=fileFor(paper);if(!file)return;const url=URL.createObjectURL(file);const a=window.document.createElement('a');a.href=url;a.download='ai-paper.pdf';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),2000);}}>Download PDF</Button>:parity?<details><summary>Paper options</summary>{paperOptions}</details>:paperOptions}</div>;
 return <section className={parity?'parity-landing parity-papers sl-stack':'study-panel sl-stack'} aria-label="Past papers">
  {!parity&&<p>Browse the existing SEC document mirror for {cycle==='lc'?'Leaving Certificate':'Junior Cycle'}. The archive may not contain every document or edition.</p>}
  {parity&&!paper&&workspace!=='papers'&&workspace!=='questions'&&<><a href="/past-papers" className="subject-page-back">← Browse papers</a><header className="page-header"><div><h1>Past Papers</h1></div></header></>}
  {!paper&&(workspace==='papers'||workspace==='questions')&&<>
   <nav className="bank-tabs" aria-label="Past paper tabs">
    {(['papers','questions'] as const).map(tab=><NativeButton unstyled type="button" key={tab} aria-pressed={workspace===tab}
     onClick={()=>{if(workspace!==tab&&canLeave()){setDirty(false);setWorkspace(tab);}}}>{tab==='papers'?'Paper archive':'Questions by topic'}</NativeButton>)}
   </nav>
   {state.status==='ready'&&<div hidden={workspace!=='papers'}><ArchiveSearch docs={state.searchable} open={open}/></div>}
   {workspace==='questions'&&<TopicBank cycle={cycle} services={{account:answerStore,deviceOnly:!!guestAnswers,request:markingRequest,onDirty:setDirty,snapshot,save:savePracticeResult,scope:recentScope}}
    subject={subject||new URLSearchParams(location.search).get('subject')||''} topic={new URLSearchParams(location.search).get('topic')||''}/>}
  </>}
  {!liveRelease&&section&&section!=='papers'&&section!=='questions'&&section!=='mock'&&section!=='marking'&&section!=='ai-marking'&&section!=='results'&&<div className="sl-notice" data-tone="info">This section isn't available in the paper workspace. <a href="/past-papers">Browse papers</a></div>}
  {(!parity||workspace!=='papers'&&workspace!=='questions'&&!paper)&&<Segmented label="Past paper workspace" options={[{id:'papers',label:'Browse papers'},{id:'marking',label:'Record results'}].map(option=>({...option,disabled:(gradePending&&option.id!=='marking')||(markingPending&&option.id!=='ai-marking')}))} value={workspace} onChange={value=>{if(!gradePending&&!markingPending){if(value==='ai-marking')setMarkingSource(undefined);setWorkspace(value);}}}/>}
   {workspace==='marking'&&(snapshot?<PaperResults snapshot={snapshot} onPendingChange={reportGrade} {...(savePaperResult?{save:savePaperResult}:{})}/>:<p>Sign in to record your past paper results. Use the marking schemes in Browse papers to calculate your grade.</p>)}
   {workspace==='ai-marking'&&<PracticeMarking key={markingSource?.paper.id+':'+markingSource?.page+':'+markingSource?.preferred} onPendingChange={reportMarking} {...(markingSource?{source:markingSource}:{})} {...(markingRequest?{request:markingRequest}:{})} {...(snapshot?{snapshot}:{})} {...(savePracticeResult?{save:savePracticeResult}:{})}/>}
  {state.status==='loading'?<>{parity&&workspace==='papers'&&<h1>Past Papers</h1>}<p role="status">Loading exam archive…</p></>:state.status==='error'?<div className="sl-stack">{parity&&workspace==='papers'&&<h1>Past Papers</h1>}<p role="alert">The exam archive could not be loaded. No saved data has changed.</p>{parity&&folderControl}<Button variant="outline" onClick={()=>{setState({status:'loading'});setLoadVersion(n=>n+1);}}>Retry archive</Button>{liveRelease?<a href="https://www.examinations.ie/" target="_blank" rel="noopener noreferrer">Open the official exam archive</a>:<a href={site.origin+'/past-papers'}>Open original past papers</a>}</div>:<>
   <div hidden={workspace!=='questions'||!!paper}><details open={section==='mock'}><summary>Search full papers and build a practice set</summary><QuestionFinder documents={browseDocs} initialSection={section??'questions'} onOpen={open} onMark={(doc,pageNumber)=>markFrom(doc,pageNumber)} markingDisabled={gradePending||markingPending} onMockPendingChange={onMockPendingChange} {...(snapshot?{snapshot}:{})} {...(saveMock?{saveMock:(command:Parameters<MockSave>[0])=>saveMock(command,browseDocs)}:{})}/></details></div>
   {parity?<div hidden={workspace!=='papers'||!!paper} className="archive-directory">
    <NativeButton unstyled type="button" className="subject-page-back" onClick={()=>{if(subject)chooseSubject('');else setSubjectSearch('');}}>{subject?'← Back to subjects':'← Back to levels'}</NativeButton>
    <header className="page-header"><div><h1>{displayName}</h1><p className="muted">{subject?'Pick a paper to open it and start filling it in.':'Pick a subject.'}</p></div>
    {!subject&&<NativeInput type="text" aria-label="Search subjects" value={subjectSearch} onChange={event=>setSubjectSearch(event.target.value)} placeholder="Search subjects…"/>}</header>
    {!subject&&legacyRecentsRead&&<details className="archive-history"><summary>Recent papers</summary>
     {visibleRecents.length>0&&<section aria-label="Recently opened documents"><div className="exam-year-list">{visibleRecents.slice(0,5).map(recent=>{const doc=allDocs.find(d=>d.id===recent.file)!;return <div className="exam-paper-row" key={doc.id}><span>{doc.subjectName} — {doc.label} ({doc.year})</span><NativeButton type="button" className="button" onClick={()=>open(doc)}>Continue</NativeButton></div>;})}</div></section>}
     <Button variant="outline" onClick={recoverRecents}>Restore original recent papers</Button>{recentsMessage&&<p role="status">{recentsMessage}</p>}</details>}
    {!subject?<div className="class-grid exam-subject-grid">{subjectsShown.map(([id,label])=><NativeButton unstyled type="button" key={id} className="class-tile" onClick={()=>{chooseSubject(id);window.scrollTo(0,0);}}><strong>{label}</strong><span className="class-tile-count">{browseDocs.filter(d=>browseSubjectId(d.subjectId)===id&&d.kind==='paper').length} papers</span></NativeButton>)}{!subjectsShown.length&&<p className="empty">No subjects match your search.</p>}</div>:<>
    {!paper&&generationPanel}
    {aiList(subject)}
    <div className="exam-year-list">{archiveYears.length?archiveYears.map(y=><section className="exam-year-group" key={y} aria-label={'Papers for '+y}><h3>{y}</h3>{results.filter(doc=>doc.year===y).map(doc=>{const paired=suggestedScheme(doc,docs);return <div className="exam-paper-row" key={doc.id}><span>{doc.label}</span><div className="row">{paired&&<NativeButton unstyled type="button" className="button primary paper-scheme-button" onClick={()=>open(paired)}>Open marking scheme</NativeButton>}<NativeButton unstyled type="button" className="button primary" aria-label={'Open '+doc.subjectName+' '+doc.year+' '+doc.label+' '+doc.language} onClick={()=>open(doc)}>Open</NativeButton></div></div>;})}</section>):<p className="empty">No matching papers.</p>}</div>
    </>}
   </div>:<div hidden={workspace!=='papers'} className="sl-stack">
   {visibleRecents.length>0&&<section className="sl-card sl-stack" aria-label="Recently opened documents"><h2>Continue where you left off</h2>{visibleRecents.slice(0,5).map(recent=>{const doc=allDocs.find(d=>d.id===recent.file)!;return <Button key={doc.id} variant="outline" onClick={()=>open(doc)}>{doc.subjectName} · {doc.year} · {doc.label}</Button>;})}<p className="sl-help">Recent documents are stored separately for this preview and cycle.</p></section>}
   <div className="planner-fields">
    <SelectField label="Subject" options={[{id:'',label:'All subjects'},...subjects.map(([id,label])=>({id,label}))]} value={subject} onChange={chooseSubject}/>
    <SelectField label="Year" options={[{id:'',label:'All years'},...years.map(y=>({id:String(y),label:String(y)}))]} value={year} onChange={v=>{setYear(v);clearPage();}}/>
    <SelectField label="Exam level" options={[{id:'',label:'All levels'},{id:'higher',label:'Higher'},{id:'ordinary',label:'Ordinary'},{id:'foundation',label:'Foundation'},{id:'common',label:'Common'}]} value={level} onChange={v=>{setLevel(v);clearPage();}}/>
    <SelectField label="Language edition" options={[{id:'',label:'All editions'},...languages.map(id=>({id,label:id.replaceAll('-',' ')}))]} value={language} onChange={v=>{setLanguage(v);clearPage();}}/>
    <SelectField label="Document type" options={[{id:'paper',label:'Exam papers'},{id:'scheme',label:'Marking schemes'},{id:'',label:'All documents'}]} value={kind} onChange={v=>{setKind(v);clearPage();}}/>
   </div>
   <TextInput label="Search exam documents" type="search" value={query} onChange={event=>{setQuery(event.target.value);clearPage();}} onClear={()=>{setQuery('');clearPage();}}/>
   <p role="status">{results.length} matching documents{state.skipped?' · '+state.skipped+' invalid or duplicate records excluded':''}</p>
   {!paper&&generationPanel}
    {aiList(subject)}
    <div className="app-tool-grid">{results.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE).map(doc=><article key={doc.id} className="sl-card sl-stack">
     <strong>{doc.subjectName} · {doc.year}</strong><p>{doc.label}</p><p className="sl-help">{doc.language.replaceAll('-',' ')} · {(doc.bytes/1048576).toFixed(2)} MB</p>
     <Button variant="outline" onClick={()=>open(doc)} aria-label={'Preview '+doc.subjectName+' '+doc.year+' '+doc.label+' '+doc.language}>Preview PDF</Button>
     <a href={documentUrl(doc)} target="_blank" rel="noopener noreferrer">Open PDF</a>
   </article>)}</div>
   {results.length>PAGE_SIZE&&<div className="sl-row"><Button variant="outline" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous page</Button><span>Page {page+1} of {Math.ceil(results.length/PAGE_SIZE)}</span><Button variant="outline" disabled={(page+1)*PAGE_SIZE>=results.length} onClick={()=>setPage(p=>p+1)}>Next page</Button></div>}
   </div>}
   {paper&&<section className={parity?'archive-viewer':'sl-card sl-stack'} aria-label="Selected exam document">
    {parity?<><NativeButton unstyled type="button" className="subject-page-back" onClick={closeViewer}>← Back to Past Papers</NativeButton><header className="page-header"><div><h1>{heading}</h1><p className="muted">{paper.cycle.toUpperCase()} · {paper.year}</p></div>{paperActions}</header></>:<div className="sl-row"><h2>Selected document</h2><span className="sl-grow"/><Button variant="outline" onClick={closeViewer}>Close document viewer</Button></div>}{!parity&&paperActions}{paper.generated&&aiMessage&&<p role="status">{aiMessage}</p>}

    <ListeningPanel paper={paper}>
    {parity&&paper.kind==='paper'?<>{pdfFailed&&!paper.generated&&folderControl}<div className={'parity-paper-viewers'+(scheme?' parity-paper-viewers-split':'')}><div className="parity-paper-editor"><PaperAnswers key={(account?'account:':'guest:')+paper.id} onDraft={setDraft} document={paper} localFile={fileFor(paper)} onPdfFailed={setPdfFailed} {...(pdfPage?{requestedPage:pdfPage}:{})} dirty={dirty} onDirty={setDirty} {...(answerStore?{account:answerStore}:{})} deviceOnly={!!guestAnswers} {...(legacyDeviceRead&&!paper.generated?{legacyDeviceRead}:{})}/></div>{scheme&&<aside className="parity-paper-scheme"><NativeSchemeViewer document={scheme} title="Selected marking scheme" localFile={fileFor(scheme)}/></aside>}</div></>:parity?<NativeSchemeViewer document={paper} title="Marking scheme" localFile={fileFor(paper)}/>:<>
    <div className={'paper-viewers'+(scheme?' paper-viewers-split':'')}><PdfPanel document={paper} localFile={fileFor(paper)} title={paper.kind==='paper'?'Exam paper':'Marking scheme'} {...(pdfPage?{page:pdfPage}:{})}/>{scheme&&<PdfPanel document={scheme} title="Selected marking scheme" localFile={fileFor(scheme)}/>}</div>
    {paper.kind==='paper'&&!paper.generated&&<Button variant="outline" disabled={gradePending||markingPending} onClick={()=>markFrom(paper,pdfPage,scheme?.id)}>Mark a question from this paper</Button>}
    {paper.kind==='paper'&&<PaperAnswers key={(account?'account:':'guest:')+paper.id} onDraft={setDraft} document={paper} localFile={fileFor(paper)} onPdfFailed={setPdfFailed} {...(pdfPage?{requestedPage:pdfPage}:{})} dirty={dirty} onDirty={setDirty} {...(answerStore?{account:answerStore}:{})} deviceOnly={!!guestAnswers} {...(legacyDeviceRead&&!paper.generated?{legacyDeviceRead}:{})}/>}
    </>}
    </ListeningPanel>
    {paper.kind==='paper'&&<PaperMarking key={recentScope+':'+paper.id} paper={paper} schemes={candidates} suggested={scheme??suggestion} draft={draft} fileFor={fileFor} scope={(liveRelease?'live:':'preview:')+recentScope} request={markingRequest} snapshot={snapshot} save={savePracticeResult} onPendingChange={reportMarking}/>}
   </section>}
  </>}
  {paper?.generated?<p className="sl-help">{account?'Save answers to your verified account after checking the saved version. ':''}This is an AI practice paper, not a State Examinations Commission document. Check its questions and marking scheme before relying on them.</p>:(!parity||paper)&&<><p className="sl-help">{account?'Save answers to your verified account after checking the saved version. Use the official marking scheme to calculate and record your grade.':parity?'Guest answers are saved in this browser only. Sign in to synchronise account work and record results.':'Sign in to synchronise answers and record manually marked results. Positioned editing is optional in this preview.'}</p><a href="https://www.examinations.ie/" target="_blank" rel="noopener noreferrer">State Examinations Commission</a></>}
 </section>;
}
