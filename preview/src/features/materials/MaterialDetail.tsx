import {useEffect,useRef,useState} from 'react';
import {Button,Checkbox,TextArea,TextInput} from '../../ui/controls';
import {NativeButton} from '../../ui/native-controls';
import {applyMaterialCommand,readStudyMaterials,type Material} from '../learning/study-materials';
import {extractMaterialQuestions} from '../learning/material-extraction';
import {applyGeneratedCards,generateCards,type GeneratedCard} from '../flashcards/generated-cards';
import type {RenderedPdf} from '../papers/pdf-renderer';
import {readMaterialFiles,splitNumberedQuestions,type ReviewQuestion} from './material-library';
import {aiFailure,draftAnswers,drawPage,maxPagesPerRun,openMaterialPdf,readPage,writeTestQuestions,type PageContent} from './material-ai';
import {kindLabel,runLibraryCommand,subjectList} from './MaterialLibrary';
import type {MaterialServices} from './MaterialServices';

type Draft=ReviewQuestion&{key:string;include:boolean};
type CardDraft=GeneratedCard&{key:string;include:boolean};

function PageThumb({pdf,n,selected,toggle,view}:{pdf:RenderedPdf;n:number;selected:boolean;toggle:()=>void;view:()=>void}){
 const [node,setNode]=useState<HTMLElement|null>(null),[url,setUrl]=useState(''),[failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!node||url||failed)return;
  const controller=new AbortController();
  const observer=new IntersectionObserver(([entry])=>{
   if(!entry?.isIntersecting)return;
   observer.disconnect();
   void drawPage(pdf,n,300,controller.signal).then(canvas=>{if(!controller.signal.aborted)setUrl(canvas.toDataURL('image/jpeg',.8));}).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
  },{rootMargin:'300px'});
  observer.observe(node);
  return()=>{observer.disconnect();controller.abort();};
 },[node,pdf,n,url,failed]);
 return <li className={'lib-page'+(selected?' selected':'')} ref={setNode}>
  <NativeButton unstyled type="button" className="lib-page-pick" aria-pressed={selected} aria-label={'Page '+n} onClick={toggle}>
   {url?<img src={url} alt=""/>:<span className="lib-page-wait">{failed?'No preview':'…'}</span>}
   <span className="lib-page-number">{selected?'✓ ':''}{n}</span>
  </NativeButton>
  <NativeButton unstyled type="button" className="lib-page-view" aria-label={'Enlarge page '+n} onClick={view}>Enlarge</NativeButton>
 </li>;
}
function PageViewer({pdf,n,close}:{pdf:RenderedPdf;n:number;close:()=>void}){
 const [url,setUrl]=useState(''),dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const node=dialog.current;node?.showModal();return()=>node?.close();},[]);
 useEffect(()=>{
  const controller=new AbortController();
  void drawPage(pdf,n,0,controller.signal).then(canvas=>{if(!controller.signal.aborted)setUrl(canvas.toDataURL('image/jpeg',.9));}).catch(()=>{});
  return()=>controller.abort();
 },[pdf,n]);
 return <dialog ref={dialog} className="lib-viewer" aria-label={'Page '+n} onCancel={e=>{e.preventDefault();e.stopPropagation();close();}}>
  <div className="lib-row"><strong>Page {n}</strong><Button variant="outline" size="sm" onClick={close}>Close page</Button></div>
  {url?<img src={url} alt={'Page '+n}/>:<p role="status">Loading page…</p>}
 </dialog>;
}

