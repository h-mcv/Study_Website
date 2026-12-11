import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeSelect} from '../../ui/native-controls';
import {closetArt} from '../rewards/closet-art';
import {tourChapters,tourDelay} from './workspace-tour';
import {variant} from '../../site';

export function WorkspaceTour({yearGroup,slow,disabled=false}:{yearGroup:unknown;slow:boolean;disabled?:boolean}){
 const chapters=tourChapters(variant==='lc',yearGroup);
 const [open,setOpen]=useState(false),[index,setIndex]=useState(0),[choice,setChoice]=useState('all'),[revealed,setRevealed]=useState(false),[auto,setAuto]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const chapter=chapters[index]??chapters[0]!;
 const last=choice!=='all'||index===chapters.length-1;
 function close(){setAuto(false);setOpen(false);}
 function next(){if(last)close();else{setIndex(i=>i+1);setRevealed(false);}}
 useEffect(()=>{
  if(!open)return;
  const node=dialog.current;if(node&&!node.open)node.showModal();
  return()=>{if(node?.open)node.close();};
 },[open]);
 useEffect(()=>{
  if(!open||!auto||disabled||document.hidden)return;
  const timer=window.setTimeout(()=>{if(!document.hidden){if(!revealed)setRevealed(true);else if(last){setAuto(false);}else{setIndex(i=>i+1);setRevealed(false);}}},tourDelay(slow));
  return()=>window.clearTimeout(timer);
 },[open,auto,disabled,index,revealed,last,slow]);
 return <section className="sl-card sl-stack" aria-label="Workspace walkthrough">
  <h3>Explore the workspace</h3><p>Replay the full walkthrough or choose a chapter. Examples never modify your account.</p>
  <label>Tour chapter<NativeSelect aria-label="Tour chapter" value={choice} disabled={disabled||open} onChange={event=>setChoice(event.currentTarget.value)}><option value="all">Full walkthrough</option>{chapters.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</NativeSelect></label>
  <NativeButton type="button" disabled={disabled||open} onClick={()=>{setIndex(Math.max(0,chapters.findIndex(c=>c.id===choice)));setRevealed(false);setAuto(false);setOpen(true);}}>Start walkthrough</NativeButton>
  {open&&<dialog className="sl-dialog sl-stack" aria-label="Workspace demonstration" ref={dialog} onCancel={event=>{event.preventDefault();close();}}>
   <div className="sl-row"><img src={closetArt.idle} alt="" width={64} height={88} style={{filter:'var(--mascot-filter,none)',objectFit:'contain'}}/><div><p>Example only · {choice==='all'?'Chapter '+(index+1)+' of '+chapters.length:'Single chapter'}</p><h4>{chapter.title}</h4></div></div>
   <p>{chapter.description}</p><div className="flashcard-face sl-stack"><strong>{chapter.example}</strong><NativeButton type="button" disabled={revealed} onClick={()=>setRevealed(true)}>{chapter.action}</NativeButton>{revealed&&<p role="status">{chapter.result}</p>}</div>
   <div className="study-actions">{choice==='all'&&<NativeButton type="button" disabled={index===0} onClick={()=>{setIndex(i=>i-1);setRevealed(false);}}>Previous chapter</NativeButton>}<NativeButton type="button" onClick={next}>{last?'Finish walkthrough':'Next chapter'}</NativeButton>
    <NativeButton type="button" aria-pressed={auto} onClick={()=>setAuto(v=>!v)}>{auto?'Pause autoplay':'Play automatically'}</NativeButton><NativeButton type="button" onClick={close}>Exit walkthrough</NativeButton></div>
   <p className="sl-help">{slow?'Slower guided-tour timing enabled.':'Manual navigation is always available.'} No study records are created.</p>
  </dialog>}
 </section>;
}
