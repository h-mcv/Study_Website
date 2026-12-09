import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {NativeButton,NativeInput} from '../../../preview/src/ui/native-controls';
import {MobileFlashcardWorkspace} from '../../../preview/src/features/mobile/MobileFlashcardWorkspace';
import {useMobileDraftGuard} from '../../../preview/src/features/mobile/use-mobile-draft-guard';

function Fixture(){
 const [owner,setOwner]=useState('first');
 return <><NativeButton type="button" onClick={()=>setOwner('second')}>Change fixture owner</NativeButton><Workspace key={owner} owner={owner}/></>;
}
function Workspace({owner}:{owner:string}){
 const {guard,status}=useMobileDraftGuard();
 const [value,setValue]=useState('');
 const [study,setStudy]=useState('');
 const [saved,setSaved]=useState('');
 const editor=<>
  <label>Draft answer<NativeInput value={value} onChange={event=>{setValue(event.currentTarget.value);guard.markEdited();}}/></label>
  <NativeButton type="button" onClick={()=>{
   const token=guard.beginSave();
   if(!token)return;
   setSaved(value);
   guard.finishSave(token,true);
  }}>Confirm fixture save</NativeButton>
  <p>Saved: {saved}</p>
 </>;
 return <><h1>{owner}</h1><MobileFlashcardWorkspace draftStatus={status}
  study={<label>Practice answer<NativeInput value={study} onChange={event=>setStudy(event.currentTarget.value)}/></label>}
  editor={editor} recovery={<p>Recovery fixture</p>}/></>;
}
const root=document.getElementById('root');
if(root)createRoot(root).render(<Fixture/>);
