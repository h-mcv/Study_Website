import {useEffect,useMemo,useRef,useState} from 'react';
import {Button,Checkbox,SelectField,TextArea,TextInput} from '../../ui/controls';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {type PlannerData} from '../planner/planner-model';
import {type SavePlanner} from '../planner/PlannerWorkspace';
import {documentUrl,type PaperDocument,type ExamCycle} from '../papers/paper-catalogue';
import {loadMaterialArchive,readArchiveMaterialRange} from './archive-material';
import {archiveSubjectKeys} from './archive-subject-scope';
import {findIndexedQuestions,indexedPaperComponent} from './exam-question-index';
import {indexedSectionSuggestions,fullyCoveredIndexedSuggestion} from './indexed-section-suggestions';
import {scopeOptions} from './material-classification';
import {indexedAlreadySaved,prepareIndexedBatch,prepareCoveredIndexedBatch,reviewedIndexedBatch,MAX_INDEXED_BATCH,type IndexedBatchDraft} from './indexed-batch';
import {referenceOnlyPrompt,type Material} from './study-materials';
import {inspectIndexedDraft,writeIndexedDraft,restoreIndexedDraft,indexedDraftKey,type BatchDraftIdentity,type StoredIndexedBatch,type IndexedDraftRead} from './indexed-import-draft';
import {suggestIndexedExcerpt,type IndexedExcerpt} from './indexed-excerpt';

