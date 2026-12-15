import {GoogleDriveFileButton} from '../account/GoogleDriveFileButton';
import {useEffect,useRef,useState} from 'react';
import {Button,TextInput} from '../../ui/controls';
import {NativeInput} from '../../ui/native-controls';
import {type createStudyAiJson,type StudyAiImage} from '../../data/study-ai-json';
import {compressMathsPhoto} from '../assistant/maths-photo';
import {extractMaterialQuestions,readMaterialPage,type ExtractedQuestion} from './material-extraction';
export function MaterialImport({kind,request,onUse}:{kind:string;request:ReturnType<typeof createStudyAiJson>;onUse:(row:ExtractedQuestion)=>void}){
 const [file,setFile]=useState<File|null>(null),[image,setImage]=useState<StudyAiImage|null>(null),[page,setPage]=useState('1'),[rows,setRows]=useState<ExtractedQuestion[]|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null),generation=useRef(0);
 useEffect(()=>()=>{pending.current?.abort();generation.current++;},[]);
 function reset(){pending.current?.abort();pending.current=null;generation.current++;setFile(null);setImage(null);setRows(null);setBusy(false);setMessage('');}
 async function choose(next:File){reset();const current=generation.current;if(next.type==='application/pdf'){setFile(next);return;}setBusy(true);try{const photo=await compressMathsPhoto(next);if(current===generation.current)setImage(photo);}catch(e){if(current===generation.current)setMessage(e instanceof Error?e.message:'Image unavailable.');}finally{if(current===generation.current)setBusy(false);}}
 async function extract(){
  if(pending.current||(!file&&!image))return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setRows(null);setMessage('');
  try{
   const input=file?{kind,page:await readMaterialPage(file,Number(page),controller.signal)}:image?{kind,image}:null;
   if(!input||controller.signal.aborted)return;
   const result=await extractMaterialQuestions(input,request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'){setRows(result.value);if(!result.value.length)setMessage('No readable questions found. Try a different page or crop.');}
   else setMessage(result.status==='rate-limited'?'AI service rate limited. Your existing questions are unchanged.':'Extraction unavailable or invalid. Review manually.');
  }catch(e){if(pending.current===controller&&!controller.signal.aborted)setMessage(e instanceof Error?e.message:'Extraction unavailable.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 return <div className="sl-card sl-stack" aria-label="Extract questions from private material">
  <h5>Import a PDF page or photograph</h5><p className="sl-help">Use material you are authorised to process. Crop names and personal information. The selected page text or compressed photograph is sent to the AI service only when you request extraction. The full file is not stored. Check missing diagrams, unclear handwriting and all marks before saving.</p>
  <label className="sl-field"><span className="sl-label">Choose source page</span><NativeInput type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const next=e.target.files?.[0];e.target.value='';if(next)void choose(next);}}/></label>
  <GoogleDriveFileButton disabled={busy} onFile={choose}/>
  {file&&<><p>{file.name} · processed locally</p><TextInput label="PDF page number (not printed page label)" type="number" min={1} max={1000} value={page} disabled={busy} onChange={e=>{setPage(e.target.value);setRows(null);}}/></>}
  {image&&<img src={'data:image/jpeg;base64,'+image.data} alt="Prepared source page" style={{maxWidth:'100%',maxHeight:280,objectFit:'contain'}}/>}
  {(file||image)&&<div className="sl-row"><Button disabled={busy||!!file&&(!Number.isInteger(Number(page))||Number(page)<1||Number(page)>1000)} onClick={()=>void extract()}>Extract selected page</Button><Button variant="outline" onClick={reset}>{busy?'Cancel extraction':'Remove source file'}</Button></div>}
  {message&&<p role="status">{message}</p>}
  {busy&&<p role="status">Processing selected page…</p>}
  {rows&&rows.map((row,i)=><div className="sl-card sl-stack" key={i}><strong>{row.reference||'Reference missing'}</strong><p style={{whiteSpace:'pre-wrap'}}>{row.prompt||'Original question wording missing — enter from the source.'}</p>{row.uncertain&&<p>Needs particular review: {row.notes||'Unclear or incomplete source'}</p>}{row.workings&&<details><summary>Extracted original workings</summary><p>{row.workings}</p></details>}<Button variant="outline" onClick={()=>onUse(row)}>Review this question in editor</Button></div>)}
 </div>;
}
