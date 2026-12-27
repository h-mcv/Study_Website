/** Marking inside the paper viewer: one question, a section or the whole paper.
 * Each result is kept on this device as it arrives, then saved to the account,
 * so a failed request never loses or repeats the others. */
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Button,SelectField,TextArea,TextInput} from '../../ui/controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {isRecord} from '../../data/legacy-snapshot.ts';
import {defaultPrepYear,prepSubjects,type ExamPrepSave} from '../exam-prep/exam-prep-history.ts';
import {readPaperMarks,storedResult} from '../exam-prep/paper-marks.ts';
import {topics as suggestedTopics} from '../exam-prep/reference-content.ts';
import type {PaperDocument} from './paper-catalogue.ts';
import {openRenderedPdf,type RenderedPdf} from './pdf-renderer';
import {assignAnswers,paperPart,segmentPaper,segmentScheme,schemeMismatch,type PaperStructure,type Region,type TextLine} from './paper-segments.ts';
import {answerHash,hasAnswer,overallResult,requestHelp,runMarking,schemeBlock,stopMessages,subjectBlock,type MarkContext,type MarkUnit,type QuestionHelp,type QuestionResult} from './paper-marking.ts';
import {createUnitImages,readPdfLines} from './paper-marking-render';
import type {PaperDraft} from './paper-workspace.ts';
import type {createStudyAiJson} from '../../data/study-ai-json.ts';
import './paper-marking.css';

type Source={scheme:string;paperPdf:RenderedPdf;schemePdf:RenderedPdf;paperLines:TextLine[];schemeLines:TextLine[];structure:PaperStructure;schemeText:{text:string;region:Region|null}[]};
type Manual={label:string;from:number;to:number;schemeFrom:number;schemeTo:number;max:number|null};
type Kept={results:Record<string,QuestionResult>;extras:Record<string,string>;manual:Manual[]};
const emptyKept:Kept={results:{},extras:{},manual:[]};
const wholeSchemeLimit=9000;

function readKept(key:string):Kept{
 try{
  const raw:unknown=JSON.parse(localStorage.getItem(key)??'null');
  if(!isRecord(raw))return emptyKept;
  const results=Object.fromEntries(Object.entries(isRecord(raw.results)?raw.results:{}).flatMap(([id,value])=>{const result=storedResult(value);return result?[[id,result]]:[];}));
  const extras=Object.fromEntries(Object.entries(isRecord(raw.extras)?raw.extras:{}).flatMap(([id,value])=>typeof value==='string'?[[id,value.slice(0,4000)]]:[]));
  const manual=(Array.isArray(raw.manual)?raw.manual:[]).flatMap((m):Manual[]=>isRecord(m)&&typeof m.label==='string'&&[m.from,m.to,m.schemeFrom,m.schemeTo].every(n=>Number.isInteger(n))?[{label:m.label.slice(0,60),from:Number(m.from),to:Number(m.to),schemeFrom:Number(m.schemeFrom),schemeTo:Number(m.schemeTo),max:typeof m.max==='number'?m.max:null}]:[]).slice(0,20);
  return {results,extras,manual};
 }catch{return emptyKept;}
}

/** Divide the loaded scheme between the paper's questions. */
function schemeFor(structure:PaperStructure,lines:readonly TextLine[],pages:number,label:string){
 const part=paperPart(label);
 const {blocks,whole}=segmentScheme(lines,pages,structure.questions,part);
 // A short scheme that cannot be divided is sent whole with each question.
 const sendWhole=blocks.some(b=>!b)&&whole.length<=wholeSchemeLimit;
 return blocks.map(block=>sendWhole?{text:whole,region:null}:{text:block?.text??'',region:block?{start:block.start,end:block.end}:null});
}

export type PaperMarkingProps={
 paper:PaperDocument;schemes:readonly PaperDocument[];suggested:PaperDocument|null;draft:PaperDraft|null;
 fileFor:(document:PaperDocument)=>File|undefined;scope:string;
 request?:ReturnType<typeof createStudyAiJson>|undefined;snapshot?:LegacyStudySnapshot|undefined;save?:ExamPrepSave|undefined;
 onPendingChange?:((pending:boolean)=>void)|undefined;
};

