import {useEffect,useRef,useState} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {chooseDriveFile,googleDriveConfigured,loadDrivePicker} from './google-drive-picker';
export function GoogleDriveFileButton({onFile,disabled=false}:{onFile:(file:File)=>void|Promise<void>;disabled?:boolean}){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const live=useRef(true),pending=useRef(false),locked=useRef(disabled);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 useEffect(()=>{locked.current=disabled;},[disabled]);
 async function pick(){
  if(disabled||pending.current)return;pending.current=true;setBusy(true);setMessage('');
  try{
   if(!ready){await loadDrivePicker();if(live.current)setReady(true);return;}
   const current=()=>live.current&&!locked.current;
   const file=await chooseDriveFile(current);if(file&&current())await onFile(file);
  }catch(e){if(live.current)setMessage(e instanceof Error?e.message:'Google Drive could not be opened.');}
  finally{pending.current=false;if(live.current)setBusy(false);}
 }
 if(!googleDriveConfigured)return null;
 return <div className="sl-stack"><NativeButton type="button" disabled={disabled||busy} onClick={()=>void pick()}>{busy?'Opening Google Drive…':ready?'Choose from Google Drive':'Enable Google Drive import'}</NativeButton>{message&&<p role="status">{message}</p>}</div>;
}
