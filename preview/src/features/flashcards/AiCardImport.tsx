import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {type createStudyAiJson,type StudyAiImage} from '../../data/study-ai-json';
import {compressMathsPhoto} from '../assistant/maths-photo';
import {decodeGeneratedCards,generationPrompt,validReviewedCards,type ReviewedCard} from './ai-card-generation';
export function AiCardImport({request,save,close}:{request:ReturnType<typeof createStudyAiJson>;save:(cards:ReviewedCard[])=>Promise<boolean>;close:()=>void}){
 const [notes,setNotes]=useState(''),[count,setCount]=useState('10'),[photo,setPhoto]=useState<StudyAiImage|null>(null),[cards,setCards]=useState<ReviewedCard[]>([]),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null),version=useRef(0),dispatching=useRef(false);
 useEffect(()=>()=>{pending.current?.abort();version.current++;},[]);
 async function choose(file:File){
  const n=++version.current;setPreparing(true);setPhoto(null);setMessage('');
  try{const image=await compressMathsPhoto(file);if(n===version.current)setPhoto(image);}
  catch{if(n===version.current)setMessage('Could not prepare this photo.');}
  finally{if(n===version.current)setPreparing(false);}
 }
 async function generate(){
  const input=generationPrompt(notes,!!photo,Number(count));if(!input||pending.current||preparing||saving)return;
  if(cards.length&&!window.confirm('Replace the current suggestions? Download them first if needed.'))return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{
   const result=await request({...input,...(photo?{image:photo}:{})},decodeGeneratedCards,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'){setCards(result.value);setMessage(result.value.length?'Review each suggestion before saving.':'No readable study material was returned.');}
   else setMessage(result.status==='rate-limited'?'The AI service is busy. Try again later.':'Could not generate valid flashcards. Your notes and current suggestions are unchanged.');
  }catch{if(pending.current===controller)setMessage('Generation unavailable.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 function change(i:number,key:'front'|'back',value:string){setCards(old=>old.map((card,index)=>index===i?{...card,[key]:value}:card));}
 async function submit(){
  if(dispatching.current||busy||!validReviewedCards(cards))return;
  dispatching.current=true;setSaving(true);
  try{if(await save(cards.map(card=>({front:card.front.trim(),back:card.back.trim()}))))close();else setMessage('The account save could not be confirmed. Download your suggestions before leaving.');}
  catch{setMessage('The save could not be confirmed.');}finally{dispatching.current=false;setSaving(false);}
 }
 function download(){const url=URL.createObjectURL(new Blob([JSON.stringify({cards},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='reviewed-flashcards.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <section className="planner-form" aria-label="AI flashcard import"><h3>Generate flashcards from notes or a photo</h3><p>Only clicking Generate sends the entered notes and selected compressed photo to the AI service. Remove private details. Nothing is saved to your deck until you review and confirm.</p>
 <fieldset disabled={busy||saving||preparing} className="planner-form" style={{border:0,padding:0,margin:0,minWidth:0}}>
 <label>Study notes<NativeTextArea value={notes} onChange={event=>setNotes(event.currentTarget.value)} maxLength={18000} rows={6}/></label>
 <label>Study photo<NativeInput type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void choose(file);}}/></label>
 {photo&&<><img src={'data:image/jpeg;base64,'+photo.data} alt="Prepared study notes" style={{maxWidth:'100%',maxHeight:220,objectFit:'contain'}}/><NativeButton type="button" onClick={()=>setPhoto(null)}>Remove photo</NativeButton></>}
 <label>Maximum suggestions<NativeSelect value={count} onChange={event=>setCount(event.currentTarget.value)}>{[5,10,20,30,40].map(n=><option key={n} value={n}>{n}</option>)}</NativeSelect></label>
 <NativeButton type="button" disabled={!generationPrompt(notes,!!photo,Number(count))} onClick={()=>void generate()}>Generate suggestions</NativeButton>
 {cards.map((card,index)=><div key={index} className="sl-card sl-stack"><label>Question {index+1}<NativeTextArea aria-label={"Question "+(index+1)} value={card.front} maxLength={2000} onChange={e=>change(index,'front',e.currentTarget.value)}/></label><label>Answer {index+1}<NativeTextArea aria-label={"Answer "+(index+1)} value={card.back} maxLength={5000} onChange={e=>change(index,'back',e.currentTarget.value)}/></label><NativeButton type="button" onClick={()=>setCards(old=>old.filter((_,i)=>i!==index))}>Remove suggestion {index+1}</NativeButton></div>)}
 {cards.length>0&&<div className="study-actions"><NativeButton type="button" disabled={!validReviewedCards(cards)} onClick={()=>void submit()}>Save {cards.length} reviewed cards</NativeButton><NativeButton type="button" onClick={download}>Download suggestions</NativeButton></div>}
 </fieldset>
 {busy&&<><p role="status">Generating suggestions…</p><NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);}}>Cancel generation</NativeButton></>}
 {preparing&&<p role="status">Preparing photo locally…</p>}
 {message&&<p role="status">{message}</p>}
 <NativeButton type="button" disabled={saving} onClick={()=>{if(!notes.trim()&&!cards.length&&!photo||window.confirm('Close this generation panel? Download suggestions first if needed.'))close();}}>Close generation panel</NativeButton>
 </section>;
}
