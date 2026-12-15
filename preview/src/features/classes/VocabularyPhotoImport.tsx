import { useEffect,useRef,useState } from 'react';
import { Button,Checkbox,TextInput } from '../../ui/controls';
import { NativeInput } from '../../ui/native-controls';
import { type createStudyAiJson,type StudyAiImage } from '../../data/study-ai-json';
import { compressMathsPhoto } from '../assistant/maths-photo';
import { decodeVocabularyPhoto,vocabularyPhotoPrompt,type VocabularyPair } from './vocabulary-photo';
import { type WordbankCommand } from './wordbank-commands';
import {LanguageButton,LanguageDialog} from './LanguageControls';

export function VocabularyPhotoImport({subjectId,language,request,save,legacy=false,onClose}:{legacy?:boolean;onClose?:()=>void;subjectId:string;language:string;request:ReturnType<typeof createStudyAiJson>;save:(command:WordbankCommand)=>Promise<boolean>}){
 const [photo,setPhoto]=useState<StudyAiImage|null>(null),[rows,setRows]=useState<(VocabularyPair&{include:boolean})[]|null>(null),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null),generation=useRef(0);
 useEffect(()=>()=>{pending.current?.abort();generation.current++;},[]);
 function reset(){pending.current?.abort();pending.current=null;generation.current++;setPhoto(null);setRows(null);setBusy(false);setPreparing(false);setMessage('');}
 async function choose(file:File){reset();const current=generation.current;setPreparing(true);try{const result=await compressMathsPhoto(file);if(current===generation.current)setPhoto(result);}catch(error){if(current===generation.current)setMessage(error instanceof Error?error.message:'Could not prepare this image.');}finally{if(current===generation.current)setPreparing(false);}}
 async function extract(){
  if(!photo||pending.current||preparing||saving)return;
  const control=new AbortController();pending.current=control;setBusy(true);setRows(null);setMessage('');
  try{
   const result=await request({...vocabularyPhotoPrompt(language),image:photo},decodeVocabularyPhoto,control.signal);
   if(control.signal.aborted)return;
   if(result.status==='ready'){setRows(result.value.map(item=>({...item,include:true})));if(!result.value.length)setMessage('No readable pairs found. Try a clearer photo.');}
   else setMessage('No valid vocabulary pairs were returned. No entries were saved.');
  }catch{if(!control.signal.aborted)setMessage('Photo extraction failed.');}
  finally{if(pending.current===control){pending.current=null;setBusy(false);}}
 }
 const selected=rows?.filter(row=>row.include)??[];
 async function confirm(){
  if(saving||busy||!selected.length||selected.some(row=>!row.phrase.trim()||!row.english.trim()))return;
  setSaving(true);setMessage('');
  try{if(await save({kind:'photo-vocab',subjectId,items:selected.map(({phrase,english})=>({phrase,english}))})){reset();setMessage('Reviewed vocabulary saved; existing duplicate pairs were skipped.');}else setMessage('Import was not confirmed. Review the account status before retrying.');}
  catch{setMessage('Vocabulary import could not be saved.');}
  finally{setSaving(false);}
 }
 const content=<section className="sl-stack" aria-label="Vocabulary photo import">
  <p className="sl-help">The photo is compressed locally. Only Extract sends it to the verified AI service. Crop out names and private details. Review every pair before saving.</p>
  <label className="sl-field"><span className="sl-label">Choose vocabulary photo</span><NativeInput type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||preparing||saving} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void choose(file);}}/></label>
  {preparing&&<p role="status">Preparing photo locally…</p>}
  {photo&&<><img src={'data:image/jpeg;base64,'+photo.data} alt="Prepared vocabulary photo" style={{maxWidth:'100%',maxHeight:280,objectFit:'contain',alignSelf:'start'}}/><div className="sl-row"><Button disabled={busy||preparing||saving} onClick={()=>void extract()}>Extract vocabulary pairs</Button><Button variant="outline" disabled={saving} onClick={reset}>{busy?'Cancel extraction':'Remove photo'}</Button></div></>}
  {busy&&<p role="status">Extracting vocabulary…</p>}{message&&<p role="status">{message}</p>}
  {!!rows?.length&&<div className="sl-stack"><h4>Review extracted vocabulary</h4>{rows.map((row,i)=><div className="sl-card sl-stack" key={i}><Checkbox label={'Include pair '+(i+1)} checked={row.include} disabled={saving} onChange={include=>setRows(previous=>previous?.map((item,j)=>j===i?{...item,include}:item)??null)}/><TextInput label={'Phrase '+(i+1)} value={row.phrase} maxLength={500} disabled={saving||!row.include} onChange={event=>{const phrase=event.currentTarget.value;setRows(previous=>previous?.map((item,j)=>j===i?{...item,phrase}:item)??null);}}/><TextInput label={'English meaning '+(i+1)} value={row.english} maxLength={500} disabled={saving||!row.include} onChange={event=>{const english=event.currentTarget.value;setRows(previous=>previous?.map((item,j)=>j===i?{...item,english}:item)??null);}}/></div>)}<Button disabled={saving||!selected.length||selected.some(row=>!row.phrase.trim()||!row.english.trim())} onClick={()=>void confirm()}>Save selected vocabulary ({selected.length})</Button></div>}
 </section>;
 if(legacy&&onClose)return <LanguageDialog title="Import from a photo" close={onClose} locked={saving} footer={<LanguageButton tone="ghost" disabled={saving} onClick={onClose}>Close</LanguageButton>}>{content}</LanguageDialog>;
 return <details className="sl-card sl-disclosure"><summary>Import vocabulary from a photo</summary>{content}</details>;
}