export function IndexedBatchImport({material,data,save,request,ownerKey}:{ownerKey?:string|undefined;material:Material;data:PlannerData;save:SavePlanner;request?:ReturnType<typeof createStudyAiJson>|undefined}){
 const owner=useMemo<BatchDraftIdentity|undefined>(()=>ownerKey?{ownerKey,materialId:material.id,subjectId:material.subjectId}:undefined,[ownerKey,material.id,material.subjectId]);
 const [initial]=useState<IndexedDraftRead>(()=>{try{return owner?inspectIndexedDraft(window.sessionStorage,owner):{status:'empty'};}catch{return {status:'unavailable'};}});
 const [recovery,setRecovery]=useState<StoredIndexedBatch|null>(initial.status==='ready'?initial.value:null),[storageFailed,setStorageFailed]=useState(initial.status==='unavailable'),[unreadable,setUnreadable]=useState(initial.status==='unreadable');
 const [cycle,setCycle]=useState<ExamCycle>(recovery?.cycle??'lc'),[docs,setDocs]=useState<PaperDocument[]>([]),[query,setQuery]=useState(''),[selected,setSelected]=useState<string[]>([]),[drafts,setDrafts]=useState<IndexedBatchDraft[]>([]),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
 const [pageText,setPageText]=useState<{id:string;paper:string;scheme:string}|null>(null);
 const [excerpt,setExcerpt]=useState<{id:string;value:IndexedExcerpt}|null>(null);
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 const locked=busy||saving||!!recovery||unreadable,existing=data.studyMaterials?.questions??[];
 const subjectKeys=archiveSubjectKeys(data.subjects.find(s=>s.id===material.subjectId)?.name??'',data.subjectProfiles?.find(s=>s.id===material.subjectId));
 const options=scopeOptions(data.learningCoverage,material.subjectId);
 const results=findIndexedQuestions(docs,'',query).filter(r=>!subjectKeys||subjectKeys.includes(r.paper.subjectId));
 const candidates=results.filter(r=>!indexedAlreadySaved(r.entry,existing)&&!drafts.some(d=>d.entry.id===r.entry.id));
 const [onlyCovered,setOnlyCovered]=useState(false);
 const coveredCandidates=candidates.filter(r=>subjectKeys?.length&&fullyCoveredIndexedSuggestion(r.entry,data.learningCoverage,material.subjectId));
 const visibleCandidates=onlyCovered?coveredCandidates:candidates;
 const reviewed=drafts.filter(d=>d.reviewed);
 const validBatch=reviewedIndexedBatch(drafts,material.id,options.map(o=>o.id),existing);
 useEffect(()=>{if(!owner||recovery||unreadable)return;try{setStorageFailed(!writeIndexedDraft(window.sessionStorage,owner,cycle,drafts));}catch{setStorageFailed(true);}},[owner,cycle,drafts,recovery,unreadable]);
 function patch(id:string,change:Partial<IndexedBatchDraft>){setDrafts(old=>old.map(d=>d.entry.id===id?{...d,...change}:d));}
 function edit(id:string,change:Partial<IndexedBatchDraft['source']['row']>){setDrafts(old=>old.map(d=>d.entry.id===id?{...d,source:{...d.source,row:{...d.source.row,...change}},reviewed:false}:d));}
 function cancel(){pending.current?.abort();pending.current=null;setBusy(false);setMessage('Cancelled. Existing drafts are retained.');}
 async function load(){
  if(busy||saving||pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{const rows=await loadMaterialArchive(cycle,controller.signal);if(pending.current===controller&&!controller.signal.aborted){setDocs(rows);setSelected([]);if(recovery){const restored=restoreIndexedDraft(recovery,rows,existing,subjectKeys,options.map(o=>o.id));if(restored.unavailable.length){setMessage('Some saved draft sources no longer match the catalogue. The saved batch is retained; discard it explicitly or retry.');return;}setDrafts(restored.drafts);setRecovery(null);setMessage('Recovered '+restored.drafts.length+' draft(s); '+restored.alreadySaved+' already saved. Review each again.');}}}
  catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('The archive catalogue is unavailable. Existing drafts are retained.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 function prepare(){
  if(locked||drafts.length+selected.length>MAX_INDEXED_BATCH)return;
  const additions=prepareIndexedBatch(selected,docs,existing,subjectKeys);
  if(!additions||additions.some(d=>drafts.some(old=>old.entry.id===d.entry.id))){setMessage('Selection changed or contains an existing question. Refresh the selection.');return;}
  setDrafts(old=>[...old,...additions]);setSelected([]);setMessage('Metadata drafts prepared. Check the original question and marking guidance before saving.');
 }
 function prepareCovered(){
  if(locked||drafts.length>=MAX_INDEXED_BATCH)return;
  const ids=coveredCandidates.slice(0,MAX_INDEXED_BATCH-drafts.length).map(r=>r.entry.id);
  const additions=prepareCoveredIndexedBatch(ids,docs,existing,subjectKeys,data.learningCoverage,material.subjectId);
  if(!additions?.length||additions.some(d=>drafts.some(old=>old.entry.id===d.entry.id))){setMessage('No fully matched covered questions available. Review your section labels or select other questions manually.');return;}
  setDrafts(old=>[...old,...additions]);setSelected([]);setMessage(additions.length+' original-paper drafts prepared with suggested section mappings. Verify each against both PDFs before saving.');
 }
 async function readPages(d:IndexedBatchDraft){
  const paper=docs.find(p=>p.id===d.entry.paperId),scheme=docs.find(p=>p.id===d.entry.schemeId);
  if(!paper||!scheme||locked||pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setPageText(null);setExcerpt(null);setMessage('');
  try{
   const question=await readArchiveMaterialRange(paper,d.entry.paperPage,d.entry.paperEndPage??d.entry.paperPage,controller.signal);
   const marking=await readArchiveMaterialRange(scheme,d.entry.schemePage,d.entry.schemeEndPage??d.entry.schemePage,controller.signal);
   if(pending.current===controller&&!controller.signal.aborted)setPageText({id:d.entry.id,paper:question.map(p=>p.text).join('\n\n'),scheme:marking.map(p=>p.text).join('\n\n')});
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Page text could not be read. Use the original PDF links instead.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 async function suggestExcerpt(d:IndexedBatchDraft){
  if(!request||locked||pending.current||pageText?.id!==d.entry.id)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setExcerpt(null);setMessage('');
  try{
   const result=await suggestIndexedExcerpt({reference:d.entry.reference,paper:pageText.paper,scheme:pageText.scheme},request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'){setExcerpt({id:d.entry.id,value:result.value});setMessage('Check the suggested excerpts against both original PDFs. Empty fields could not be located.');}
   else setMessage('No valid exact-source excerpts returned. Copy the relevant material manually.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Excerpt suggestion unavailable. Existing drafts are retained.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 async function commit(){
  if(locked||!validBatch)return;
  setSaving(true);setMessage('');
  try{if(await save({kind:'add-material-batch',questions:validBatch})){const ids=new Set(reviewed.map(d=>d.entry.id));setDrafts(old=>old.filter(d=>!ids.has(d.entry.id)));setPageText(null);setExcerpt(null);setMessage('Reviewed questions saved. Unreviewed drafts remain.');}else setMessage('Batch save was not confirmed. All drafts are retained.');}
  catch{setMessage('Batch save was not confirmed. All drafts are retained.');}
  finally{setSaving(false);}
 }
 return <section className="sl-card sl-stack" aria-label="Indexed exam question batch">
 <h5>Prepare indexed exam questions together</h5><p>Choose up to {MAX_INDEXED_BATCH} questions, then review each one against the original paper and scheme. No question is saved automatically. Source text stays in this browser until you explicitly save reviewed questions. Drafts stay in this browser tab when recovery storage is available; review confirmations and raw PDF page text are not retained.</p>
 {owner&&<p className="sl-help">{storageFailed?'Draft recovery storage unavailable. Keep a copy of your work before leaving.':'Unfinished drafts are stored locally for this account, site and material source; not synchronised to other devices.'}</p>}
 {unreadable&&<div className="sl-card sl-stack"><p role="status">A previous import draft could not be decoded or its source index changed. It has not been overwritten. To start a new import, explicitly discard the unavailable draft.</p><Button variant="outline" disabled={busy||saving} onClick={()=>{if(!window.confirm('Discard the unreadable local import draft?'))return;try{if(owner)window.sessionStorage.removeItem(indexedDraftKey(owner.ownerKey,owner.materialId));setUnreadable(false);}catch{setStorageFailed(true);}}}>Discard unavailable import draft</Button></div>}
 {recovery&&<div className="sl-card sl-stack"><p role="status">{recovery.rows.length} unfinished draft(s) found. Reload the catalogue to recover their current source references. Review is required again.</p><Button variant="outline" disabled={busy||saving} onClick={()=>void load()}>Recover saved import drafts</Button><Button variant="outline" disabled={busy||saving} onClick={()=>{if(window.confirm('Discard this saved import batch?')){try{if(owner)window.sessionStorage.removeItem(indexedDraftKey(owner.ownerKey,owner.materialId));}catch{setStorageFailed(true);}setRecovery(null);}}}>Discard saved import drafts</Button></div>}
 <SelectField label="Indexed exam cycle" value={cycle} disabled={locked||drafts.length>0} options={[{id:'lc',label:'Leaving Certificate'},{id:'jc',label:'Junior Cycle'}]} onChange={v=>{if(v==='lc'||v==='jc'){setCycle(v);setDocs([]);setSelected([]);}}}/>
 <Button variant="outline" disabled={locked} onClick={()=>void load()}>Load indexed exam catalogue</Button>
 {!recovery&&docs.length>0&&<><TextInput label="Search indexed questions" value={query} disabled={locked} onChange={e=>setQuery(e.target.value)}/>
 <p>{candidates.length} available matches · {results.length-candidates.length} already imported or drafted · {selected.length} selected</p>
 <Checkbox label="Show only questions with every indexed topic matched to covered sections" checked={onlyCovered} disabled={locked} onChange={checked=>{setOnlyCovered(checked);setSelected([]);}}/>
 <p className="sl-help">{coveredCandidates.length} fully matched covered-scope suggestions. These are discovery matches, not reviewed question mappings. Missing or ambiguous topics remain available for manual review.</p>
 <Button variant="outline" disabled={locked||!coveredCandidates.length||drafts.length>=MAX_INDEXED_BATCH} onClick={prepareCovered}>Prepare covered original-paper questions for review</Button>
 <Button variant="outline" disabled={locked||!visibleCandidates.length||drafts.length>=MAX_INDEXED_BATCH} onClick={()=>setSelected(old=>[...new Set([...old,...visibleCandidates.map(r=>r.entry.id)])].slice(0,MAX_INDEXED_BATCH-drafts.length))}>Select matching questions up to limit</Button>
 <Button variant="outline" disabled={locked||!selected.length} onClick={()=>setSelected([])}>Clear selection</Button>
 {visibleCandidates.map(({entry,paper})=><Checkbox key={entry.id} label={paper.year+' · '+(indexedPaperComponent(entry.paperId)?indexedPaperComponent(entry.paperId)+' · ':'')+entry.reference+' · '+entry.topics[0]+' · '+entry.marks+' marks'} checked={selected.includes(entry.id)} disabled={locked||!selected.includes(entry.id)&&selected.length+drafts.length>=MAX_INDEXED_BATCH} onChange={checked=>setSelected(old=>checked?[...new Set([...old,entry.id])]:old.filter(id=>id!==entry.id))}/>)}
 <Button disabled={locked||!selected.length||selected.length+drafts.length>MAX_INDEXED_BATCH} onClick={prepare}>Prepare {selected.length} question drafts</Button></>}
 {busy&&<Button variant="outline" onClick={cancel}>Cancel</Button>}
 {message&&<p role="status">{message}</p>}
 {drafts.length>0&&<><p>{drafts.length} drafts · {reviewed.length} individually reviewed</p>
 <Button variant="outline" disabled={locked||!drafts.some(d=>!d.reviewed&&!d.referenceOnly&&!d.source.row.prompt.trim()&&!d.source.row.solution.trim())} onClick={()=>setDrafts(old=>old.map(d=>!d.reviewed&&!d.referenceOnly&&!d.source.row.prompt.trim()&&!d.source.row.solution.trim()?{...d,referenceOnly:true as const,source:{...d.source,row:{...d.source.row,prompt:referenceOnlyPrompt(d.entry.reference),solution:''}}}:d))}>Prepare blank drafts for original-PDF self-check</Button>
 <Button variant="outline" disabled={locked||!drafts.some(d=>!d.reviewed&&indexedSectionSuggestions(d.entry,data.learningCoverage,material.subjectId).uniqueSectionIds.some(id=>!d.sectionIds.includes(id)))} onClick={()=>setDrafts(old=>old.map(d=>{if(d.reviewed)return d;const ids=[...new Set([...d.sectionIds,...indexedSectionSuggestions(d.entry,data.learningCoverage,material.subjectId).uniqueSectionIds])];return ids.length<=20?{...d,sectionIds:ids}:d;}))}>Add exact section and topic-label matches across unreviewed drafts</Button>
 <p className="sl-help">Review every draft individually, including all prerequisites and both original PDF ranges. Neither shortcut confirms coverage or approves a question.</p>
 {drafts.map(d=>{
 const paper=docs.find(p=>p.id===d.entry.paperId),scheme=docs.find(p=>p.id===d.entry.schemeId),row=d.source.row;
 const suggestions=indexedSectionSuggestions(d.entry,data.learningCoverage,material.subjectId);
 return <details key={d.entry.id} className="sl-disclosure"><summary>{d.reviewed?'Reviewed':'Needs review'} · {d.source.archive.paperYear} · {indexedPaperComponent(d.entry.paperId)?indexedPaperComponent(d.entry.paperId)+' · ':''}{d.entry.reference}</summary><div className="sl-stack">
 <p>{d.entry.topics.join(' · ')} · {d.entry.marks} indexed marks</p>
 {paper&&<a href={documentUrl(paper)+'#page='+d.entry.paperPage} target="_blank" rel="noreferrer">Open original question PDF page{d.entry.paperEndPage?'s':''} {d.entry.paperPage}{d.entry.paperEndPage?'–'+d.entry.paperEndPage:''}</a>}
 {scheme&&<a href={documentUrl(scheme)+'#page='+d.entry.schemePage} target="_blank" rel="noreferrer">Open marking scheme PDF page{d.entry.schemeEndPage?'s':''} {d.entry.schemePage}{d.entry.schemeEndPage?'–'+d.entry.schemeEndPage:''}</a>}
 <p className="sl-help">Use only {d.entry.reference}. Check all diagrams, equations and neighbouring parts in the original PDFs.</p>
 <Button variant="outline" disabled={locked||!paper||!scheme} onClick={()=>void readPages(d)}>Read selected pages locally</Button>
 {pageText?.id===d.entry.id&&<><details><summary>Question page text (may include other questions)</summary><p style={{whiteSpace:'pre-wrap'}}>{pageText.paper}</p></details><details><summary>Scheme page text (select relevant marking guidance only)</summary><p style={{whiteSpace:'pre-wrap'}}>{pageText.scheme}</p></details></>}
 {!d.referenceOnly&&request&&pageText?.id===d.entry.id&&<><p className="sl-help">Optional AI sends the selected public exam page text to the existing AI service to locate exact excerpts. It does not generate a solution.</p><Button variant="outline" disabled={locked} onClick={()=>void suggestExcerpt(d)}>Suggest exact question and scheme excerpts</Button></>}
 {!d.referenceOnly&&excerpt?.id===d.entry.id&&<div className="sl-card sl-stack"><p>Check both suggested excerpts against the original. Matching text alone does not prove correct boundaries or completeness.</p><p style={{whiteSpace:'pre-wrap'}}>{excerpt.value.question||'Question excerpt not located'}</p><p style={{whiteSpace:'pre-wrap'}}>{excerpt.value.scheme||'Scheme excerpt not located'}</p><Button variant="outline" disabled={locked||!excerpt.value.question&&!excerpt.value.scheme} onClick={()=>{if((row.prompt||row.solution)&&!window.confirm('Replace existing fields with nonempty suggested excerpts?'))return;edit(d.entry.id,{...(excerpt.value.question?{prompt:excerpt.value.question}:{}),...(excerpt.value.scheme?{solution:excerpt.value.scheme}:{})});setExcerpt(null);}}>Copy suggested excerpts for review</Button></div>}
 <Checkbox label="Use original PDF only (self-check, no AI marking)" checked={!!d.referenceOnly} disabled={locked} onChange={checked=>{if(checked&&(row.prompt||row.solution)&&!window.confirm('Replace the current transcription with the original PDF reference?'))return;setDrafts(old=>old.map(x=>x.entry.id!==d.entry.id?x:{...x,referenceOnly:checked?true:undefined,source:{...x.source,row:{...x.source.row,prompt:checked?referenceOnlyPrompt(x.entry.reference):'',solution:''}},reviewed:false}));setExcerpt(null);}}/>
 {d.referenceOnly?<p className="sl-help">No question transcription is needed. The student opens the original paper for the attempt, then sees the marking scheme link after submitting. This is self-check only and never produces an estimated mark.</p>:<>
 <TextArea label="Original question" value={row.prompt} rows={4} maxLength={6000} disabled={locked} onChange={e=>edit(d.entry.id,{prompt:e.target.value})}/>
 <TextArea label="Reviewed marking guidance or solution" value={row.solution} rows={3} maxLength={6000} disabled={locked} onChange={e=>edit(d.entry.id,{solution:e.target.value})}/>
 </>}
 <TextInput label="Maximum marks" type="number" min={1} max={1000} value={row.maxMarks===null?'':String(row.maxMarks)} disabled={locked} onChange={e=>edit(d.entry.id,{maxMarks:e.target.value===''?null:Number(e.target.value)})}/>
 <TextInput label="Estimated completion minutes" type="number" min={5} max={120} value={String(d.source.minutes??15)} disabled={locked} onChange={e=>patch(d.entry.id,{source:{...d.source,minutes:Number(e.target.value)},reviewed:false})}/>
 {suggestions.uniqueSectionIds.length>0&&<Button variant="outline" disabled={locked||new Set([...d.sectionIds,...suggestions.uniqueSectionIds]).size>20} onClick={()=>patch(d.entry.id,{sectionIds:[...new Set([...d.sectionIds,...suggestions.uniqueSectionIds])],reviewed:false})}>Add exact section and topic-label matches for review</Button>}
 {suggestions.unmatched.length>0&&<p className="sl-help">Unmatched topics: {suggestions.unmatched.join(', ')}</p>}
 {suggestions.ambiguous.length>0&&<p className="sl-help">Ambiguous topics: {suggestions.ambiguous.join(', ')}</p>}
 <SelectField label="Add required section" value="" options={[{id:'',label:'Choose section'},...options.filter(o=>!d.sectionIds.includes(o.id)).map(o=>({id:o.id,label:o.title}))]} disabled={locked||d.sectionIds.length>=20} onChange={v=>{if(options.some(o=>o.id===v))patch(d.entry.id,{sectionIds:[...new Set([...d.sectionIds,v])],reviewed:false});}}/>
 {d.sectionIds.map(id=><div className="sl-row" key={id}><span>{options.find(o=>o.id===id)?.title??'Unavailable section'}</span><Button variant="outline" disabled={locked} onClick={()=>patch(d.entry.id,{sectionIds:d.sectionIds.filter(s=>s!==id),reviewed:false})}>Remove</Button></div>)}
 {!d.sectionIds.length&&<p className="sl-help">No mapped sections: not eligible for automatic practice.</p>}
 <Checkbox label="I verified the question, source, marks and complete required scope against the original" checked={d.reviewed} disabled={locked||!reviewedIndexedBatch([{...d,reviewed:true}],material.id,options.map(o=>o.id),existing)} onChange={checked=>patch(d.entry.id,{reviewed:checked})}/>
 <Button variant="outline" disabled={locked} onClick={()=>{setDrafts(old=>old.filter(x=>x.entry.id!==d.entry.id));if(pageText?.id===d.entry.id)setPageText(null);if(excerpt?.id===d.entry.id)setExcerpt(null);}}>Discard draft</Button>
 </div></details>;
 })}
 <Button disabled={locked||!validBatch} onClick={()=>void commit()}>Save {reviewed.length} reviewed question{reviewed.length===1?'':'s'} together</Button>
 </>}
 </section>;
}
