import {useEffect,useMemo,useRef,useState} from 'react';
import {Button,Checkbox,SelectField,TextInput,TextArea} from '../../ui/controls';
import {NativeInput} from '../../ui/native-controls';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {type PlannerData} from '../planner/planner-model';
import {type SavePlanner} from '../planner/PlannerWorkspace';
import {extractMaterialPageBatch,materialPageRange,type ExtractedQuestion} from './material-extraction';
import {scopeOptions,suggestMaterialScope,type MappingSuggestion} from './material-classification';
import type {Material,ReviewedQuestionInput} from './study-materials';
import {privateImportIdentity,inspectPrivateImport,writePrivateImport,clearPrivateImport,restorePrivateImport,type PrivateImportRead} from './private-import-draft';

type Draft={id:string;page:number;row:ExtractedQuestion;sectionIds:string[];minutes:number;reviewed:boolean;suggestion?:MappingSuggestion|undefined};
export function MaterialBatchImport({material,data,request,save,ownerKey}:{ownerKey?:string|undefined;material:Material;data:PlannerData;request:ReturnType<typeof createStudyAiJson>;save:SavePlanner}){
 const owner=useMemo(()=>ownerKey?privateImportIdentity(ownerKey,material):undefined,[ownerKey,material.id,material.subjectId,material.kind,material.createdAt]);
 const [initial]=useState<PrivateImportRead>(()=>{try{return owner?inspectPrivateImport(window.sessionStorage,owner):{status:'empty'};}catch{return {status:'unavailable'};}});
 const [recovery,setRecovery]=useState(initial.status==='ready'?initial.value:null),[unreadable,setUnreadable]=useState(initial.status==='unreadable'),[remember,setRemember]=useState(false),[storageFailed,setStorageFailed]=useState(initial.status==='unavailable');
 const [file,setFile]=useState<File|null>(null),[first,setFirst]=useState('1'),[last,setLast]=useState('1'),[drafts,setDrafts]=useState<Draft[]>([]),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 useEffect(()=>{if(!owner||!remember||recovery||unreadable)return;try{setStorageFailed(!writePrivateImport(window.sessionStorage,owner,drafts));}catch{setStorageFailed(true);}},[owner,remember,recovery,unreadable,drafts]);
 const options=scopeOptions(data.learningCoverage,material.subjectId),reviewed=drafts.filter(d=>d.reviewed);
 function patch(id:string,change:Partial<Draft>){setDrafts(old=>old.map(d=>d.id===id?{...d,...change}:d));}
 function edit(id:string,row:ExtractedQuestion){patch(id,{row,reviewed:false,suggestion:undefined});}
 function cancel(){pending.current?.abort();pending.current=null;setBusy(false);setMessage('Cancelled. Completed page drafts remain available.');}
 async function extract(){
  if(!file||pending.current||saving||recovery||unreadable||!materialPageRange(Number(first),Number(last)))return;
  if(drafts.length&&!window.confirm('Append extracted drafts to the current review list?'))return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{
   const result=await extractMaterialPageBatch({file,kind:material.kind,first:Number(first),last:Number(last)},request,controller.signal,(page,rows)=>{
    if(pending.current!==controller||controller.signal.aborted)return;
    const additions=rows.map(({row})=>({id:crypto.randomUUID(),page,row:{...row,reference:('PDF page '+page+' · '+row.reference).slice(0,200),...(material.kind==='school-exam'?{}:{workings:'',teacherMarks:null})},sectionIds:[],minutes:15,reviewed:false}));
    setDrafts(old=>[...old,...additions].slice(0,144));setMessage('Extracted PDF page '+page+'. Review its questions before saving.');
   });
   if(pending.current===controller&&!controller.signal.aborted)setMessage(result.status==='ready'?'Extraction completed. Review the drafts below.':'Extraction stopped after '+result.completed+' completed page(s). Existing drafts are retained.');
  }catch(e){if(pending.current===controller&&!controller.signal.aborted)setMessage(e instanceof Error?e.message:'Extraction stopped. Completed drafts remain.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 async function suggestGroup(){
  if(!options.length||pending.current||saving)return;
  // Bound both the number of questions and total request size. Do not send
  // answers, teacher corrections, or student workings to the scope classifier.
  const group:Draft[]=[];
  for(const d of drafts){
   if(d.reviewed||d.suggestion||!d.row.prompt.trim())continue;
   if(group.length>=12)break;
   const candidate=[...group,d];
   const payload=JSON.stringify({questions:candidate.map((q,index)=>({index,prompt:q.row.prompt,reference:q.row.reference,maxMarks:q.row.maxMarks,uncertain:q.row.uncertain})),sections:options});
   if(payload.length>24000)continue;
   group.push(d);
  }
  if(!group.length){setMessage('No unsuggested questions fit this request. Review remaining questions individually.');return;}
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{
   const result=await suggestMaterialScope(group.map(d=>d.row),options,request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'){
    const suggestions=new Map(group.map((d,i)=>[d.id,result.value[i]!]));
    setDrafts(old=>old.map(d=>suggestions.has(d.id)?{...d,suggestion:suggestions.get(d.id)}:d));
    setMessage('Suggested sections for '+group.length+' questions. Check each suggestion before saving.');
   }else setMessage('No valid group suggestions. Review scope manually or try individual questions.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Group scope suggestion unavailable.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 async function suggest(id:string){
  const draft=drafts.find(d=>d.id===id);
  if(!draft||!options.length||pending.current||saving)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{const result=await suggestMaterialScope([draft.row],options,request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'&&result.value[0])patch(id,{suggestion:result.value[0]});
   else setMessage('No valid scope suggestion. Choose required sections manually.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Scope suggestion unavailable.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 async function commit(){
  if(busy||saving||!reviewed.length||reviewed.length>24)return;
  const questions:ReviewedQuestionInput[]=reviewed.map(d=>({materialId:material.id,reference:d.row.reference,prompt:d.row.prompt,solution:d.row.solution,...(material.kind==='school-exam'&&d.row.workings.trim()?{originalWorkings:d.row.workings}:{}),sectionIds:d.sectionIds,minutes:d.minutes,maxMarks:d.row.maxMarks,teacherMarks:material.kind==='school-exam'?d.row.teacherMarks:null,losses:[],reviewed:true}));
  setSaving(true);setMessage('');
  try{if(await save({kind:'add-material-batch',questions})){const ids=new Set(reviewed.map(d=>d.id));setDrafts(old=>old.filter(d=>!ids.has(d.id)));setMessage('Reviewed questions saved. Unreviewed drafts remain.');}else setMessage('Batch was not confirmed saved. Check duplicates, marks, scope and account status. No drafts removed.');}
  catch{setMessage('Batch save not confirmed. Drafts retained.');}finally{setSaving(false);}
 }
 const locked=busy||saving||!!recovery||unreadable;
 return <details className="sl-disclosure"><summary>Import several PDF pages · {drafts.length} drafts</summary><div className="sl-stack">
  <p>Extract up to six pages per request. Review each question against the original, including diagrams and missing cross-page content. Original PDF files and AI scope suggestions are not retained. If you choose local draft recovery, edited question text and, for school examinations, teacher marks and student workings will be stored unencrypted in this browser tab. Do not enable it on a shared device.</p>
  {owner&&!recovery&&!unreadable&&<Checkbox label="Keep unfinished private imports in this browser tab" checked={remember} disabled={busy||saving} onChange={checked=>{if(checked){setRemember(true);return;}try{if(!clearPrivateImport(window.sessionStorage,owner)){setStorageFailed(true);return;}setRemember(false);setStorageFailed(false);}catch{setStorageFailed(true);}}}/>}
  {storageFailed&&<p role="status">Local draft storage is unavailable or the last edit exceeded its limits. Keep a separate copy of your work before leaving.</p>}
  {recovery&&<div className="sl-card sl-stack"><p role="status">{recovery.rows.length} unfinished private import draft(s) found. Restore them only if this is your material. Every question needs a fresh review.</p><Button variant="outline" disabled={busy||saving} onClick={()=>{const restored=restorePrivateImport(recovery,data.studyMaterials?.questions??[]);setDrafts(restored.drafts);setRemember(true);setRecovery(null);setMessage('Recovered '+restored.drafts.length+' draft(s); '+restored.alreadySaved+' already saved. Review against your original PDF.');}}>Recover private import drafts</Button><Button variant="outline" onClick={()=>{if(!owner||!window.confirm('Discard the saved private import drafts?'))return;try{if(!clearPrivateImport(window.sessionStorage,owner)){setStorageFailed(true);return;}setRecovery(null);setStorageFailed(false);}catch{setStorageFailed(true);}}}>Discard saved private drafts</Button></div>}
  {unreadable&&<div className="sl-card sl-stack"><p role="status">Previous draft storage could not be decoded. It has not been overwritten.</p><Button variant="outline" onClick={()=>{if(!owner||!window.confirm('Discard the unreadable local private drafts?'))return;try{if(!clearPrivateImport(window.sessionStorage,owner)){setStorageFailed(true);return;}setUnreadable(false);setStorageFailed(false);}catch{setStorageFailed(true);}}}>Discard unavailable private drafts</Button></div>}
  <label className="sl-field"><span className="sl-label">Choose permitted PDF</span><NativeInput type="file" accept="application/pdf" disabled={locked} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)setFile(f);}}/></label>
  {file&&<p>{file.name}</p>}
  <TextInput label="First PDF page" type="number" min={1} max={1000} value={first} disabled={locked} onChange={e=>setFirst(e.target.value)}/>
  <TextInput label="Last PDF page" type="number" min={1} max={1000} value={last} disabled={locked} onChange={e=>setLast(e.target.value)}/>
  <div className="sl-row"><Button disabled={locked||!file||drafts.length>72||!materialPageRange(Number(first),Number(last))} onClick={()=>void extract()}>Extract page range</Button>{busy&&<Button variant="outline" onClick={cancel}>Cancel</Button>}</div>
  {message&&<p role="status">{message}</p>}
  {drafts.length>0&&<div className="sl-row"><Button variant="outline" disabled={locked||!options.length||!drafts.some(d=>!d.reviewed&&!d.suggestion&&d.row.prompt.trim())} onClick={()=>void suggestGroup()}>Suggest scope for next group</Button><Button variant="outline" disabled={locked||!drafts.some(d=>!d.reviewed&&d.suggestion?.complete&&d.suggestion.sectionIds.every(id=>options.some(o=>o.id===id)))} onClick={()=>{if(window.confirm('Copy complete proposals into the drafts? Each question still needs individual review.'))setDrafts(old=>old.map(d=>!d.reviewed&&d.suggestion?.complete&&d.suggestion.sectionIds.every(id=>options.some(o=>o.id===id))?{...d,sectionIds:[...d.suggestion.sectionIds],minutes:d.suggestion.minutes,reviewed:false}:d));}}>Apply complete suggestions for review</Button></div>}
  {drafts.map(d=><details key={d.id} className="sl-disclosure"><summary>{d.reviewed?'Reviewed':'Needs review'} · {d.row.reference}</summary><div className="sl-stack">
   {d.row.uncertain&&<p>Check extraction carefully: {d.row.notes||'Source may be incomplete.'}</p>}
   <TextInput label="Question reference" value={d.row.reference} maxLength={200} disabled={locked} onChange={e=>edit(d.id,{...d.row,reference:e.target.value})}/>
   <TextArea label="Original question" value={d.row.prompt} rows={4} maxLength={6000} disabled={locked} onChange={e=>edit(d.id,{...d.row,prompt:e.target.value})}/>
   <TextArea label="Reviewed marking guidance or solution" value={d.row.solution} rows={3} maxLength={6000} disabled={locked} onChange={e=>edit(d.id,{...d.row,solution:e.target.value})}/>
   <TextInput label="Maximum marks (optional)" type="number" min={1} max={1000} value={d.row.maxMarks===null?'':String(d.row.maxMarks)} disabled={locked} onChange={e=>edit(d.id,{...d.row,maxMarks:e.target.value===''?null:Number(e.target.value)})}/>
   {material.kind==='school-exam'&&<><TextArea label="Original student workings" rows={3} maxLength={6000} value={d.row.workings} disabled={locked} onChange={e=>edit(d.id,{...d.row,workings:e.target.value})}/><TextInput label="Teacher-awarded marks (optional)" type="number" min={0} max={1000} value={d.row.teacherMarks===null?'':String(d.row.teacherMarks)} disabled={locked} onChange={e=>edit(d.id,{...d.row,teacherMarks:e.target.value===''?null:Number(e.target.value)})}/></>}
   <Button variant="outline" disabled={locked||!options.length||!d.row.prompt.trim()} onClick={()=>void suggest(d.id)}>Suggest required sections</Button>
   {d.suggestion&&<div className="sl-card sl-stack"><p>{d.suggestion.complete?'Proposed scope':'Incomplete proposed scope — verify missing concepts'}</p><p>{d.suggestion.reason}</p><p>{d.suggestion.sectionIds.map(id=>options.find(o=>o.id===id)?.title??'Unavailable section').join('; ')}</p><Button variant="outline" disabled={locked} onClick={()=>patch(d.id,{sectionIds:d.suggestion!.sectionIds.filter(id=>options.some(o=>o.id===id)),minutes:d.suggestion!.minutes,reviewed:false})}>Use suggestion for review</Button></div>}
   <SelectField label="Add required section" value="" options={[{id:'',label:'Choose section'},...options.filter(o=>!d.sectionIds.includes(o.id)).map(o=>({id:o.id,label:o.title}))]} disabled={locked||d.sectionIds.length>=20} onChange={v=>{if(options.some(o=>o.id===v))patch(d.id,{sectionIds:[...d.sectionIds,v],reviewed:false});}}/>
   {d.sectionIds.map(id=><div className="sl-row" key={id}><span>{options.find(o=>o.id===id)?.title??'Unavailable section'}</span><Button variant="outline" disabled={locked} onClick={()=>patch(d.id,{sectionIds:d.sectionIds.filter(s=>s!==id),reviewed:false})}>Remove</Button></div>)}
   {!d.sectionIds.length&&<p className="sl-help">No mapped sections: saved for later review, not eligible for automatic testing.</p>}
   <TextInput label="Estimated minutes" type="number" min={5} max={120} value={String(d.minutes)} disabled={locked} onChange={e=>patch(d.id,{minutes:Number(e.target.value),reviewed:false})}/>
   <Checkbox label="I checked the complete question, source, marks and required scope against the original" checked={d.reviewed} disabled={locked||!d.row.prompt.trim()||!d.row.reference.trim()||d.sectionIds.some(id=>!options.some(o=>o.id===id))} onChange={checked=>patch(d.id,{reviewed:checked})}/>
   <Button variant="outline" disabled={locked} onClick={()=>setDrafts(old=>old.filter(row=>row.id!==d.id))}>Discard draft</Button>
  </div></details>)}
  <Button disabled={locked||!reviewed.length||reviewed.length>24} onClick={()=>void commit()}>Save {reviewed.length} reviewed question{reviewed.length===1?'':'s'} (max 24)</Button>
 </div></details>;
}