export function PaperMarking({paper,schemes,suggested,draft,fileFor,scope,request,snapshot,save,onPendingChange}:PaperMarkingProps){
 const storageKey='studylc-paper-marking:'+scope+':'+paper.id;
 const [kept,setKept]=useState<Kept>(()=>readKept(storageKey));
 const keep=useCallback((change:(old:Kept)=>Kept)=>setKept(old=>{
  const next=change(old);
  try{localStorage.setItem(storageKey,JSON.stringify(next));}catch{/* Results still show for this visit. */}
  return next;
 }),[storageKey]);
 const account=useMemo(()=>readPaperMarks(snapshot,paper.id),[snapshot,paper.id]);
 const results=useMemo(()=>{
  const merged:Record<string,QuestionResult>={...account};
  for(const [key,result] of Object.entries(kept.results))if(!merged[key]||merged[key]!.at<=result.at)merged[key]=result;
  return merged;
 },[account,kept.results]);
 const [chosen,setChosen]=useState('');
 // Some years are filed twice under one label. Start with the copy taken from
 // the Commission's own file; its cover is still checked before marking.
 const official=schemes.filter(s=>s.id.includes('/sec-marking-schemes/'));
 const fallback=suggested??(official.length===1?official[0]!:null);
 const scheme=schemes.find(s=>s.id===chosen)??fallback;
 const [wanted,setWanted]=useState(false);
 const [source,setSource]=useState<Source|null>(null),[loading,setLoading]=useState(''),[loadError,setLoadError]=useState('');
 const answered=!!draft&&(draft.data.strokes.length>0||draft.data.boxes.some(b=>b.value===true||typeof b.value==='string'&&b.value.trim()));
 const refused=subjectBlock(paper.subjectId);
 const start=!refused&&!!request&&!!scheme&&(wanted||answered||Object.keys(results).length>0);
 const paperFile=fileFor(paper),schemeFile=scheme?fileFor(scheme):undefined;
 useEffect(()=>{
  if(!start||!scheme)return;
  const controller=new AbortController();const open:RenderedPdf[]=[];let active=true;
  setSource(null);setLoadError('');setLoading('Reading the paper and marking scheme…');
  void (async()=>{
   try{
    const paperPdf=await openRenderedPdf(paper,controller.signal,paperFile);open.push(paperPdf);
    const schemePdf=await openRenderedPdf(scheme,controller.signal,schemeFile);open.push(schemePdf);
    const paperLines=await readPdfLines(paperPdf,controller.signal),schemeLines=await readPdfLines(schemePdf,controller.signal);
    const wrong=schemeMismatch(schemeLines,paper);
    if(wrong)throw new Error('This file does not look like the scheme for this paper: '+wrong+'. Nothing was marked.');
    const structure=segmentPaper(paperLines,paperPdf.numPages);
    if(active)setSource({scheme:scheme.id,paperPdf,schemePdf,paperLines,schemeLines,structure,schemeText:schemeFor(structure,schemeLines,schemePdf.numPages,paper.label)});
   }catch(error){
    if(active)setLoadError(error instanceof Error?error.message:'The documents could not be read.');
    for(const pdf of open)void pdf.destroy().catch(()=>{});
   }finally{if(active)setLoading('');}
  })();
  return()=>{active=false;controller.abort();for(const pdf of open)void pdf.destroy().catch(()=>{});};
 },[start,paper,scheme,paperFile,schemeFile]);

 const subject=useMemo(()=>snapshot?prepSubjects(snapshot).find(s=>s.key===paper.subjectId):undefined,[snapshot,paper.subjectId]);
 const context=useMemo<MarkContext>(()=>{
  const own=(Array.isArray(snapshot?.classTopics)?snapshot.classTopics:[]).flatMap(t=>isRecord(t)&&t.subjectId===subject?.id&&typeof t.label==='string'?[t.label.slice(0,80)]:[]);
  const known=Object.hasOwn(suggestedTopics,paper.subjectId)?suggestedTopics[paper.subjectId as keyof typeof suggestedTopics]:[];
  return {subject:paper.subjectName,paper:paper.year+' '+paper.label,topics:[...new Set([...own,...known])].slice(0,40)};
 },[snapshot,subject,paper]);

 const {units,unassigned,snippets}=useMemo(()=>{
  const snippets:Record<string,string>={};
  if(!source)return {units:[] as MarkUnit[],unassigned:0,snippets};
  const questions=source.structure.questions;
  const pageText=(lines:readonly TextLine[],from:number,to:number)=>lines.filter(l=>l.page>=from&&l.page<=to).map(l=>l.text).join('\n');
  const manual=kept.manual.map(m=>({...m,start:{page:m.from,y:0},end:{page:m.to,y:1},number:0}));
  const regions=manual.length?manual:questions;
  const work=draft?assignAnswers(draft,regions):{byQuestion:regions.map(()=>({boxes:[],strokes:[],unassigned:0})),unassigned:0};
  const units=manual.length?manual.map((m,i):MarkUnit=>({key:'pages-'+m.from+'-'+m.to+'-'+m.schemeFrom+'-'+m.schemeTo,label:m.label,section:'',max:m.max,
    question:pageText(source.paperLines,m.from,m.to),scheme:pageText(source.schemeLines,m.schemeFrom,m.schemeTo),
    answers:work.byQuestion[i]!,extra:kept.extras['pages-'+m.from+'-'+m.to+'-'+m.schemeFrom+'-'+m.schemeTo]??'',
    paperRegion:{start:m.start,end:m.end},schemeRegion:{start:{page:m.schemeFrom,y:0},end:{page:m.schemeTo,y:1}}}))
   :questions.map((q,i):MarkUnit=>({key:q.id,label:q.label,section:q.section,max:q.max,question:q.text,scheme:source.schemeText[i]?.text??'',
    answers:work.byQuestion[i]!,extra:kept.extras[q.id]??'',paperRegion:{start:q.start,end:q.end},schemeRegion:source.schemeText[i]?.region??null}));
  for(const unit of units)snippets[unit.key]=unit.question.split('\n').filter(line=>!/^(question|section)\b.{0,30}$/i.test(line)&&!/^\(?\d{1,3} marks\)?$/i.test(line)).join(' ').slice(0,200);
  return {units,unassigned:work.unassigned,snippets};
 },[source,draft,kept.extras,kept.manual]);

 // Images read the newest writing even while a long run is under way.
 const latestDraft=useRef(draft);latestDraft.current=draft;
 const [running,setRunning]=useState<{text:string;done:number;total:number}|null>(null);
 const [failures,setFailures]=useState<Record<string,string>>({}),[message,setMessage]=useState('');
 const abort=useRef<AbortController|null>(null);
 useEffect(()=>()=>abort.current?.abort(),[]);
 useEffect(()=>{onPendingChange?.(!!running);return()=>onPendingChange?.(false);},[running,onPendingChange]);

 // `sent` covers the moment between a confirmed save and the fresh snapshot.
 const [sent,setSent]=useState<ReadonlySet<string>>(new Set());
 const unsaved=useMemo(()=>Object.values(kept.results).filter(r=>{const saved=account[r.key];return (!saved||saved.at<r.at)&&!sent.has(r.key+'@'+r.at);}),[kept.results,account,sent]);
 const [saving,setSaving]=useState(false),[saveFailed,setSaveFailed]=useState(false);
 const latestSave=useRef(save);latestSave.current=save;
 const saveNow=useCallback(async()=>{
  if(!latestSave.current||!snapshot||!subject||!unsaved.length||saving)return;
  setSaving(true);setSaveFailed(false);
  try{
   const ok=await latestSave.current({kind:'record-paper-marks',subjectId:subject.id,year:defaultPrepYear(snapshot),
    paper:{id:paper.id,label:paper.subjectName+' '+paper.year+' '+paper.label},results:unsaved.map(result=>({result,question:snippets[result.key]??''}))});
   setSaveFailed(!ok);
   if(ok)setSent(old=>new Set([...old,...unsaved.map(r=>r.key+'@'+r.at)]));
  }catch{setSaveFailed(true);}finally{setSaving(false);}
 },[snapshot,subject,unsaved,saving,paper,snippets]);
 // Save once marking settles; after a failure the student chooses when to retry.
 useEffect(()=>{if(!running&&!saveFailed&&source&&unsaved.length)void saveNow();},[running,saveFailed,source,unsaved.length,saveNow]);

 async function mark(list:readonly MarkUnit[]){
  if(!request||!source||running||!list.length)return;
  const controller=new AbortController();abort.current=controller;
  setMessage('');setSaveFailed(false);setFailures(old=>{const next={...old};for(const unit of list)delete next[unit.key];return next;});
  setRunning({text:'Preparing…',done:0,total:list.length});
  const images=createUnitImages(source.paperPdf,source.schemePdf,()=>latestDraft.current);
  let failed=0;
  const run=await runMarking(list,context,request,images,controller.signal,event=>{
   if(event.kind==='started')setRunning({text:'Marking '+event.unit.label+' ('+(event.index+1)+' of '+event.total+')…',done:event.index,total:event.total});
   else if(event.kind==='marked')keep(old=>({...old,results:{...old.results,[event.unit.key]:event.result}}));
   else{failed++;setFailures(old=>({...old,[event.unit.key]:event.message}));}
  });
  if(abort.current!==controller)return;
  setRunning(null);
  setMessage(run.stopped?stopMessages[run.stopped]:failed?failed+' could not be marked. The others are kept; try those again.':'Marking finished.');
 }

 const [help,setHelp]=useState<Record<string,QuestionHelp|string>>({});
 async function askHelp(unit:MarkUnit){
  if(!request)return;
  setHelp(old=>({...old,[unit.key]:'Reading the marking scheme…'}));
  const reply=await requestHelp(unit,context,request,new AbortController().signal);
  setHelp(old=>({...old,[unit.key]:reply.status==='ready'?reply.value:reply.status==='rate-limited'?'The hourly AI limit is used up. Try later.':'Help is not available for this question just now.'}));
 }

 const [cardMessage,setCardMessage]=useState('');
 async function addCards(result:QuestionResult){
  if(!latestSave.current||!subject)return;
  const ok=await latestSave.current({kind:'suggested-cards',subjectId:subject.id,source:'paper:'+paper.id+'#'+result.key,cards:result.cards});
  setCardMessage(ok?result.cards.length+' flashcard'+(result.cards.length===1?'':'s')+' from '+result.label+' added to your Exam mistake review deck.':'No cards were added. They may already be in your deck.');
 }

 const [manual,setManual]=useState({label:'',from:'',to:'',schemeFrom:'',schemeTo:'',max:''});
 function addManual(){
  if(!source)return;
  const from=Number(manual.from),to=Number(manual.to||manual.from),schemeFrom=Number(manual.schemeFrom),schemeTo=Number(manual.schemeTo||manual.schemeFrom),max=manual.max?Number(manual.max):null;
  const page=(n:number,limit:number)=>Number.isInteger(n)&&n>=1&&n<=limit;
  if(!page(from,source.paperPdf.numPages)||!page(to,source.paperPdf.numPages)||to<from||!page(schemeFrom,source.schemePdf.numPages)||!page(schemeTo,source.schemePdf.numPages)||schemeTo<schemeFrom||max!==null&&!(Number.isInteger(max)&&max>=1&&max<=400)){setMessage('Enter page numbers that exist in the paper and the marking scheme.');return;}
  keep(old=>({...old,manual:[...old.manual,{label:manual.label.trim().slice(0,60)||'Pages '+from+(to>from?'–'+to:''),from,to,schemeFrom,schemeTo,max}].slice(-20)}));
  setManual({label:'',from:'',to:'',schemeFrom:'',schemeTo:'',max:''});setMessage('');
 }

 if(!schemes.length&&!fallback)return <section className="sl-ui sl-card sl-stack paper-marking" aria-label="Marking"><h3>Marking</h3><p>No marking scheme for this paper is in the archive, so it cannot be marked here.</p></section>;
 if(refused)return <section className="sl-ui sl-card sl-stack paper-marking" aria-label="Marking"><h3>Marking</h3><p>{refused}</p></section>;
 if(!request)return <section className="sl-ui sl-card sl-stack paper-marking" aria-label="Marking"><h3>Marking</h3><p>Sign in to have your answers marked against the marking scheme.</p></section>;

 const changed=(unit:MarkUnit)=>!results[unit.key]||results[unit.key]!.hash!==answerHash(unit);
 const markable=(u:MarkUnit)=>hasAnswer(u)&&!schemeBlock(u.scheme);
 const pending=units.filter(u=>markable(u)&&changed(u));
 const unmarkable=units.filter(u=>schemeBlock(u.scheme)).length;
 const sections=[...new Set(units.map(u=>u.section))];
 const overall=overallResult(units.map(u=>({key:u.key,section:u.section,max:u.max})),source?.structure.rules??{},
  Object.fromEntries(Object.entries(results).filter(([key])=>units.some(u=>u.key===key))));
 const percent=(a:number,b:number)=>b?Math.round(a/b*100):0;
 const busy=!!running;

 return <section className="sl-ui sl-card sl-stack paper-marking" aria-label="Marking">
  <h3>Marking</h3>
  <p className="sl-help">AI marks against the marking scheme. Every result is an estimate, not an official grade; check it against the scheme.</p>
  {(!fallback||schemes.length>1)&&<SelectField label="Marking scheme to mark with" disabled={busy} options={[...(fallback?[]:[{id:'',label:'Choose a scheme'}]),...schemes.map(s=>({id:s.id,label:s.label+' · '+s.year+' · '+s.id.split('/').at(-1)}))]} value={scheme?.id??''} onChange={setChosen}/>}
  {!start&&<><p>Write your answers on the paper above, then mark them here.</p><Button variant="outline" disabled={!scheme} onClick={()=>setWanted(true)}>Show the questions</Button></>}
  {loading&&<p role="status">{loading}</p>}
  {loadError&&<p role="alert">{loadError}</p>}
  {source&&<>
   {overall.marked>0&&<div className="paper-marking-total" role="group" aria-label="Estimated result">
    <strong>Estimate: {overall.earned} of {overall.outOf} marks ({percent(overall.earned,overall.outOf)}%)</strong>
    <span>{overall.marked} question{overall.marked===1?'':'s'} marked · {Math.round((overall.outOf-overall.earned)*1000)/1000} marks lost</span>
    {overall.paper&&<span>If handed in as it is, counting your best answers in each section: {overall.paper.earned} of {overall.paper.total} ({percent(overall.paper.earned,overall.paper.total)}%)</span>}
   </div>}
   {!units.length&&<p>The questions on this paper could not be found automatically. Choose the pages for a question below.</p>}
   {units.length>0&&<div className="row">
    <Button disabled={busy||!pending.length} onClick={()=>void mark(pending)}>{pending.length?'Mark whole paper ('+pending.length+' to mark)':units.some(markable)?'Everything answered is marked':unmarkable===units.length?'Nothing here can be marked':'No answers to mark yet'}</Button>
    {busy&&<Button variant="outline" onClick={()=>abort.current?.abort()}>Stop</Button>}
   </div>}
   {units.length>0&&unmarkable===units.length&&<p role="alert">This marking scheme cannot be divided question by question, so these answers cannot be marked automatically. Check them against the scheme, or choose the pages for a question below.</p>}
   {running&&<div role="status"><p>{running.text}</p><progress className="sl-progress" aria-label="Marking progress" value={running.done} max={running.total}/></div>}
   {message&&<p role="status">{message}</p>}
   {unassigned>0&&<p role="status">{unassigned} piece{unassigned===1?' of writing is':'s of writing are'} not next to a question and will not be marked. On an added page, start with the question number, for example “Q3”.</p>}
   {sections.map(section=>{const own=units.filter(u=>u.section===section),todo=own.filter(u=>markable(u)&&changed(u));return <div key={section} className="sl-stack">
    {section&&<div className="paper-marking-section"><h4>Section {section}{source.structure.rules[section]?' · answer '+source.structure.rules[section]:''}</h4><Button variant="outline" disabled={busy||!todo.length} onClick={()=>void mark(todo)}>Mark section {section} ({todo.length})</Button></div>}
    <ul className="paper-marking-list">{own.map(unit=>{
     const result=results[unit.key],entry=help[unit.key],blocked=schemeBlock(unit.scheme);
     return <li key={unit.key} className="paper-marking-question" aria-label={unit.label}>
      <div className="paper-marking-head">
       <div><strong>{unit.label}</strong>{unit.max?<span className="muted"> · {unit.max} marks</span>:null}
        <p className="paper-marking-state">{result?result.earned+' of '+result.max+' · '+Math.round((result.max-result.earned)*1000)/1000+' lost'+(source&&hasAnswer(unit)&&result.hash!==answerHash(unit)?' · your answer has changed':''):blocked?'Cannot be marked here':hasAnswer(unit)?'Answered, not marked':'No answer yet'}</p></div>
       <div className="row">
        <Button variant="outline" disabled={busy||!hasAnswer(unit)||!!blocked} aria-label={(result?'Mark again ':'Mark ')+unit.label} onClick={()=>void mark([unit])}>{result?'Mark again':'Mark'}</Button>
        <Button variant="ghost" disabled={busy||!!blocked||typeof entry==='string'&&entry.startsWith('Reading')} aria-label={'Help with '+unit.label} onClick={()=>void askHelp(unit)}>Help</Button>
       </div>
      </div>
      {snippets[unit.key]&&<p className="paper-marking-snippet">{snippets[unit.key]}</p>}
      {blocked&&unmarkable<units.length&&<p className="sl-help">{blocked}</p>}
      {failures[unit.key]&&<p role="alert">{failures[unit.key]}</p>}
      {typeof entry==='string'&&<p role="status">{entry}</p>}
      {entry&&typeof entry!=='string'&&<div className="paper-marking-help" role="group" aria-label={'Help for '+unit.label}>
       {([['How the marks are won',entry.approach],['Where marks get lost',entry.mistakes],['What the scheme rewards',entry.techniques]] as const).map(([title,items])=>items.length>0&&<div key={title}><h5>{title}</h5><ul>{items.map((item,i)=><li key={i}>{item}</li>)}</ul></div>)}
       <p className="sl-help">From the marking scheme only, not from other students’ answers.</p>
      </div>}
      {result&&<details><summary>Where the marks went</summary>
       <p>{result.summary}</p>
       {result.notes.map(note=><p key={note} role="status">{note}</p>)}
       {result.points.some(p=>p.awarded<p.available)&&<><h5>Missed or partly missed</h5><ul>{result.points.filter(p=>p.awarded<p.available).map(p=><li key={p.criterion}><strong>{p.criterion}: {p.awarded} of {p.available}</strong><br/>{p.feedback}</li>)}</ul></>}
       {result.points.some(p=>p.awarded===p.available)&&<><h5>Earned in full</h5><ul>{result.points.filter(p=>p.awarded===p.available).map(p=><li key={p.criterion}><strong>{p.criterion}: {p.awarded} of {p.available}</strong><br/>{p.feedback}</li>)}</ul></>}
       <p><strong>Next:</strong> {result.next}</p>
       {result.cards.length>0&&<div className="sl-stack"><h5>Suggested flashcards</h5><ul>{result.cards.map(card=><li key={card.front}><strong>{card.front}</strong><br/>{card.back}</li>)}</ul>{save&&subject&&<Button variant="outline" disabled={busy} onClick={()=>void addCards(result)}>Add {result.cards.length===1?'this flashcard':'these '+result.cards.length+' flashcards'}</Button>}</div>}
      </details>}
      <details><summary>Answered on paper? Type it here</summary><TextArea label={'Extra answer for '+unit.label} value={kept.extras[unit.key]??''} maxLength={4000} disabled={busy} onChange={event=>{const value=event.target.value;keep(old=>({...old,extras:{...old.extras,[unit.key]:value}}));}}/></details>
     </li>;})}</ul>
   </div>;})}
   {cardMessage&&<p role="status">{cardMessage}</p>}
   <details><summary>{kept.manual.length?'Pages you chose':'Questions look wrong? Choose pages instead'}</summary>
    <div className="sl-stack">
     <p className="sl-help">The paper has {source.paperPdf.numPages} pages and the marking scheme {source.schemePdf.numPages}. Pages you choose replace the automatic question list.</p>
     <div className="planner-fields">
      <TextInput label="Name" value={manual.label} maxLength={60} placeholder="Question 3" onChange={e=>setManual({...manual,label:e.target.value})}/>
      <TextInput label="Paper page from" type="number" min={1} value={manual.from} onChange={e=>setManual({...manual,from:e.target.value})}/>
      <TextInput label="Paper page to" type="number" min={1} value={manual.to} onChange={e=>setManual({...manual,to:e.target.value})}/>
      <TextInput label="Scheme page from" type="number" min={1} value={manual.schemeFrom} onChange={e=>setManual({...manual,schemeFrom:e.target.value})}/>
      <TextInput label="Scheme page to" type="number" min={1} value={manual.schemeTo} onChange={e=>setManual({...manual,schemeTo:e.target.value})}/>
      <TextInput label="Marks (if printed)" type="number" min={1} max={400} value={manual.max} onChange={e=>setManual({...manual,max:e.target.value})}/>
     </div>
     <div className="row"><Button variant="outline" disabled={busy} onClick={addManual}>Add these pages</Button>{kept.manual.length>0&&<Button variant="ghost" disabled={busy} onClick={()=>keep(old=>({...old,manual:[]}))}>Back to the automatic list</Button>}</div>
    </div>
   </details>
   {!subject&&overall.marked>0&&<p role="status">Add {paper.subjectName} to your subjects to save these results to your account.</p>}
   {saving&&<p role="status">Saving results…</p>}
   {saveFailed&&unsaved.length>0&&<div role="alert"><p>Your marks are kept on this device, but saving to your account failed.</p><Button variant="outline" disabled={saving||busy} onClick={()=>void saveNow()}>Save to account</Button></div>}
   {!saving&&overall.marked>0&&subject&&save&&!unsaved.length&&<p className="sl-help">Saved to your account. Lost marks are in your <a href="/study?section=mistakes">mistake notebook</a> for follow-up.</p>}
  </>}
 </section>;
}
