import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput,NativeTextArea} from '../../ui/native-controls';
import {MusicRecording,type ReadRecording} from './MusicRecording';
import {inspectMp3,type UploadRecording} from './music-file';
import type {AnalyseMusic} from './music-analysis';
import type {ManualExtract,ManualRow} from './manual-batch';

export type ExtractServices={upload:UploadRecording;read:ReadRecording;analyse:AnalyseMusic};

export function MusicExtractRow({row,services,change,questions,pending}:{row:ManualRow;services?:ExtractServices|undefined;
 change:(patch:Partial<ManualRow>)=>void;questions:(rows:Partial<ManualRow>[])=>boolean;pending:(busy:boolean)=>void}){
 const controller=useRef<AbortController|null>(null),file=useRef<HTMLInputElement>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[playhead,setPlayhead]=useState(0);
 const [piece,setPiece]=useState('');
 const extract=row.extract;
 const pendingCallback=useRef(pending);
 pendingCallback.current=pending;
 useEffect(()=>()=>{if(controller.current){controller.current.abort();pendingCallback.current(false);}},[]);
 function update(patch:Partial<ManualExtract>){if(extract)change({extract:{...extract,...patch}});}

 async function run(action:(signal:AbortSignal)=>Promise<void>){
  if(controller.current)return;
  const abort=new AbortController();
  controller.current=abort;
  pending(true);setBusy(true);setMessage('');
  try{await action(abort.signal);}
  catch{if(!abort.signal.aborted)setMessage('The recording service could not be reached. Your draft was retained.');}
  finally{
   if(controller.current===abort){
    controller.current=null;
    if(!abort.signal.aborted){pending(false);setBusy(false);}
   }
  }
 }

 return <div className="music-editor music-extract-editor">
  <p className="music-extract-prompt-note">The recording is the prompt. The AI creates the questions used during tests.</p>
  <label>Piece name (optional)<NativeInput value={extract?.piece??piece} maxLength={180} disabled={busy} onChange={event=>{
   if(extract)update({piece:event.currentTarget.value});else setPiece(event.currentTarget.value);
  }}/></label>
  <label>Composer (optional)<NativeInput value={row.composer??''} maxLength={180} disabled={busy} onChange={event=>change({composer:event.currentTarget.value})}/></label>
  {services&&<><NativeInput ref={file} hidden type="file" accept=".mp3,audio/mpeg" aria-label="MP3 recording" onChange={event=>{
   const selected=event.currentTarget.files?.[0];event.currentTarget.value='';
   if(!selected)return;
   void run(async signal=>{
    const duration=await inspectMp3(selected);
    if(signal.aborted)return;
    if(!duration){setMessage('Choose a playable MP3 under 25 MB.');return;}
    const recording=await services.upload(selected,duration);
    if(signal.aborted)return;
    if(!recording){setMessage('The upload could not be confirmed. Your draft was retained.');return;}
    setPlayhead(0);
    change({extract:{recording,piece:extract?.piece??piece,start:'0',end:String(duration),accepted:'',marking:''},front:'',back:''});
   });
  }}/>
  <div className="row music-upload-row"><NativeButton type="button" className="button" disabled={busy} onClick={()=>file.current?.click()}>🎵 {extract?'Replace MP3':'Upload MP3'}</NativeButton>
   <span className="small">{extract?.recording.audioName??'MP3 only · max 25 MB'}</span></div></>}
  {extract&&<>
   <MusicRecording key={extract.recording.audioPath} path={extract.recording.audioPath} start={0} end={null} {...(services?{read:services.read}:{})} onPlayhead={setPlayhead}/>
   <div className="music-crop-grid">
    <label>Start (seconds)<NativeInput type="number" step="0.1" min="0" value={extract.start} disabled={busy} onChange={event=>update({start:event.currentTarget.value})}/></label>
    <label>End (seconds)<NativeInput type="number" step="0.1" min="0" value={extract.end} disabled={busy} onChange={event=>update({end:event.currentTarget.value})}/></label>
   </div>
   <div className="row music-crop-buttons"><NativeButton type="button" className="button ghost" disabled={busy} onClick={()=>update({start:String(Math.round(playhead*10)/10)})}>Set start to playhead</NativeButton>
    <NativeButton type="button" className="button ghost" disabled={busy} onClick={()=>update({end:String(Math.min(extract.recording.durationSeconds,Math.round(playhead*10)/10))})}>Set end to playhead</NativeButton></div>
   {services&&<NativeButton type="button" className="button primary music-generate-button" disabled={busy} onClick={()=>{
    if(row.front.trim()&&row.back.trim()&&!window.confirm('Replace this question and analysis with a new draft?'))return;
    void run(async signal=>{
     const startSeconds=Number(extract.start),endSeconds=Number(extract.end);
     if(!extract.start||!extract.end||!Number.isFinite(startSeconds)||!Number.isFinite(endSeconds)||startSeconds<0||endSeconds<=startSeconds||endSeconds>extract.recording.durationSeconds||endSeconds-startSeconds>600){
      setMessage('Choose a valid recording interval of up to 10 minutes.');return;
     }
     const result=await services.analyse({storagePath:extract.recording.audioPath,startSeconds,endSeconds,pieceTitle:extract.piece,composer:row.composer??''},signal);
     if(signal.aborted)return;
     if(!result?.questions.length){setMessage('No listening questions were returned. Your draft was retained.');return;}
     const added=questions(result.questions.map(question=>({
      front:question.question,back:result.analysis,
      extract:{...extract,accepted:question.acceptedAnswers.join('\n'),marking:question.markingNotes,uncertainties:result.uncertainties},
     })));
     setMessage(added?'Review the analysis and listening questions before saving.':'Remove unused card rows before adding these listening questions.');
    });
   }}>🤖 Analyse extract &amp; generate test questions</NativeButton>}
   <label>Listening question<NativeInput value={row.front} maxLength={2000} disabled={busy} onChange={event=>change({front:event.currentTarget.value})}/></label>
   <label>Analysis<NativeTextArea rows={4} value={row.back} maxLength={20000} disabled={busy} onChange={event=>change({back:event.currentTarget.value})}/></label>
   <label>Accepted answers (one per line)<NativeTextArea value={extract.accepted} maxLength={3000} disabled={busy} onChange={event=>update({accepted:event.currentTarget.value})}/></label>
   <label>Marking notes<NativeTextArea value={extract.marking} maxLength={3000} disabled={busy} onChange={event=>update({marking:event.currentTarget.value})}/></label>
   {!!extract.uncertainties?.length&&<ul className="small">{extract.uncertainties.map((note,index)=><li key={index}>{note}</li>)}</ul>}
  </>}
  <p className="small music-analysis-status" role="status">{busy?'Preparing the recording…':message||(!extract?'Upload a recording, choose the time range, then analyse it.':'')}</p>
  <p className="small">🔒 Recordings are stored privately. Decks with MP3s stay private and are kept out of the Community.</p>
 </div>;
}
