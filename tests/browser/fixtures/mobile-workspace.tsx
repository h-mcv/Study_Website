import {useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {NativeButton,NativeInput} from '../../../preview/src/ui/native-controls';
import {MobileFlashcardWorkspace} from '../../../preview/src/features/mobile/MobileFlashcardWorkspace';
import {useMobileDraftGuard} from '../../../preview/src/features/mobile/use-mobile-draft-guard';
import type {createMobileDraftGuard} from '../../../preview/src/features/mobile/draft-leave-guard';
import {useMobileCardSwipe} from '../../../preview/src/features/mobile/card-swipe';

import {AccountFlashcardEditor,type SaveAccountChange} from '../../../preview/src/features/flashcards/AccountFlashcardEditor';
import type {LegacyStudySnapshot} from '../../../preview/src/data/legacy-snapshot';
type Guard=ReturnType<typeof createMobileDraftGuard>;
function Fixture(){
 const [owner,setOwner]=useState('first'),[actual,setActual]=useState(false);
 return <><NativeButton type="button" onClick={()=>setOwner(value=>value==='first'?'second':'first')}>Change fixture owner</NativeButton><NativeButton type="button" onClick={()=>{setOwner('first');setActual(true);}}>Open actual editor fixture</NativeButton>{actual?<ActualWorkspace key={owner} owner={owner}/>:<Workspace key={owner} owner={owner}/>}</>;
}
function Study(){
 const [answer,setAnswer]=useState('');
 const [card,setCard]=useState(1);
 const swipe=useMobileCardSwipe(true,direction=>setCard(previous=>Math.max(1,previous+(direction==='next'?1:-1))));
 return <>
  <div {...swipe} data-fixture-card>Card {card}</div>
  <label>Practice answer<NativeInput value={answer} onChange={event=>setAnswer(event.currentTarget.value)}/></label>
 </>;
}
function Editor({guard}:{guard:Guard}){
 const [value,setValue]=useState('');
 const [saved,setSaved]=useState('');
 const [token,setToken]=useState<ReturnType<Guard['beginSave']>>(null);
 return <>
  <label>Draft answer<NativeInput value={value} onChange={event=>{setValue(event.currentTarget.value);guard.markEdited();}}/></label>
  <NativeButton type="button" onClick={()=>setToken(guard.beginSave())}>Start fixture save</NativeButton>
  <NativeButton type="button" disabled={!token} onClick={()=>{
   if(!token)return;
   setSaved(value);
   guard.finishSave(token,true);setToken(null);
  }}>Confirm fixture save</NativeButton>
  <p>Saved: {saved}</p>
 </>;
}
function Workspace({owner}:{owner:string}){
 const {guard,status}=useMobileDraftGuard();
 return <><h1>{owner}</h1><MobileFlashcardWorkspace draftStatus={status}
  study={<Study/>} editor={<Editor guard={guard}/>} recovery={<p>Recovery fixture</p>}/></>;
}
function ActualWorkspace({owner}:{owner:string}){
 const {guard,status}=useMobileDraftGuard(owner);
 const [snapshot,setSnapshot]=useState<LegacyStudySnapshot>({settings:{},subjects:[{id:'m',name:'Maths'}],flashcardDecks:[{id:'deck',isPrivate:true,subjectId:'m',topic:'Algebra',cards:[{id:'card',front:owner+' prompt',back:'Original answer'}]}]});
 const [revision,setRevision]=useState('rev-1'),[waiting,setWaiting]=useState(false),[outcome,setOutcome]=useState(''),[leaving,setLeaving]=useState(false);
 const pending=useRef<((confirmed:boolean)=>void)|null>(null);
 const save:SaveAccountChange=async(expected,change)=>{
  if(expected!==revision||pending.current)return false;
  const changed=change(snapshot);
  if('error' in changed){setOutcome(changed.error);return false;}
  setWaiting(true);
  const confirmed=await new Promise<boolean>(resolve=>{pending.current=resolve;});
  pending.current=null;setWaiting(false);
  if(!confirmed){setOutcome('Fixture save not confirmed');return false;}
  setSnapshot(changed.snapshot);setRevision('rev-'+(Number(revision.slice(4))+1));setOutcome('Fixture receipt confirmed');
  return true;
 };
 return <><h1>{owner} actual editor</h1>
 <NativeButton type="button" onClick={()=>{if(guard.canLeave(()=>false))setLeaving(true);}}>Attempt leave actual editor</NativeButton>
 {leaving&&<p>Leave allowed</p>}
 {waiting&&<><NativeButton type="button" onClick={()=>pending.current?.(false)}>Reject actual save</NativeButton><NativeButton type="button" onClick={()=>pending.current?.(true)}>Confirm actual save</NativeButton></>}
 <p>{outcome}</p>
 <MobileFlashcardWorkspace draftStatus={status} study={<Study/>} recovery={<p>Actual recovery</p>}
  editor={<AccountFlashcardEditor snapshot={snapshot} revision={revision} save={save} guard={guard} draftOwner={owner} draftBrand="lc" offline/>}/>
 </>;
}
const root=document.getElementById('root');
if(root)createRoot(root).render(<Fixture/>);
