import {useEffect,useRef,useState} from 'react';
import {Button,Checkbox,SelectField,TextInput,TextArea} from '../../ui/controls';
import {NativeInput} from '../../ui/native-controls';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {pagesBase} from '../../pages-path';
import {readClassCoverage} from '../learning/class-coverage';
import {ReviewedSchoolPaper} from './ReviewedSchoolPaper';
import type {SavePlanner} from '../planner/PlannerWorkspace';
import {readStudyMaterials} from '../learning/study-materials';
import {markedExamCategories,type MarkedExamInput,type MarkedExamQuestion} from './marked-exam-model';
import {examAttachmentAccept} from './exam-attachment-format';
import {analyseMarkedExam,prepareMarkedExam,type PreparedExam,type ExamAnalysisStage} from './marked-exam-processing';
import './marked-exam.css';
type Row=MarkedExamQuestion&{id:string;page:number;include:boolean};
const makeRow=(row:MarkedExamQuestion,page:number):Row=>({...row,reference:('Page '+page+' · '+row.reference).slice(0,200),id:crypto.randomUUID(),page,include:!!row.prompt.trim()});
const sample:MarkedExamQuestion[]=[
 {reference:'Q1',prompt:'Solve 2x + 5 = 13.',workings:'2x = 18, x = 9',solution:'Subtract 5 from both sides: 2x = 8, hence x = 4.',topic:'Linear equations',maxMarks:10,teacherMarks:4,category:'incorrect',notes:'Incorrect subtraction; confirm whether it was a slip or a misunderstanding.',uncertain:false,sectionIds:[],covered:false},
 {reference:'Q2',prompt:'Expand (x + 3)(x + 2).',workings:'x² + 6',solution:'x² + 5x + 6.',topic:'Algebraic expansion',maxMarks:10,teacherMarks:5,category:'forgotten',notes:'Missing cross terms; category is illustrative only.',uncertain:false,sectionIds:[],covered:false}
];
export function MarkedExamUpload({snapshot,save,request,demo,disabled,onPendingChange,context,savePractice}:{context?:{examId:string;subjectId:string;title:string};snapshot:LegacyStudySnapshot;savePractice?:SavePlanner|undefined;save:(input:MarkedExamInput)=>Promise<boolean>;request?:ReturnType<typeof createStudyAiJson>|undefined;demo:boolean;disabled:boolean;onPendingChange:(pending:boolean)=>void}){
 const [open,setOpen]=useState(false),[subject,setSubject]=useState(context?.subjectId??''),[title,setTitle]=useState(context?.title??''),[files,setFiles]=useState<File[]>([]),[prepared,setPrepared]=useState<PreparedExam|null>(null),[rows,setRows]=useState<Row[]>([]);
 const [authorised,setAuthorised]=useState(false),[reviewed,setReviewed]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[completed,setCompleted]=useState<number[]>([]),[failed,setFailed]=useState<number[]>([]),[example,setExample]=useState(false),[activePage,setActivePage]=useState<number|null>(null),[partialConfirmed,setPartialConfirmed]=useState(false),[stage,setStage]=useState<ExamAnalysisStage|null>(null),[stageStarted,setStageStarted]=useState(0),[stageElapsed,setStageElapsed]=useState(0);
 useEffect(()=>{if(!busy||!stageStarted)return;const tick=()=>setStageElapsed(Math.max(0,Math.floor((Date.now()-stageStarted)/1000)));tick();const id=window.setInterval(tick,1000);return()=>window.clearInterval(id);},[busy,stageStarted]);
 const controller=useRef<AbortController|null>(null),pdfUrl=useRef<string|null>(null);
 const subjects=(Array.isArray(snapshot.subjects)?snapshot.subjects:[]).flatMap(s=>isRecord(s)&&typeof s.id==='string'&&typeof s.name==='string'&&s.active!==false?[{id:s.id,label:s.name}]:[]);
 const demoMath=subjects.find(s=>/^(maths|mathematics)$/i.test(s.label));
 const scope=readClassCoverage(snapshot)?.chapters.filter(c=>c.subjectId===subject).flatMap(c=>c.sections.filter(s=>s.status==='covered').map(s=>({id:s.id,label:c.title+' · '+s.title})))??[];
 const library=readStudyMaterials(snapshot);
 const history=library?.materials.filter(m=>m.kind==='school-exam'&&(!context||m.edition==='assessment:'+context.examId&&m.subjectId===context.subjectId))??[];
 useEffect(()=>{onPendingChange(open);return()=>onPendingChange(false);},[open,onPendingChange]);
 useEffect(()=>()=>{controller.current?.abort();if(pdfUrl.current)URL.revokeObjectURL(pdfUrl.current);},[]);
 function resetDocument(){controller.current?.abort();if(pdfUrl.current)URL.revokeObjectURL(pdfUrl.current);pdfUrl.current=null;setPrepared(null);setRows([]);setCompleted([]);setFailed([]);setReviewed(false);setExample(false);setActivePage(null);setPartialConfirmed(false);setStage(null);setStageStarted(0);setStageElapsed(0);}
 function reset(){resetDocument();setFiles([]);setSubject(context?.subjectId??'');setTitle(context?.title??'');setAuthorised(false);setMessage('');setOpen(false);}
 function changeRow(id:string,patch:Partial<Row>){setRows(old=>old.map(r=>r.id===id?{...r,...patch}:r));setReviewed(false);}
 function changeFiles(next:File[]){resetDocument();setFiles(next);setMessage('');}
 function move(index:number,delta:number){const next=files.slice(),other=index+delta;if(other<0||other>=next.length)return;[next[index],next[other]]=[next[other]!,next[index]!];changeFiles(next);}
 async function process(){
  if(!subject||!title.trim()||!authorised||!files.length||busy||controller.current)return;
  const control=new AbortController();controller.current=control;setBusy(true);setMessage('');setStage(null);setStageStarted(Date.now());setStageElapsed(0);
  try{
   let document=prepared;
   if(!document){document=await prepareMarkedExam(files,control.signal);if(control.signal.aborted)return;setPrepared(document);pdfUrl.current=URL.createObjectURL(document.pdf);}
   if(!request){setMessage('PDF prepared locally. AI analysis requires the signed-in official site. You can enter reviewed questions manually or use the fictional demo example.');return;}
   const pages=Array.from({length:document.pageCount},(_,i)=>i+1).filter(n=>!completed.includes(n));
   setFailed([]);setReviewed(false);setPartialConfirmed(false);
   await analyseMarkedExam(document,subjects.find(s=>s.id===subject)?.label??'',pages,request,control.signal,(page,result)=>{
    if(result.status==='ready'){setRows(old=>[...old.filter(r=>r.page!==page),...result.value.map(row=>makeRow(row,page))].sort((a,b)=>a.page-b.page));setCompleted(old=>[...new Set([...old,page])]);}
    else{setFailed(old=>[...new Set([...old,page])]);const reason=result.detail??(result.status==='invalid-response'?'AI returned an incomplete or unreadable result':result.status==='rate-limited'?'AI request limit reached':result.status==='blocked'?'Sign in again before continuing':result.status==='invalid-request'?'Page exceeded the request limit':'AI service unavailable');setMessage('Page '+page+': '+reason+'. Completed pages are retained. Retry remaining pages or review them manually.');}
   },setActivePage,(page,nextStage)=>{setActivePage(page);setStage(nextStage);setStageStarted(Date.now());setStageElapsed(0);});
  }catch(e){setMessage(control.signal.aborted?'Analysis cancelled. Completed pages are retained.':e instanceof Error?e.message:'Exam processing unavailable.');}
  finally{if(controller.current===control){controller.current=null;setBusy(false);setActivePage(null);setStage(null);setStageStarted(0);}}
 }
 function loadSample(){if(!demoMath||context&&context.subjectId!==demoMath.id)return;resetDocument();setSubject(context?.subjectId??demoMath.id);setFiles([]);setTitle(context?.title??'Demo marked exam '+new Date().toLocaleDateString());setAuthorised(true);setExample(true);setRows(sample.map((row,i)=>makeRow(row,i+1)));setMessage('Fictional example only — no AI was called. Review and save to test the learning-engine connection.');}
 function addManual(){setRows(old=>[...old,makeRow({reference:'',prompt:'',workings:'',solution:'',topic:'',maxMarks:null,teacherMarks:null,category:'unknown',notes:'',uncertain:true,sectionIds:[],covered:false},prepared?.pageCount??1)]);setRows(old=>old.map((r,i)=>i===old.length-1?{...r,include:true}:r));setReviewed(false);}
 const included=rows.filter(r=>r.include);
 const marked=included.filter(r=>r.maxMarks!==null&&r.teacherMarks!==null),earned=marked.reduce((n,r)=>n+(r.teacherMarks??0),0),maximum=marked.reduce((n,r)=>n+(r.maxMarks??0),0);
 const complete=!request||!prepared||completed.length===prepared.pageCount;
 const canReview=complete||partialConfirmed;
 const pdfSelected=files.length===1&&(/\.pdf$/i.test(files[0]?.name??'')||files[0]?.type==='application/pdf');
 const valid=included.length>0&&included.every(r=>r.prompt.trim()&&r.reference.trim()&&(r.teacherMarks===null||r.maxMarks!==null&&r.teacherMarks>=0&&r.teacherMarks<=r.maxMarks));
 async function commit(){if(!reviewed||!authorised||!valid||!canReview||busy||!subject||!title.trim())return;setBusy(true);setMessage('');try{const ok=await save({subjectId:subject,title,authorised,reviewed,...(context?{examId:context.examId}:{}),questions:included.map(({id:_id,page:_page,include:_include,...row})=>row)});if(ok){reset();setMessage('Interactive paper saved. All reviewed questions can be practised below; confirmed covered questions also enter Study Mode.');}else setMessage('Save not confirmed. Check marks, unique exam title, scope and library capacity.');}catch{setMessage('Exam save unavailable. Your review is still here.');}finally{setBusy(false);}}
 return <section className="sl-ui sl-card sl-stack sl-marked-exam" aria-label="Marked exam import">
  <div className="sl-row sl-marked-exam-heading"><div><strong>{context?'Marked paper (optional)':'Learn from previous exams'}</strong></div><Button disabled={disabled||open} onClick={()=>setOpen(true)}>{context?'📎 Attach images / PDF':'Upload marked exam'}</Button></div>
  {open&&<div className="sl-stack sl-marked-exam-form"><div className="sl-row sl-marked-exam-heading"><h3>Import a marked exam</h3><Button variant="outline" disabled={busy} onClick={()=>{if(!rows.length&&!files.length||window.confirm('Discard this unsaved exam import?'))reset();}}>Cancel</Button></div>
   {!context&&<><SelectField label="Subject" value={subject} options={[{id:'',label:'Choose a subject'},...subjects]} disabled={busy||!!prepared||rows.length>0&&!example} onChange={v=>{setSubject(v);setReviewed(false);}}/>
   <TextInput label="Exam title" value={title} maxLength={200} disabled={busy} onChange={e=>{setTitle(e.target.value);setReviewed(false);}} placeholder="e.g. Christmas maths test"/></>}
   <label className="sl-field"><span className="sl-label">Upload a PDF or photographs</span><NativeInput type="file" multiple accept={examAttachmentAccept} disabled={busy} onChange={e=>{const next=Array.from(e.target.files??[]);e.target.value='';if(next.length&&(!rows.length||window.confirm('Replace extracted questions with new files?')))changeFiles(next);}}/></label>
   {files.length>0&&<ol className="sl-marked-exam-pages">{files.map((file,i)=><li key={i}><span>{i+1}. {file.name}</span><Button variant="outline" size="sm" disabled={busy||i===0} aria-label={'Move page '+(i+1)+' up'} onClick={()=>move(i,-1)}>↑</Button><Button variant="outline" size="sm" disabled={busy||i===files.length-1} aria-label={'Move page '+(i+1)+' down'} onClick={()=>move(i,1)}>↓</Button><Button variant="outline" size="sm" disabled={busy} aria-label={'Remove page '+(i+1)} onClick={()=>changeFiles(files.filter((_,n)=>n!==i))}>Remove</Button></li>)}</ol>}
   <Checkbox label="I may process this exam and have removed personal identifiers" checked={authorised} disabled={busy} onChange={v=>{setAuthorised(v);setReviewed(false);}}/>
   <p className="sl-help">PDFs are opened directly. JPEG, PNG, WebP and iPhone HEIC/HEIF photos are converted locally without cropping. {request?'AI analyses each page after you start, using PDF text where available as well as a page image. The original PDF is not saved to your account.':'The original document stays in your browser. Live AI is not available here.'} Up to 60 pages; a PDF can be up to 32 MB.</p>
   <div className="sl-row"><Button disabled={busy||!subject||!title.trim()||!authorised||!files.length||!!prepared&&!!request&&complete} onClick={()=>void process()}>{busy?(activePage?'Analysing page '+activePage+'…':'Preparing files…'):prepared&&request&&!complete?'Retry remaining pages':request?(pdfSelected?'Analyse PDF':'Combine and analyse exam'):'Prepare combined PDF'}</Button>{busy&&<Button variant="outline" disabled={!controller.current} onClick={()=>controller.current?.abort()}>Cancel processing</Button>}{demo&&<Button variant="outline" disabled={busy||!demoMath||!!context&&context.subjectId!==demoMath.id} onClick={loadSample}>Load sample analysis</Button>}</div>
   {busy&&controller.current&&<div className="sl-marked-exam-status" role="status" aria-live="polite"><strong>{activePage!==null?'Page '+activePage+(prepared?' of '+prepared.pageCount:'')+' · ':''}{stage??'Preparing uploaded files'}</strong><span>{stageElapsed}s elapsed{stage==='AI extracting questions'||stage==='Retrying incomplete AI response'?' · Waiting for AI response':''}</span></div>}
   {prepared&&<><p>{prepared.pageCount} pages prepared. {request&&completed.length+' of '+prepared.pageCount+' analysed.'} {failed.length>0&&'Failed pages: '+failed.join(', ')}</p>{pdfUrl.current&&<a href={pdfUrl.current} download="marked-exam.pdf">{pdfSelected?'Download original PDF':'Download combined exam PDF'}</a>}{request&&!complete&&<progress value={completed.length} max={prepared.pageCount} aria-label="Exam analysis progress"/>}</>}
   {(rows.length>0||prepared)&&<div className="sl-stack"><h4>Review extracted questions</h4>{prepared&&request&&!complete&&!busy&&<Checkbox label="Continue with manual review of unanalysed pages (I will add missing questions myself)" checked={partialConfirmed} onChange={v=>{setPartialConfirmed(v);setReviewed(false);}}/>}<p className="sl-help">Confirm the wording, marks and proposed corrections against the original. Merge continuation fragments manually and exclude duplicate rows. Uncertain marks should stay blank. Only confirmed covered topics enter automatic practice.</p>
    <p>{included.length} selected questions · {marked.length} with visible marks · {earned}/{maximum} known marks (not necessarily the full paper total)</p>
    <p>{included.filter(r=>r.covered||r.sectionIds.length>0).length} questions have confirmed topic coverage.</p>
    <Button variant="outline" disabled={busy||!included.length} onClick={()=>{if(window.confirm('Confirm that every included question with a named topic has been taught, including all its required concepts?')){setRows(old=>old.map(r=>r.include&&r.topic.trim()?{...r,covered:true}:r));setReviewed(false);}}}>Confirm all reviewed topics were taught</Button>
    <div className="sl-row">{markedExamCategories.map(c=><span key={c.id}>{c.label}: {marked.filter(r=>r.category===c.id).reduce((n,r)=>n+(r.maxMarks??0)-(r.teacherMarks??0),0)} marks lost</span>)}</div>
    {rows.map(r=><details key={r.id} className="sl-marked-exam-question" open={r.uncertain||undefined}><summary>{r.reference||'New question'} · {r.teacherMarks??'?'}/{r.maxMarks??'?'} · {r.topic||'Unmapped'}{r.uncertain?' · Check source':''}{!r.include?' · Excluded':''}</summary><div className="sl-stack">
     <Checkbox label="Include this question" checked={r.include} disabled={busy} onChange={v=>changeRow(r.id,{include:v})}/>
     <TextInput label="Question reference" value={r.reference} maxLength={200} disabled={busy} onChange={e=>changeRow(r.id,{reference:e.target.value})}/>
     <TextArea label="Question wording" value={r.prompt} maxLength={6000} rows={3} disabled={busy} onChange={e=>changeRow(r.id,{prompt:e.target.value})}/>
     <TextArea label="Original student answer" value={r.workings} maxLength={6000} rows={2} disabled={busy} onChange={e=>changeRow(r.id,{workings:e.target.value})}/>
     <TextArea label="Reviewed correction or marking guidance" value={r.solution} maxLength={6000} rows={3} disabled={busy} onChange={e=>changeRow(r.id,{solution:e.target.value})}/>
     <div className="sl-row"><TextInput label="Teacher marks" type="number" min={0} max={r.maxMarks??1000} value={r.teacherMarks??''} disabled={busy} onChange={e=>changeRow(r.id,{teacherMarks:e.target.value===''?null:Number(e.target.value)})}/><TextInput label="Available marks" type="number" min={1} max={1000} value={r.maxMarks??''} disabled={busy} onChange={e=>changeRow(r.id,{maxMarks:e.target.value===''?null:Number(e.target.value)})}/></div>
     <SelectField label="Reason for lost marks" options={markedExamCategories} value={r.category} disabled={busy} onChange={v=>changeRow(r.id,{category:v as MarkedExamQuestion['category']})}/>
     <TextInput label="Topic" value={r.topic} maxLength={180} disabled={busy} onChange={e=>changeRow(r.id,{topic:e.target.value})}/>
     {scope.length>0&&<details><summary>Link to existing covered sections</summary>{scope.map(s=><Checkbox key={s.id} label={s.label} checked={r.sectionIds.includes(s.id)} disabled={busy} onChange={v=>changeRow(r.id,{sectionIds:v?[...r.sectionIds,s.id]:r.sectionIds.filter(id=>id!==s.id)})}/>)}</details>}
     <Checkbox label="I confirm this question's topic has been taught (create or link a covered topic if needed)" checked={r.covered} disabled={busy} onChange={v=>changeRow(r.id,{covered:v})}/>
     <TextArea label="Mistake notes / uncertainties" value={r.notes} maxLength={500} rows={2} disabled={busy} onChange={e=>changeRow(r.id,{notes:e.target.value})}/>
    </div></details>)}
    <Button variant="outline" disabled={busy} onClick={addManual}>Add missing question manually</Button>
    <Checkbox label="I checked every included question and mark against the exam, corrected the proposed guidance and confirmed topic coverage where appropriate" checked={reviewed} disabled={busy||!canReview} onChange={setReviewed}/>
    <Button disabled={busy||!valid||!reviewed||!authorised||!subject||!title.trim()||!canReview} onClick={()=>void commit()}>Save exam to learning system</Button>
   </div>}
  </div>}
  {message&&<p role="status">{message}</p>}
  {history.length>0&&<details><summary>Interactive exam papers ({history.length})</summary>{history.map(m=><ReviewedSchoolPaper key={m.id} snapshot={snapshot} material={m} request={request} save={savePractice}/>)}<a href={pagesBase?pagesBase+'study/':'/study'}>Open Study Mode</a></details>}
 </section>;
}
