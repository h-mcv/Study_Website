import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {NativeInput} from '../../ui/native-controls';
import {type createStudyAiJson,type StudyAiImage} from '../../data/study-ai-json';
import {compressMathsPhoto} from '../assistant/maths-photo';
import {decodeExamPhoto,examPhotoPrompt,type PhotoRow} from './exam-photo-model';

export function ExamPhotoImport({request,onUse,onPendingChange,disabled=false}:{request:ReturnType<typeof createStudyAiJson>;onUse:(rows:PhotoRow[])=>void;onPendingChange?:((pending:boolean)=>void)|undefined;disabled?:boolean}){
 const [photo,setPhoto]=useState<StudyAiImage|null>(null),[rows,setRows]=useState<PhotoRow[]|null>(null),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null),generation=useRef(0);
 const hasDraft=!!photo||!!rows||busy||preparing;
 useEffect(()=>{onPendingChange?.(hasDraft);return()=>onPendingChange?.(false);},[hasDraft,onPendingChange]);
 useEffect(()=>()=>{pending.current?.abort();generation.current++;},[]);
 function reset(){pending.current?.abort();pending.current=null;generation.current++;setPhoto(null);setRows(null);setBusy(false);setPreparing(false);setMessage('');}
 async function choose(file:File){reset();const current=generation.current;setPreparing(true);try{const image=await compressMathsPhoto(file);if(current===generation.current)setPhoto(image);}catch(e){if(current===generation.current)setMessage(e instanceof Error?e.message:'Could not prepare this image.');}finally{if(current===generation.current)setPreparing(false);}}
 async function extract(){
  if(!photo||pending.current||preparing)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setRows(null);setMessage('');
  try{const result=await request({...examPhotoPrompt,image:photo},decodeExamPhoto,controller.signal);if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'){setRows(result.value);if(!result.value.length)setMessage('No readable examination rows were returned. Use manual setup or a clearer photo.');}
   else setMessage(result.status==='rate-limited'?'The AI service is busy. Try again later.':'Could not extract a valid timetable. Use manual setup or try a clearer image.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Photo extraction is unavailable.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 return <section className="sl-stack" aria-label="Exam timetable photo"><h3>Import a timetable photo</h3><p className="sl-help">The image is compressed locally. Only clicking Extract sends it to the authenticated AI service. Crop out names and private details. Extracted rows are suggestions, not official dates, and must be reviewed before saving.</p>
  <label className="sl-field"><span className="sl-label">Choose exam timetable photo</span><NativeInput type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled||busy||preparing} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void choose(file);}}/></label>
  {preparing&&<p role="status">Preparing photo locally…</p>}
  {photo&&<><img src={'data:image/jpeg;base64,'+photo.data} alt="Prepared exam timetable" style={{maxWidth:'100%',maxHeight:280,objectFit:'contain',alignSelf:'start'}}/><div className="sl-row"><Button disabled={disabled||busy||preparing} onClick={()=>void extract()}>Extract exam rows</Button><Button variant="outline" onClick={reset}>{busy?'Cancel extraction':'Remove photo'}</Button></div></>}
  {busy&&<p role="status">Extracting timetable rows…</p>}
  {message&&<p role="status">{message}</p>}
  {rows&&rows.length>0&&<div className="sl-card sl-stack"><h4>Extracted rows to review</h4>{rows.map((r,i)=><p key={i}>{r.subject} · {r.date||'Date required'} · {r.start||'Start required'}–{r.end||'End required'}</p>)}<Button disabled={disabled} onClick={()=>{onUse(rows);reset();}}>Review in exam setup</Button></div>}
 </section>;
}
