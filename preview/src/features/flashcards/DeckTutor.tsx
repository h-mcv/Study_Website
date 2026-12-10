import {useEffect,useRef,useState} from 'react';
import {Button,Checkbox,TextArea} from '../../ui/controls';
import {askDeckTutor,type TutorContext,type TutorExchange} from './deck-tutor.ts';
import type {createStudyAiJson} from '../../data/study-ai-json';
export function DeckTutor({context,request,close,onPendingChange}:{context:TutorContext;request:ReturnType<typeof createStudyAiJson>;close:()=>void;onPendingChange?:((pending:boolean)=>void)|undefined}){
 const [question,setQuestion]=useState(''),[history,setHistory]=useState<TutorExchange[]>([]),[share,setShare]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[]);
 useEffect(()=>{onPendingChange?.(busy);return()=>onPendingChange?.(false);},[busy,onPendingChange]);
 function cancel(){pending.current?.abort();pending.current=null;setBusy(false);setMessage('Request cancelled.');}
 async function send(){
  if(!share||pending.current||!question.trim())return;
  const text=question.trim(),controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{
   const result=await askDeckTutor(context,text,history,request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'){setHistory(previous=>[...previous,{question:text,reply:result.value}].slice(-30));setQuestion('');}
   else setMessage(result.status==='rate-limited'?'The AI service is busy. Try again later.':'Sparky could not return a valid response. Try a shorter question.');
  }catch{if(!controller.signal.aborted)setMessage('Sparky could not answer this question.');}finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 return <section className="sl-card sl-stack" aria-label="Flashcard deck tutor">
 <div className="sl-row"><h3>Ask Sparky about {context.topic}</h3><Button variant="outline" disabled={busy} onClick={close}>Close deck tutor</Button></div>
 <p>This tutor uses excerpts from {context.cards.length} of {context.total} cards in your selected section.{context.truncated?' Some cards or long answers are omitted or shortened.':''} Images, recordings, IDs and review history are not sent. Chat is temporary and does not change your deck.</p>
 <Checkbox label="Share these card excerpts with Sparky" checked={share} disabled={busy} onChange={setShare}/>
 <details><summary>Review the text that can be sent</summary>{context.cards.map((card,index)=><div className="flashcard-face" key={index}><strong>{card.prompt}</strong><p style={{whiteSpace:'pre-wrap'}}>{card.answer}</p></div>)}</details>
 {history.map((row,index)=><article className="sl-card sl-stack" key={index}><strong>You</strong><p style={{whiteSpace:'pre-wrap'}}>{row.question}</p><strong>Sparky</strong><p style={{whiteSpace:'pre-wrap'}}>{row.reply}</p></article>)}
 <form className="sl-stack" onSubmit={event=>{event.preventDefault();void send();}}><TextArea label="Ask about this deck" value={question} onChange={event=>setQuestion(event.target.value)} maxLength={3000} rows={4} disabled={busy}/><div className="sl-row"><Button type="submit" disabled={busy||!share||!question.trim()||!context.cards.length}>Send deck question</Button>{busy&&<Button variant="outline" onClick={cancel}>Cancel deck question</Button>}<Button variant="outline" disabled={busy||!history.length} onClick={()=>{setHistory([]);setQuestion('');setMessage('');}}>Clear deck chat</Button></div></form>
 {busy&&<p role="status">Sparky is reviewing your selected excerpts…</p>}{message&&<p role="status">{message}</p>}
 </section>;
}
