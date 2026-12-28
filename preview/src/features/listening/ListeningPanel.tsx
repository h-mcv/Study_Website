import {useEffect,useRef,useState,type ReactNode} from 'react';
import {site} from '../../site';
import {Button,SelectField} from '../../ui/controls';
import {NativeInput} from '../../ui/native-controls';
import {isRecord} from '../../data/legacy-snapshot';
import {PracticeLog,useActiveTime,usePracticeStore} from '../practice/practice';
import {deleteMedia,listMedia,saveMedia} from '../practice/media-store';
import type {PaperDocument} from '../papers/paper-catalogue';
import {describeListeningKey,listeningNote} from './listening-papers';
import '../../ui/tokens.css';
import './listening.css';

type Section={start:number;end:number};
const clock=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
const sectionsKey=(owner:string,id:string)=>'studylc-listening-sections:'+owner+':'+id;
function readSections(owner:string,id:string):Section[]{
 try{
  const raw:unknown=JSON.parse(localStorage.getItem(sectionsKey(owner,id))??'[]');
  return Array.isArray(raw)?raw.slice(0,40).flatMap(row=>isRecord(row)&&typeof row.start==='number'&&typeof row.end==='number'&&row.start>=0&&row.end>row.start?[{start:row.start,end:row.end}]:[]):[];
 }catch{return [];}
}

/** Wraps a listening paper with a player for the student's own copy of the
 * recording. Other papers pass straight through. */
export function ListeningPanel({paper,children}:{paper:PaperDocument;children:ReactNode}){
 const note=listeningNote(paper);
 return note?<Listening key={paper.id} paper={paper} note={note}>{children}</Listening>:<>{children}</>;
}

