import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {usePracticeStore} from '../practice/practice';
import {deleteMedia,listMedia,saveMedia,type StoredMedia} from '../practice/media-store';

const MAX_SECONDS=300;
const clock=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
const extension=(type:string)=>type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';

/** Records in the browser and keeps the result on this device only. */
export function Recorder({language,languageLabel,entryKey,label,onRecording,onPlaying}:{
 language:string;languageLabel:string;entryKey:string;label:string;onRecording:(on:boolean)=>void;onPlaying:(on:boolean)=>void;
}){
 const owner=usePracticeStore()?.owner??null;
 const [saved,setSaved]=useState<StoredMedia[]>([]),[unsaved,setUnsaved]=useState<StoredMedia[]>([]);
 const [state,setState]=useState<'idle'|'starting'|'recording'>('idle'),[seconds,setSeconds]=useState(0),[message,setMessage]=useState('');
 const recorder=useRef<MediaRecorder|null>(null),alive=useRef(true),timer=useRef(0);
 const supported=typeof window.MediaRecorder==='function'&&!!navigator.mediaDevices?.getUserMedia;

 useEffect(()=>{
  let active=true;setSaved([]);
  if(owner)void listMedia(owner,'recording').then(rows=>{if(active)setSaved(rows);}).catch(()=>{if(active)setMessage('Saved recordings could not be opened in this browser.');});
  return()=>{active=false;};
 },[owner]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;window.clearInterval(timer.current);if(recorder.current?.state==='recording')recorder.current.stop();onRecording(false);onPlaying(false);};},[onRecording,onPlaying]);

 async function start(){
  if(state!=='idle')return;
  setState('starting');setMessage('');
  let stream:MediaStream;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true});}
  catch{setState('idle');setMessage('The microphone could not be used. Allow microphone access for this site and try again.');return;}
  const release=()=>stream.getTracks().forEach(track=>track.stop());
  if(!alive.current){release();return;}
  let next:MediaRecorder;
  try{next=new MediaRecorder(stream);}catch{release();setState('idle');setMessage('This browser could not start recording.');return;}
  const chunks:Blob[]=[],began=Date.now(),details={owner,key:entryKey,label};
  next.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
  next.onstop=()=>{
   release();window.clearInterval(timer.current);recorder.current=null;
   if(alive.current){setState('idle');onRecording(false);}
   const blob=new Blob(chunks,{type:next.mimeType||chunks[0]?.type||'audio/webm'});
   if(!blob.size){if(alive.current)setMessage('Nothing was recorded.');return;}
   const media:StoredMedia={id:crypto.randomUUID(),owner:details.owner??'',kind:'recording',key:details.key,label:details.label,createdAt:Date.now(),seconds:Math.round((Date.now()-began)/1000),blob};
   const keepHere=(why:string)=>{if(alive.current){setUnsaved(rows=>[media,...rows]);setMessage(why);}};
   if(!details.owner){keepHere('This recording is only kept until you leave the page. Download it if you want it.');return;}
   void saveMedia(media).then(()=>listMedia(media.owner,'recording')).then(rows=>{if(alive.current)setSaved(rows);})
    .catch(()=>keepHere('This recording could not be saved in the browser. Download it before leaving the page.'));
  };
  recorder.current=next;next.start(1000);
  setSeconds(0);setState('recording');onRecording(true);
  timer.current=window.setInterval(()=>{
   const elapsed=(Date.now()-began)/1000;setSeconds(elapsed);
   if(elapsed>=MAX_SECONDS&&next.state==='recording'){next.stop();setMessage('Recording stopped at five minutes.');}
  },500);
 }
 const stop=()=>{if(recorder.current?.state==='recording')recorder.current.stop();};
 async function remove(media:StoredMedia){
  if(!window.confirm('Delete this recording from this device?'))return;
  setUnsaved(rows=>rows.filter(row=>row.id!==media.id));
  if(!media.owner)return;
  try{await deleteMedia(media.owner,media.id);setSaved(await listMedia(media.owner,'recording'));}
  catch{setMessage('The recording could not be deleted.');}
 }
 const rows=[...unsaved,...saved].filter(row=>row.key.startsWith(language+'/'));
 return <div className="sl-stack" role="group" aria-label="Recording">
  {supported?<div className="sl-row">
    {state==='recording'?<Button variant="danger" onClick={stop}>Stop recording</Button>:<Button disabled={state==='starting'} onClick={()=>void start()}>Record your answer</Button>}
    {state==='recording'&&<span role="status" className="sl-num">Recording {clock(seconds)}</span>}
   </div>:<p>This browser cannot record audio. You can still practise the questions aloud.</p>}
  <p className="sl-help">Recordings stay in this browser on this device. They are not uploaded or synced. The oldest is removed after 30.</p>
  {message&&<p role="status">{message}</p>}
  {rows.length>0&&<details className="sl-disclosure" open><summary>Your {languageLabel} recordings ({rows.length})</summary>
   <ul className="oral-recordings">{rows.map(row=><Recording key={row.id} media={row} onPlaying={onPlaying} onDelete={()=>void remove(row)}/>)}</ul></details>}
 </div>;
}

function Recording({media,onPlaying,onDelete}:{media:StoredMedia;onPlaying:(on:boolean)=>void;onDelete:()=>void}){
 const [url,setUrl]=useState('');
 useEffect(()=>{const next=URL.createObjectURL(media.blob);setUrl(next);return()=>{URL.revokeObjectURL(next);onPlaying(false);};},[media.blob,onPlaying]);
 const when=new Date(media.createdAt).toLocaleString('en-IE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 return <li className="sl-stack">
  <span><strong>{media.label}</strong><br/><span className="sl-help">{when} · {clock(media.seconds)}</span></span>
  {url&&<audio controls preload="metadata" src={url} aria-label={'Recording from '+when} onPlay={()=>onPlaying(true)} onPause={()=>onPlaying(false)} onEnded={()=>onPlaying(false)}/>}
  <span className="sl-row">
   {url&&<a href={url} download={'oral-'+media.key.replace('/','-')+'-'+new Date(media.createdAt).toISOString().slice(0,10)+'.'+extension(media.blob.type)}>Download</a>}
   <Button variant="ghost" size="sm" onClick={onDelete}>Delete</Button>
  </span>
 </li>;
}