export function MaterialDetail({services,material,note,back,onDirty}:{services:MaterialServices;material:Material;note:string;back:()=>void;onDirty?:((dirty:boolean)=>void)|undefined}){
 const library=readStudyMaterials(services.snapshot),file=readMaterialFiles(services.snapshot).find(f=>f.materialId===material.id);
 const questions=library?.questions.filter(q=>q.materialId===material.id)??[];
 const subject=subjectList(services.snapshot).find(s=>s.id===material.subjectId);
 const schoolTest=material.kind==='school-exam';
 const [pdf,setPdf]=useState<RenderedPdf>(),[missing,setMissing]=useState(false),[selected,setSelected]=useState<number[]>([]),[viewing,setViewing]=useState(0);
 const [drafts,setDrafts]=useState<Draft[]>([]),[cards,setCards]=useState<CardDraft[]>([]),[busy,setBusy]=useState(''),[message,setMessage]=useState(note),[limit,setLimit]=useState(8);
 const job=useRef<AbortController|null>(null),services_=useRef(services);services_.current=services;
 useEffect(()=>{
  if(!file)return;
  const controller=new AbortController();let opened:RenderedPdf|undefined;
  void (async()=>{
   const blob=await services_.current.store.get(file.id);
   if(!blob){if(!controller.signal.aborted)setMissing(true);return;}
   const document=await openMaterialPdf(blob,controller.signal);
   if(controller.signal.aborted){void document.destroy();return;}
   opened=document;setPdf(document);
   if(document.numPages===1)setSelected([1]);
  })().catch(()=>{if(!controller.signal.aborted)setMissing(true);});
  return()=>{controller.abort();void opened?.destroy();};
 },[file?.id]);
 useEffect(()=>()=>job.current?.abort(),[]);
 const unsaved=drafts.length>0||cards.length>0;
 useEffect(()=>{onDirty?.(unsaved);return()=>onDirty?.(false);},[unsaved]);
 const mayLeave=()=>!unsaved||window.confirm('Leave without saving? The questions and cards you have not saved will be lost.');

 function toggle(n:number){setSelected(old=>old.includes(n)?old.filter(x=>x!==n):[...old,n].sort((a,b)=>a-b));}
 /** Read the chosen pages one at a time; keep whatever succeeded. */
 async function eachPage(verb:string,work:(page:PageContent,signal:AbortSignal)=>Promise<string>){
  if(!pdf||job.current||!selected.length)return;
  if(selected.length>maxPagesPerRun){setMessage('Choose up to '+maxPagesPerRun+' pages at a time.');return;}
  const controller=new AbortController();job.current=controller;setMessage('');
  const problems:string[]=[];
  try{
   for(const [i,n] of selected.entries()){
    setBusy(verb+' page '+n+' ('+(i+1)+' of '+selected.length+')…');
    try{
     const problem=await work(await readPage(pdf,n,controller.signal),controller.signal);
     if(problem){problems.push('Page '+n+': '+problem);if(problem.startsWith('The AI limit'))break;}
    }catch(e){if(controller.signal.aborted)throw e;problems.push('Page '+n+': '+(e instanceof Error?e.message:'could not be read'));}
    controller.signal.throwIfAborted();
   }
   setMessage(problems.join(' '));
  }catch{setMessage(controller.signal.aborted?'Stopped. What was already read is still below.':'Those pages could not be read.');}
  finally{job.current=null;setBusy('');}
 }
 const toDraft=(row:ReviewQuestion):Draft=>({...row,key:crypto.randomUUID(),include:true});
 function findQuestions(){
  const request=services.request;if(!request)return;
  setDrafts([]);setCards([]);
  void eachPage('Finding questions on',async(page,signal)=>{
   const result=await extractMaterialQuestions(page.image?{kind:material.kind,image:page.image}:{kind:material.kind,page:{page:page.page,text:page.text}},request,signal);
   if(result.status!=='ready')return aiFailure(result.status);
   const rows=result.value.filter(q=>q.prompt.trim()).map(q=>toDraft({reference:q.reference||'p.'+page.page,prompt:q.prompt,solution:q.solution,maxMarks:q.maxMarks,teacherMarks:schoolTest?q.teacherMarks:null}));
   setDrafts(old=>[...old,...rows]);
   return rows.length?'':'no questions found.';
  });
 }
 function splitQuestions(){
  setDrafts([]);setCards([]);
  void eachPage('Reading',async page=>{
   const rows=splitNumberedQuestions(page.text).map(q=>toDraft({reference:'p.'+page.page+' '+q.reference,prompt:q.prompt,solution:'',maxMarks:null,teacherMarks:null}));
   setDrafts(old=>[...old,...rows]);
   return rows.length?'':page.text?'no numbered questions found.':'this is a scan, so it needs AI to read it.';
  });
 }
 function writeQuestions(){
  const request=services.request;if(!request)return;
  setDrafts([]);setCards([]);
  const count=Math.max(2,Math.min(6,Math.ceil(12/selected.length)));
  void eachPage('Writing questions from',async(page,signal)=>{
   const result=await writeTestQuestions({subject:subject?.name??'',page,count},request,signal);
   if(result.status!=='ready')return aiFailure(result.status);
   setDrafts(old=>[...old,...result.value.map(row=>toDraft({...row,reference:'p.'+page.page+' · '+(old.length+1)}))]);
   return result.value.length?'':'not enough on this page for a question.';
  });
 }
 function makeCards(){
  const request=services.request;if(!request)return;
  setDrafts([]);setCards([]);
  const count=Math.max(3,Math.min(12,Math.ceil(30/selected.length)));
  void eachPage('Making cards from',async(page,signal)=>{
   const result=await generateCards({subject:(subject?.name??'Study').slice(0,120),topic:material.title.slice(0,120),notes:page.text,format:'mixed',maxCards:count,...(page.image?{image:page.image}:{})},request,signal);
   if(result.status!=='ready')return aiFailure(result.status);
   setCards(old=>[...old,...result.value.cards.map(card=>({...card,key:crypto.randomUUID(),include:true}))].slice(0,40));
   return '';
  });
 }
 async function fillAnswers(){
  const request=services.request;
  const blank=drafts.filter(d=>d.include&&!d.solution.trim()).slice(0,12);
  if(!request||!blank.length||job.current)return;
  const controller=new AbortController();job.current=controller;setBusy('Drafting answers…');setMessage('');
  try{
   const result=await draftAnswers(subject?.name??'',blank.map(d=>d.prompt.slice(0,1500)),request,controller.signal);
   if(result.status==='ready'){
    setDrafts(old=>old.map(d=>{const at=blank.findIndex(b=>b.key===d.key);return at>=0&&result.value[at]?{...d,solution:result.value[at]!}:d;}));
    setMessage('Answers drafted by AI. Check them against your book before saving.');
   }else setMessage(aiFailure(result.status));
  }finally{job.current=null;setBusy('');}
 }
 async function saveQuestions(){
  const chosen=drafts.filter(d=>d.include&&d.prompt.trim());
  if(!chosen.length||job.current)return;
  setBusy('Saving questions…');
  const result=await runLibraryCommand(services,{kind:'save-material-questions',materialId:material.id,questions:chosen.map(({key:_key,include:_include,...row})=>row)});
  setBusy('');
  if('error' in result){setMessage(result.error);return;}
  setDrafts([]);setMessage(result.saved+(result.saved===1?' question saved.':' questions saved.')+(result.skipped?' '+result.skipped+' already in your library.':''));
 }
 async function saveCards(){
  const chosen=cards.filter(c=>c.include).map(({key:_key,include:_include,...card})=>card);
  if(!chosen.length||job.current)return;
  setBusy('Saving cards…');
  const base=material.title.trim().slice(0,110);
  let topic=base,problem='';
  const target=()=>({subjectId:material.subjectId,topic});
  // A deck per save: never append to one the student may have edited.
  for(let n=2;n<20;n++){
   const check=applyGeneratedCards(services.snapshot,target(),chosen);
   if(!('error' in check)){problem='';break;}
   problem=check.error;if(!problem.startsWith('A deck with that topic'))break;
   topic=base+' ('+n+')';
  }
  const saved=!problem&&await services.save(current=>applyGeneratedCards(current,target(),chosen));
  setBusy('');
  if(!saved){setMessage(problem||'The cards were not saved. Check your connection and try again.');return;}
  setCards([]);setMessage('Saved to a new flashcard deck: '+topic+'.');
 }
 async function remove(){
  if(!window.confirm('Delete '+material.title+' and its '+questions.length+' questions? Flashcard decks made from it are kept.'))return;
  const result=await runLibraryCommand(services,{kind:'delete-material',materialId:material.id});
  if('error' in result){setMessage(result.error);return;}
  if(file)await services.store.remove([file.id]);
  back();
 }
 async function removeQuestion(id:string){
  if(!window.confirm('Delete this question and its results?'))return;
  if(!await services.save(current=>applyMaterialCommand(current,{kind:'remove-material-question',questionId:id})))setMessage('The question was not deleted.');
 }
 const patch=(key:string,change:Partial<Draft>)=>setDrafts(old=>old.map(d=>d.key===key?{...d,...change}:d));
 const patchCard=(key:string,change:Partial<CardDraft>)=>setCards(old=>old.map(d=>d.key===key?{...d,...change}:d));
 const marks=(value:string)=>value===''?null:Math.max(0,Math.min(1000,Math.round(Number(value))));
 const chosen=drafts.filter(d=>d.include).length,chosenCards=cards.filter(c=>c.include).length;
 return <div className="lib">
  <NativeButton unstyled type="button" className="lib-back" onClick={()=>{if(mayLeave())back();}}>← All material</NativeButton>
  <div className="lib-head">
   <div><span className="lib-badge">{kindLabel(material.kind)}</span><h3>{material.title}</h3><p>{[subject?.name,file?file.pages+(file.pages===1?' page':' pages'):'',questions.length+(questions.length===1?' question':' questions')].filter(Boolean).join(' · ')}</p></div>
   <div className="lib-row">{questions.length>0&&services.practise&&<Button onClick={()=>{if(mayLeave())services.practise!({type:'material',materialId:material.id});}}>Practise these questions</Button>}<Button variant="outline" onClick={()=>void remove()}>Delete</Button></div>
  </div>
  {file&&<section className="lib-section" aria-label="Pages">
   <div className="lib-section-head"><h4>1 · Choose pages</h4>{pdf&&pdf.numPages>1&&<NativeButton unstyled type="button" className="lib-link" onClick={()=>setSelected(selected.length?[]:Array.from({length:Math.min(pdf.numPages,maxPagesPerRun)},(_,i)=>i+1))}>{selected.length?'Clear':pdf.numPages>maxPagesPerRun?'Choose first '+maxPagesPerRun:'Choose all'}</NativeButton>}</div>
   {missing?<p role="alert">The pages are not on this device. They were added on another one and have no account copy.</p>:!pdf?<p role="status">Opening pages…</p>:
   <ul className="lib-pages">{Array.from({length:pdf.numPages},(_,i)=><PageThumb key={i} pdf={pdf} n={i+1} selected={selected.includes(i+1)} toggle={()=>toggle(i+1)} view={()=>setViewing(i+1)}/>)}</ul>}
   {pdf&&<>
    <h4>2 · Make something from {selected.length?selected.length===1?'page '+selected[0]:selected.length+' pages':'them'}</h4>
    <div className="lib-actions">
     <NativeButton unstyled type="button" className="lib-action" disabled={!selected.length||!!busy||!services.request} onClick={findQuestions}><strong>Find the questions</strong><span>Copy out the questions printed on the page</span></NativeButton>
     <NativeButton unstyled type="button" className="lib-action" disabled={!selected.length||!!busy||!services.request} onClick={writeQuestions}><strong>Write a test</strong><span>New questions on what the page says</span></NativeButton>
     <NativeButton unstyled type="button" className="lib-action" disabled={!selected.length||!!busy||!services.request} onClick={makeCards}><strong>Make flashcards</strong><span>Key facts as a new deck</span></NativeButton>
    </div>
    <NativeButton unstyled type="button" className="lib-link" disabled={!selected.length||!!busy} onClick={splitQuestions}>Split numbered questions without AI</NativeButton>
    <p className="lib-fine">The AI options send only the chosen pages.</p>
   </>}
  </section>}
  {busy&&<div className="lib-busy" role="status"><span>{busy}</span>{job.current&&<Button variant="outline" size="sm" onClick={()=>job.current?.abort()}>Stop</Button>}</div>}
  {message&&<p className="lib-message" role="status">{message}</p>}
  {drafts.length>0&&<section className="lib-section" aria-label="Check the questions">
   <div className="lib-section-head"><h4>3 · Check, then save</h4><span>{chosen} of {drafts.length} chosen</span></div>
   {schoolTest&&<p className="lib-fine">Fill in your marks. Questions where you lost marks come back under School test mistakes.</p>}
   {drafts.map((d,i)=><div key={d.key} className={'lib-draft'+(d.include?'':' off')}>
    <Checkbox label={d.reference||'Question '+(i+1)} checked={d.include} disabled={!!busy} onChange={include=>patch(d.key,{include})}/>
    {d.include&&<>
     <TextArea label={'Question '+(i+1)} value={d.prompt} rows={2} maxLength={6000} disabled={!!busy} onChange={e=>patch(d.key,{prompt:e.target.value})}/>
     <TextArea label={'Answer '+(i+1)} value={d.solution} rows={2} maxLength={6000} disabled={!!busy} onChange={e=>patch(d.key,{solution:e.target.value})}/>
     <div className="lib-marks"><TextInput label="Marks" type="number" min={1} max={1000} value={d.maxMarks??''} disabled={!!busy} onChange={e=>patch(d.key,{maxMarks:marks(e.target.value)||null})}/>
      {schoolTest&&<TextInput label="You got" type="number" min={0} max={d.maxMarks??1000} value={d.teacherMarks??''} disabled={!!busy} onChange={e=>patch(d.key,{teacherMarks:marks(e.target.value)})}/>}</div>
    </>}
   </div>)}
   <div className="lib-row lib-sticky">
    <Button disabled={!!busy||!chosen} onClick={()=>void saveQuestions()}>Save {chosen} {chosen===1?'question':'questions'}</Button>
    {services.request&&drafts.some(d=>d.include&&!d.solution.trim())&&<Button variant="outline" disabled={!!busy} onClick={()=>void fillAnswers()}>Draft missing answers</Button>}
    <Button variant="outline" disabled={!!busy} onClick={()=>setDrafts([])}>Discard</Button>
   </div>
  </section>}
  {cards.length>0&&<section className="lib-section" aria-label="Check the flashcards">
   <div className="lib-section-head"><h4>3 · Check, then save</h4><span>{chosenCards} of {cards.length} chosen</span></div>
   {cards.map((card,i)=><div key={card.key} className={'lib-draft'+(card.include?'':' off')}>
    <Checkbox label={'Card '+(i+1)} checked={card.include} disabled={!!busy} onChange={include=>patchCard(card.key,{include})}/>
    {card.include&&<div className="lib-card-fields"><TextArea label={'Front '+(i+1)} value={card.front} rows={2} maxLength={2000} disabled={!!busy} onChange={e=>patchCard(card.key,{front:e.target.value})}/><TextArea label={'Back '+(i+1)} value={card.back} rows={2} maxLength={8000} disabled={!!busy} onChange={e=>patchCard(card.key,{back:e.target.value})}/></div>}
   </div>)}
   <div className="lib-row lib-sticky"><Button disabled={!!busy||!chosenCards} onClick={()=>void saveCards()}>Save {chosenCards} cards</Button><Button variant="outline" disabled={!!busy} onClick={()=>setCards([])}>Discard</Button></div>
  </section>}
  <section className="lib-section" aria-label="Saved questions">
   <div className="lib-section-head"><h4>Saved questions</h4></div>
   {!questions.length&&<p className="lib-fine">{file?'None yet. Choose pages above.':'None yet.'}</p>}
   <ul className="lib-questions">{questions.slice(0,limit).map(q=><li key={q.id}>
    <div><strong>{q.reference}</strong><p>{q.prompt}</p>{q.teacherMarks!==null&&<span className="lib-fine">You got {q.teacherMarks} of {q.maxMarks}</span>}</div>
    <Button variant="outline" size="sm" aria-label={'Delete '+q.reference} onClick={()=>void removeQuestion(q.id)}>Delete</Button>
   </li>)}</ul>
   {questions.length>limit&&<Button variant="outline" onClick={()=>setLimit(limit+20)}>Show more</Button>}
  </section>
  {viewing>0&&pdf&&<PageViewer pdf={pdf} n={viewing} close={()=>setViewing(0)}/>}
 </div>;
}