function Listening({paper,note,children}:{paper:PaperDocument;note:string;children:ReactNode}){
 const owner=usePracticeStore()?.owner??null;
 const [audio,setAudio]=useState<{id:string|null;name:string;blob:Blob}|null>(null),[url,setUrl]=useState(''),[message,setMessage]=useState('');
 const [playing,setPlaying]=useState(false),[speed,setSpeed]=useState('1'),[start,setStart]=useState<number|null>(null),[end,setEnd]=useState<number|null>(null),[repeat,setRepeat]=useState(false);
 const [sections,setSections]=useState<Section[]>([]),[position,setPosition]=useState(0);
 const player=useRef<HTMLAudioElement>(null),started=useRef(false),picked=useRef(false),shownOwner=useRef<string|null>(null);
 const time=useActiveTime(playing);
 const touch=()=>{if(started.current)time.touch();};

 useEffect(()=>{
  let active=true;
  // A file chosen while sign-in was still loading is not thrown away.
  if(shownOwner.current&&shownOwner.current!==owner){picked.current=false;setAudio(null);setSections([]);}
  shownOwner.current=owner;
  if(!owner)return;
  setSections(readSections(owner,paper.id));
  void listMedia(owner,'listening').then(rows=>{
   const row=rows.find(item=>item.key===paper.id);
   if(active&&row&&!picked.current)setAudio({id:row.id,name:row.label,blob:row.blob});
  }).catch(()=>{});
  return()=>{active=false;};
 },[owner,paper.id]);
 useEffect(()=>{
  if(!audio){setUrl('');return;}
  const next=URL.createObjectURL(audio.blob);setUrl(next);setPlaying(false);setStart(null);setEnd(null);setRepeat(false);
  return()=>URL.revokeObjectURL(next);
 },[audio]);
 useEffect(()=>{if(player.current)player.current.playbackRate=Number(speed);},[speed,url]);

 async function choose(file:File|undefined){
  if(!file)return;
  if(!file.type.startsWith('audio/')&&!/\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(file.name)){setMessage('Choose an audio file, such as an MP3.');return;}
  picked.current=true;setMessage('');
  const name=file.name.slice(0,160),id=crypto.randomUUID();
  setAudio({id:null,name,blob:file});
  if(!owner)return;
  try{
   const previous=(await listMedia(owner,'listening')).filter(row=>row.key===paper.id);
   await saveMedia({id,owner,kind:'listening',key:paper.id,label:name,createdAt:Date.now(),seconds:0,blob:file});
   for(const row of previous)await deleteMedia(owner,row.id);
   setAudio(current=>current?.blob===file?{...current,id}:current);
  }catch{setMessage('The file plays now, but it is too large to keep for next time.');}
 }
 async function remove(){
  if(owner&&audio?.id)await deleteMedia(owner,audio.id).catch(()=>{});
  setAudio(null);setPlaying(false);
 }
 function keep(next:Section[]){
  setSections(next);
  if(owner)try{localStorage.setItem(sectionsKey(owner,paper.id),JSON.stringify(next));}catch{setMessage('Sections are only kept until you leave this paper.');}
 }
 const seek=(to:number)=>{if(player.current)player.current.currentTime=Math.max(0,to);};
 const playSection=(section:Section)=>{setStart(section.start);setEnd(section.end);setRepeat(true);seek(section.start);void player.current?.play().catch(()=>{});};
 const ready=start!==null&&end!==null&&end>start;

 return <div className="listening" onPointerDownCapture={touch} onKeyDownCapture={touch}>
  <section className="listening-setup sl-card sl-stack" aria-label="Listening practice">
   <h2 className="sl-card-heading">Listening practice</h2>
   <p>{note} The recording is not included in {site.brand}. If you have it, from the <a href="https://www.examinations.ie/" target="_blank" rel="noopener noreferrer">State Examinations Commission</a> or your school, choose the file and play it while you answer. It stays on this device.</p>
   <div className="sl-row">
    <label className="listening-file sl-button" data-variant="outline">{audio?'Change audio file':'Choose audio file'}
     <NativeInput unstyled className="listening-file-input" type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac" onChange={event=>{void choose(event.currentTarget.files?.[0]);event.currentTarget.value='';}}/></label>
    {audio&&<><span className="sl-help listening-name">{audio.name}</span><span className="sl-grow"/><Button variant="ghost" size="sm" onClick={()=>void remove()}>Remove audio</Button></>}
   </div>
   {message&&<p role="status">{message}</p>}
   {url&&<PracticeLog kind="listening" entryKey={paper.id} time={time} label="listening practice" describe={describeListeningKey}/>}
  </section>
  {children}
  {url&&<section className="listening-player sl-card sl-stack" aria-label="Recording player">
   <audio ref={player} controls src={url} aria-label={'Listening recording: '+audio?.name}
    onPlay={()=>{started.current=true;time.touch();setPlaying(true);}} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)}
    onLoadedMetadata={event=>{event.currentTarget.playbackRate=Number(speed);}}
    onError={()=>setMessage('This file could not be played. Try an MP3 copy.')}
    onTimeUpdate={event=>{const at=event.currentTarget.currentTime;setPosition(at);if(repeat&&ready&&at>=end)seek(start);}}/>
   <div className="sl-row listening-controls">
    <Button variant="outline" size="sm" onClick={()=>seek((player.current?.currentTime??0)-10)}>Back 10s</Button>
    <Button variant="outline" size="sm" onClick={()=>seek((player.current?.currentTime??0)-5)}>Back 5s</Button>
    <Button variant="outline" size="sm" onClick={()=>seek((player.current?.currentTime??0)+5)}>Forward 5s</Button>
    <details className="listening-more"><summary>Speed and repeat</summary><div className="sl-stack">
     <SelectField label="Speed" value={speed} onChange={setSpeed} options={['0.75','0.85','1','1.15','1.25'].map(id=>({id,label:id==='1'?'Normal speed':id+'×'}))}/>
     <div className="sl-row">
      <Button variant="outline" size="sm" onClick={()=>{setStart(position);setRepeat(false);if(end!==null&&end<=position)setEnd(null);}}>Start here{start!==null?' ('+clock(start)+')':''}</Button>
      <Button variant="outline" size="sm" disabled={start===null||position<=start} onClick={()=>setEnd(position)}>End here{end!==null?' ('+clock(end)+')':''}</Button>
      <Button variant={repeat?'primary':'outline'} size="sm" aria-pressed={repeat} disabled={!ready} onClick={()=>{if(!repeat&&start!==null)seek(start);setRepeat(v=>!v);}}>{repeat?'Stop repeating':'Repeat section'}</Button>
      <Button variant="ghost" size="sm" disabled={!ready||sections.length>=40} onClick={()=>{if(ready)keep([...sections.filter(s=>s.start!==start||s.end!==end),{start,end}].sort((a,b)=>a.start-b.start));}}>Save section</Button>
     </div>
     {sections.length>0&&<ul className="listening-sections" aria-label="Saved sections">{sections.map((section,index)=><li key={section.start+'-'+section.end}>
      <Button variant="secondary" size="sm" onClick={()=>playSection(section)}>Part {index+1}: {clock(section.start)}–{clock(section.end)}</Button>
      <Button variant="ghost" size="sm" aria-label={'Delete part '+(index+1)} onClick={()=>keep(sections.filter(s=>s!==section))}>Delete</Button></li>)}</ul>}
    </div></details>
   </div>
  </section>}
 </div>;
}
