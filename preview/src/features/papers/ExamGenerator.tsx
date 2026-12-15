import {useEffect,useRef,useState} from 'react';
import {Button,TextArea} from '../../ui/controls';
import {NativeInput} from '../../ui/native-controls';
import type {createStudyAiJson} from '../../data/study-ai-json.ts';
import {archivedSpec,generateExam,type GeneratedExam} from './exam-generator.ts';
import type {PaperDocument} from './paper-catalogue.ts';

const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>(({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'} as Record<string,string>)[c]??c));
function exportExam(exam:GeneratedExam,paper:PaperDocument,scheme:boolean){
 const e=escapeHtml;
 const content=exam.plan.sections.map(s=>'<section><h2>'+e(s.title)+'</h2><p>'+e(s.instructions)+'</p><p>Answer '+s.choose+' of '+s.questions.length+' questions.</p>'+s.questions.map(slot=>{
  const q=exam.questions.find(x=>x.id===slot.id)!;
  return '<article><h3>'+e(slot.id)+' — '+slot.marks+' marks</h3>'+(!scheme?'<p>'+e(q.stimulus)+'</p>':'<p>'+e(q.topic)+' · '+e(q.outcome)+'</p>')+q.parts.map(p=>'<div class="part"><b>'+e(p.label)+' ('+p.marks+' marks)</b><p>'+e(scheme?p.answer:p.prompt)+'</p>'+(scheme?'<ul>'+p.criteria.map(c=>'<li>'+c.marks+' marks — '+e(c.description)+'</li>').join('')+'</ul>':'<div class="lines"></div>')+'</div>').join('')+'</article>';
 }).join('')+'</section>').join('');
 const html='<!doctype html><html lang="en"><meta charset="utf-8"><title>StudyLC AI practice '+(scheme?'marking scheme':'exam')+'</title><style>@page{size:A4;margin:18mm}body{font:15px/1.5 system-ui;color:#111;max-width:760px;margin:32px auto;padding:0 12px}h1,h2,h3{line-height:1.2}p{white-space:pre-wrap}article{border-top:1px solid #999;margin:20px 0}.part{break-inside:avoid}.lines{height:90px;background:repeating-linear-gradient(white 0px,white 28px,#bbb 29px,white 30px)}@media print{body{margin:0}}</style><h1>'+e(paper.subjectName)+' — '+(scheme?'Marking scheme':'Practice examination')+'</h1><p>AI-generated practice material · Not an official SEC paper</p><p>'+e(paper.label)+' · '+e(paper.language)+' · '+exam.plan.minutes+' minutes · '+exam.plan.total+' marks</p><p>'+e(exam.plan.instructions)+'</p>'+content+'<p>AI output may contain errors. Check independently.</p></html>';
 const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='practice-'+paper.subjectId+'-'+(scheme?'marking-scheme':'exam')+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function ExamGenerator({paper,docs,preferred,folder,request,onClose}:{paper:PaperDocument;docs:readonly PaperDocument[];preferred?:string|undefined;folder?:ReadonlyMap<string,File>|null|undefined;request?:ReturnType<typeof createStudyAiJson>|undefined;onClose:()=>void}){
 const [specFile,setSpecFile]=useState<File|null>(null),[specText,setSpecText]=useState('');
 const [exam,setExam]=useState<GeneratedExam|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[showScheme,setShowScheme]=useState(false);
 const [answers,setAnswers]=useState<Record<string,string>>({});
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
 const spec=archivedSpec(paper);
 async function start(){
  if(!request||active.current)return;
  const controller=new AbortController();active.current=controller;setBusy(true);setMessage('Preparing sources…');setExam(null);setAnswers({});setShowScheme(false);
  try{
   const result=await generateExam({paper,docs,request,signal:controller.signal,progress:m=>{if(active.current===controller)setMessage(m);},...(preferred?{preferred}:{}),...(folder?{folder}:{}),...(specFile?{specFile}:{}),...(specText.trim()?{specText}:{})});
   if(active.current===controller&&!controller.signal.aborted){setExam(result);setMessage('Exam generated.');}
  }catch(error){if(active.current===controller&&!controller.signal.aborted)setMessage(error instanceof Error?error.message:'Exam could not be generated.');}
  finally{if(active.current===controller){active.current=null;setBusy(false);}}
 }
 function close(){if(exam&&Object.values(answers).some(Boolean)&&!window.confirm('Close this generated exam? Typed answers will be lost.'))return;onClose();}
 return <section className="sl-card sl-stack" aria-label="Create exam">
  <div className="sl-row"><h2>Create exam</h2><span className="sl-grow"/><Button variant="outline" onClick={close}>Close</Button></div>
  <p>{paper.subjectName} · {paper.label} · {paper.year} format</p>
  {!request?<p>Sign in to create a new exam using AI.</p>:!exam?<><p>Generate a fresh written paper and separate marking scheme using the selected exam, other matching exam years and the course specification. No official paper or saved answers will be modified.</p>
   <details open={!spec}><summary>Course specification {spec?'(automatically selected; change if needed)':'(required)'}</summary>
    {spec&&<p className="sl-help">Archive: {spec.file}. Verify that this is the intended syllabus version.</p>}
    <label className="sl-field"><span className="sl-label">Official specification PDF (optional override)</span><NativeInput type="file" accept="application/pdf,.pdf" disabled={busy} onChange={event=>setSpecFile(event.target.files?.[0]??null)}/></label>
    {!specFile&&<TextArea label="Or paste official specification text" value={specText} onChange={event=>setSpecText(event.target.value)} rows={4} maxLength={350000} disabled={busy}/>}
   </details>
   <div className="sl-row"><Button disabled={busy||(!spec&&!specFile&&specText.trim().length<150)} onClick={()=>void start()}>Generate exam</Button>{busy&&<Button variant="outline" onClick={()=>{active.current?.abort();active.current=null;setBusy(false);setMessage('Generation cancelled.');}}>Cancel</Button>}</div>
   <p className="sl-help">Written exams only. Long source documents are sampled; generated material is not official and may require review. The AI service may impose usage limits.</p>
  </>:<>
   <h3>{paper.subjectName} — AI-generated practice examination</h3><p>{exam.plan.minutes} minutes · {exam.plan.total} marks · Not an official SEC examination</p>
   <p style={{whiteSpace:'pre-wrap'}}>{exam.plan.instructions}</p>
   <div className="sl-row"><Button variant="outline" onClick={()=>exportExam(exam,paper,false)}>Download printable exam</Button><Button variant="outline" onClick={()=>exportExam(exam,paper,true)}>Download marking scheme</Button><Button variant="outline" onClick={()=>setShowScheme(v=>!v)}>{showScheme?'Hide marking scheme':'Show marking scheme'}</Button></div>
   {exam.plan.sections.map(section=><section className="sl-stack" key={section.title+section.questions[0]?.id}><h3>{section.title}</h3><p>{section.instructions} (Answer {section.choose} of {section.questions.length}.)</p>{section.questions.map(slot=>{
    const q=exam.questions.find(x=>x.id===slot.id)!;
    return <article className="sl-card sl-stack" key={slot.id}><h4>{slot.id} · {slot.marks} marks</h4>{q.stimulus&&<p style={{whiteSpace:'pre-wrap'}}>{q.stimulus}</p>}{q.parts.map(part=>{
     const key=slot.id+'::'+part.label;
     return <div className="sl-stack" key={key}><strong>{part.label} · {part.marks} marks</strong><p style={{whiteSpace:'pre-wrap'}}>{part.prompt}</p><TextArea label="Your answer" value={answers[key]??''} onChange={event=>setAnswers(previous=>({...previous,[key]:event.target.value}))} rows={3}/>{showScheme&&<div className="sl-card sl-stack"><strong>Suggested answer</strong><p style={{whiteSpace:'pre-wrap'}}>{part.answer}</p>{part.criteria.map((c,i)=><p key={i}>{c.marks} marks — {c.description}</p>)}<p className="sl-help">{q.topic} · {q.outcome}</p></div>}</div>;
    })}</article>;
   })}</section>)}
   <details><summary>Generation sources and limitations</summary><p>{exam.specSource}</p>{exam.sources.map(s=><p key={s}>{s}</p>)}{exam.sampled&&<p>Long references were sampled for the AI context.</p>}<p>Check the marking scheme independently. Downloads are printable HTML (open in a browser and print to PDF). Typed answers are temporary and are not saved to your official-paper history.</p></details>
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
