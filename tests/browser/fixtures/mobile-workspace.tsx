import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {NativeButton,NativeInput} from '../../../preview/src/ui/native-controls';
import {MobileFlashcardWorkspace} from '../../../preview/src/features/mobile/MobileFlashcardWorkspace';
import {useMobileDraftGuard} from '../../../preview/src/features/mobile/use-mobile-draft-guard';
import type {createMobileDraftGuard} from '../../../preview/src/features/mobile/draft-leave-guard';
import {useMobileCardSwipe} from '../../../preview/src/features/mobile/card-swipe';

type Guard=ReturnType<typeof createMobileDraftGuard>;
function Fixture(){
 const [owner,setOwner]=useState('first');
 return <><NativeButton type="button" onClick={()=>setOwner('second')}>Change fixture owner</NativeButton><Workspace key={owner} owner={owner}/></>;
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
const root=document.getElementById('root');
if(root)createRoot(root).render(<Fixture/>);
