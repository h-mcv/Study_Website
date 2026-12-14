import {MATERIAL_ATTEMPT_LIMIT} from './study-materials';
import {rubricLabel} from './reviewed-rubric';
import {useEffect,useMemo,useState,type FormEvent} from 'react';
import type {createStudyAiJson} from '../../data/study-ai-json';
import {ArchiveMaterialImport} from './ArchiveMaterialImport';
import type {ArchiveSelection} from './exam-evidence';
import {MaterialBatchImport} from './MaterialBatchImport';
import {IndexedBatchImport} from './IndexedBatchImport';
import {QuestionScopeAssistant} from './QuestionScopeAssistant';
import {scopeOptions} from './material-classification';
import {EXAM_QUESTION_INDEX} from './exam-question-index';
import {archiveSubjectKeys} from './archive-subject-scope';
import {indexedSectionSuggestions} from './indexed-section-suggestions';
import {MarkLossAssistant} from './MarkLossAssistant';
import {MaterialImport} from './MaterialImport';
import {Button,Checkbox,SelectField,TextInput,TextArea} from '../../ui/controls';
import {type PlannerData} from '../planner/planner-model';
import {type SavePlanner} from '../planner/PlannerWorkspace';
import {materialAttemptMatchesScope,type MaterialCommand,type MaterialKind,type MarkLoss,materialQuestionEligible,referenceOnlyPrompt} from './study-materials';
import {type MistakeCategory} from './saved-practice';
import {clearImportDrafts} from './import-draft-cleanup';
import {questionDraftIdentity,inspectQuestionDraft,writeQuestionDraft,clearQuestionDraft,checkQuestionDraft,type QuestionDraft,type QuestionDraftRead} from './question-import-draft';
const kinds=[{id:'textbook',label:'Textbook'},{id:'solutions',label:'Worked solutions'},{id:'worksheet',label:'Worksheet'},{id:'school-exam',label:'Previous school examination'},{id:'notes',label:'Class notes'},{id:'licensed',label:'Other permitted source'},{id:'sec-paper',label:'SEC past examination paper'}];
const categories=[{id:'not-attempted',label:'Not attempted'},{id:'incorrect',label:'Incorrect knowledge / method'},{id:'forgotten',label:'Forgotten requirement'},{id:'slip',label:'Execution slip'},{id:'unknown',label:'Unknown'}];
export function StudyMaterialsEditor({data,save,request,ownerKey}:{ownerKey?:string|undefined;data:PlannerData;save:SavePlanner|undefined;request?:ReturnType<typeof createStudyAiJson>|undefined}){
 const library=data.studyMaterials;
 const [subject,setSubject]=useState(''),[title,setTitle]=useState(''),[kind,setKind]=useState('worksheet'),[edition,setEdition]=useState(''),[authorised,setAuthorised]=useState(false);
 const [batchMaterialId,setBatchMaterialId]=useState('');
 const [materialId,setMaterialId]=useState(''),[reference,setReference]=useState(''),[prompt,setPrompt]=useState(''),[solution,setSolution]=useState(''),[workings,setWorkings]=useState(''),[sections,setSections]=useState<string[]>([]),[minutes,setMinutes]=useState('15'),[max,setMax]=useState(''),[earned,setEarned]=useState(''),[reviewed,setReviewed]=useState(false);
 const [losses,setLosses]=useState<MarkLoss[]>([]),[category,setCategory]=useState<MistakeCategory>('unknown'),[lost,setLost]=useState('1'),[description,setDescription]=useState('');
 const [archive,setArchive]=useState<ArchiveSelection|null>(null),[referenceOnly,setReferenceOnly]=useState(false);
 const [comparisonId,setComparisonId]=useState(''),[comparisonMark,setComparisonMark]=useState(''),[sameResponse,setSameResponse]=useState(false);
 const [remapId,setRemapId]=useState(''),[remapSections,setRemapSections]=useState<string[]>([]);
 const [rememberQuestion,setRememberQuestion]=useState(false),[questionRecovery,setQuestionRecovery]=useState<QuestionDraftRead>({status:'empty'}),[questionStorageFailed,setQuestionStorageFailed]=useState(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const material=library?.materials.find(m=>m.id===materialId);
 const questionOwner=useMemo(()=>ownerKey&&material?questionDraftIdentity(ownerKey,material):undefined,[ownerKey,material?.id,material?.subjectId,material?.kind,material?.createdAt]);
 const questionLocked=questionRecovery.status==='ready'||questionRecovery.status==='unreadable';
 const batchMaterial=library?.materials.find(m=>m.id===batchMaterialId);
 const scope=data.learningCoverage?.chapters.filter(c=>c.subjectId===material?.subjectId)??[];
 const archiveKeys=material?archiveSubjectKeys(data.subjects.find(s=>s.id===material.subjectId)?.name??'',data.subjectProfiles?.find(s=>s.id===material.subjectId)):undefined;
 const indexEntry=archive&&material?.kind==='sec-paper'?EXAM_QUESTION_INDEX.find(q=>q.paperId===archive.paperId&&q.schemeId===archive.schemeId&&q.paperPage===archive.paperPage&&q.paperEndPage===archive.paperEndPage&&q.schemePage===archive.schemePage&&q.schemeEndPage===archive.schemeEndPage&&q.reference===reference):undefined;
 const indexScope=indexEntry&&material?indexedSectionSuggestions(indexEntry,data.learningCoverage,material.subjectId):undefined;
 useEffect(()=>{if(!questionOwner||!rememberQuestion||questionLocked)return;try{setQuestionStorageFailed(!writeQuestionDraft(window.sessionStorage,questionOwner,{reference,prompt,solution,workings,sections,minutes,max,earned,losses,archive,referenceOnly}));}catch{setQuestionStorageFailed(true);}},[questionOwner,rememberQuestion,questionLocked,reference,prompt,solution,workings,sections,minutes,max,earned,losses,archive,referenceOnly]);
 async function commit(command:MaterialCommand){
  if(!save||busy)return false;
  setBusy(true);setMessage('');
  try{const ok=await save(command);if(!ok)setMessage('Save not confirmed. Check the planner status.');return ok;}
  catch{setMessage('Save not confirmed.');return false;}finally{setBusy(false);}
 }
 async function addSource(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(await commit({kind:'add-study-material',subjectId:subject,title,materialKind:kind as MaterialKind,edition,authorised})){setTitle('');setAuthorised(false);}
 }
 function resetQuestion(){setArchive(null);setReferenceOnly(false);setReference('');setPrompt('');setSolution('');setWorkings('');setSections([]);setMinutes('15');setMax('');setEarned('');setLosses([]);setReviewed(false);setDescription('');setLost('1');setCategory('unknown');}
 function selectQuestionSource(id:string){
  if(id===materialId||busy)return;
  if((reference||prompt||solution||workings||sections.length||archive||losses.length)&&!window.confirm('Switch question source? Opted-in drafts remain in this browser tab; otherwise unsaved edits are discarded.'))return;
  resetQuestion();setRememberQuestion(false);setQuestionRecovery({status:'empty'});setQuestionStorageFailed(false);setMaterialId(id);
  const target=library?.materials.find(m=>m.id===id);
  if(target&&ownerKey){try{const found=inspectQuestionDraft(window.sessionStorage,questionDraftIdentity(ownerKey,target));setQuestionRecovery(found);setQuestionStorageFailed(found.status==='unavailable');}catch{setQuestionStorageFailed(true);}}
 }
 function recoverQuestion(draft:QuestionDraft){
  if(!material||!questionOwner)return;
  const status=checkQuestionDraft(draft,material,library?.questions??[],data.subjects.find(s=>s.id===material.subjectId)?.name??'',data.subjectProfiles?.find(s=>s.id===material.subjectId));
  if(status==='incompatible'){setMessage('This draft no longer matches the material subject. It remains saved.');return;}
  if(status==='already-saved'){setMessage('This question is already in your reviewed library. Discard its local draft instead of importing it again.');return;}
  setReference(draft.reference);setPrompt(draft.prompt);setSolution(draft.solution);setWorkings(draft.workings);setSections(draft.sections);setMinutes(draft.minutes);setMax(draft.max);setEarned(draft.earned);setLosses(draft.losses);setArchive(draft.archive);setReferenceOnly(draft.referenceOnly);setReviewed(false);setRememberQuestion(true);setQuestionRecovery({status:'empty'});setMessage('Draft recovered. Review every source, mark and section again.');
 }
 function discardQuestionRecovery(){
  if(!questionOwner||!window.confirm('Discard the saved local question draft?'))return;
  try{if(!clearQuestionDraft(window.sessionStorage,questionOwner)){setQuestionStorageFailed(true);return;}setQuestionRecovery({status:'empty'});setQuestionStorageFailed(false);}catch{setQuestionStorageFailed(true);}
 }
 async function addQuestion(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(questionLocked)return;
  if(await commit({kind:'add-material-question',materialId,reference,prompt:referenceOnly?referenceOnlyPrompt(reference):prompt,solution:referenceOnly?'':solution,...(referenceOnly?{referenceOnly:true as const}:{}),...(!referenceOnly&&workings.trim()?{originalWorkings:workings}:{}),...(archive?{archive}:{}),sectionIds:sections,minutes:Number(minutes),maxMarks:max.trim()?Number(max):null,teacherMarks:earned.trim()?Number(earned):null,losses,reviewed}))resetQuestion();
 }
 return <section className="sl-card sl-stack" aria-label="Private study materials"><h4>Study materials</h4>{library&&<p className="sl-help">{library.attempts.length} / {MATERIAL_ATTEMPT_LIMIT} saved assessment attempts. {library.attempts.length>=MATERIAL_ATTEMPT_LIMIT?'History is full; further scored attempts require additional storage. No existing results are removed automatically.':'Original PDF self-checks do not use this assessment-attempt allowance.'}</p>}
  <p>Save reviewed questions from your own permitted resources. Only questions mapped to fully covered sections enter automatic Study Mode. You may extract a selected PDF page or photo for review. Original files are not retained or shared.</p>
  {library===null?<p role="status">Saved materials need recovery before editing.</p>:<>
   {library?.materials.map(m=><details key={m.id} className="sl-disclosure"><summary>{m.title} · {library.questions.filter(q=>q.materialId===m.id).length} reviewed questions</summary>
    <p>{data.subjects.find(s=>s.id===m.subjectId)?.name??'Previous subject'} · {kinds.find(k=>k.id===m.kind)?.label}{m.edition?' · '+m.edition:''}</p>
    {library.questions.filter(q=>q.materialId===m.id).map(q=><div key={q.id} className="sl-card sl-stack"><strong>{q.reference}</strong><p>{q.prompt}</p>{q.referenceOnly&&<p className="sl-help">Original PDF self-check only</p>}{q.reviewedDifficulty&&<p className="sl-help">Reviewed difficulty level {q.reviewedDifficulty.level} · {q.reviewedDifficulty.family}</p>}{q.objectiveTask&&<p className="sl-help">Reviewed {q.objectiveTask.kind} · {q.objectiveTask.items.length} locally checked items</p>}{q.rubric&&<p className="sl-help">Reviewed {q.rubric.modality} rubric · {q.rubric.criteria.length} criteria · externally assessed</p>}
     <p className="sl-help">{q.minutes} min · {materialQuestionEligible(q,m,data.learningCoverage)?'Eligible for automatic practice':'Scope not fully confirmed'}</p>
     {q.archive&&<p className="sl-help">Archive context: {q.archive.paperYear} · {q.archive.subjectKey} · PDF page {q.archive.paperPage}{q.archive.paperEndPage?'–'+q.archive.paperEndPage:''} / scheme page {q.archive.schemePage}{q.archive.schemeEndPage?'–'+q.archive.schemeEndPage:''}</p>}
     {q.teacherMarks!==null&&<p>Recorded teacher marks: {q.teacherMarks}/{q.maxMarks}</p>}
     {q.losses.length>0&&<ul>{q.losses.map((l,i)=><li key={i}>{categories.find(c=>c.id===l.category)?.label}: {l.marks} marks · {l.description}</li>)}</ul>}
     {library.attempts.some(a=>a.questionId===q.id)&&<details className="sl-disclosure"><summary>Saved practice results</summary><p className="sl-help">Dispute a result if it appears inaccurate. The original record remains in history, but is excluded from independent evidence and longer review intervals.</p>{library.attempts.filter(a=>a.questionId===q.id).slice().reverse().map(a=><div key={a.id} className="sl-stack"><p>{new Date(a.at).toLocaleDateString()} · {a.feedback.earned}/{a.feedback.max} · {a.marking==='estimated-ai'?'AI estimate':a.marking==='objective-key'?'Reviewed key':rubricLabel(a.marking)} {a.disputed?'· Disputed (excluded from independent evidence)':''} {!materialAttemptMatchesScope(a,q)?'· Previous section mapping (history only)':''}</p>{save&&<Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm(a.disputed?'Restore this result to its original evidence category?':'Exclude this disputed result from independent evidence?'))void commit({kind:'set-material-attempt-disputed',questionId:q.id,attemptId:a.id,disputed:!a.disputed});}}>{a.disputed?'Restore result eligibility':'Dispute result'}</Button>}
      {a.teacherComparison&&<p>Teacher mark for this same response (student-reported): {a.teacherComparison.earned}/{a.feedback.max}</p>}
      {save&&a.marking==='estimated-ai'&&comparisonId!==a.id&&<Button variant="outline" disabled={busy} onClick={()=>{setComparisonId(a.id);setComparisonMark(a.teacherComparison?String(a.teacherComparison.earned):'');setSameResponse(false);}}>{a.teacherComparison?'Edit teacher comparison':'Compare with a teacher mark'}</Button>}
      {save&&a.marking==='estimated-ai'&&comparisonId===a.id&&<div className="sl-stack"><p className="sl-help">Only enter a teacher's actual mark for this exact response, using the same maximum marks. Do not enter the mark for an earlier school exam, a different attempt, or your own estimated correction. This is a private, student-reported comparison, not a change to the original estimate.</p><TextInput label="Teacher-awarded marks for this response" type="number" min={0} max={a.feedback.max} value={comparisonMark} disabled={busy} onChange={e=>{setComparisonMark(e.target.value);setSameResponse(false);}}/><Checkbox label="My teacher marked this exact response using the same marking total" checked={sameResponse} disabled={busy} onChange={setSameResponse}/><Button disabled={busy||!sameResponse||!comparisonMark.trim()||!Number.isInteger(Number(comparisonMark))||Number(comparisonMark)<0||Number(comparisonMark)>a.feedback.max} onClick={()=>void commit({kind:'set-material-teacher-comparison',questionId:q.id,attemptId:a.id,earned:Number(comparisonMark),confirmedSameResponse:true}).then(ok=>{if(ok)setComparisonId('');})}>Save teacher comparison</Button>{a.teacherComparison&&<Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Remove this teacher comparison? The original AI estimate stays saved.'))void commit({kind:'set-material-teacher-comparison',questionId:q.id,attemptId:a.id,earned:null,confirmedSameResponse:true}).then(ok=>{if(ok)setComparisonId('');});}}>Remove comparison</Button>}<Button variant="outline" disabled={busy} onClick={()=>setComparisonId('')}>Cancel</Button></div>}
     </div>)}</details>}
     {save&&<><Button variant="outline" disabled={busy} onClick={()=>{setRemapId(q.id);setRemapSections(q.sectionIds.filter(id=>data.learningCoverage?.chapters.some(c=>c.subjectId===m.subjectId&&c.sections.some(s=>s.id===id))));}}>Review question scope</Button>{remapId===q.id&&<div className="sl-stack"><p>Select every required section again. Unmapped or partly covered questions remain outside automatic practice.</p>{(data.learningCoverage?.chapters??[]).filter(c=>c.subjectId===m.subjectId).flatMap(c=>c.sections.map(s=><Checkbox key={s.id} label={c.title+' · '+s.title} checked={remapSections.includes(s.id)} onChange={checked=>setRemapSections(old=>checked?[...new Set([...old,s.id])]:old.filter(id=>id!==s.id))}/>))}<Button disabled={busy} onClick={()=>{if(window.confirm('Confirm the complete question scope?'))void commit({kind:'remap-material-question',questionId:q.id,sectionIds:remapSections,reviewed:true}).then(ok=>{if(ok)setRemapId('');});}}>Confirm scope</Button><Button variant="outline" onClick={()=>setRemapId('')}>Cancel</Button></div>}</>}
     {save&&<Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Remove this reviewed question and its saved practice results?'))void commit({kind:'remove-material-question',questionId:q.id});}}>Remove question</Button>}
    </div>)}
    {save&&!library.questions.some(q=>q.materialId===m.id)&&<Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Remove this empty material record and any local import drafts for it?'))void commit({kind:'remove-study-material',materialId:m.id}).then(ok=>{if(!ok)return;if(ownerKey){try{if(!clearImportDrafts(window.sessionStorage,ownerKey,m.id))setMessage('Source removed, but local draft cleanup could not be confirmed.');}catch{setMessage('Source removed, but local draft cleanup could not be confirmed.');}}if(materialId===m.id){setRememberQuestion(false);setQuestionRecovery({status:'empty'});setMaterialId('');resetQuestion();}if(batchMaterialId===m.id)setBatchMaterialId('');});}}>Remove source</Button>}
   </details>)}
   {save&&<details className="sl-disclosure"><summary>Add a private material source</summary><form className="sl-stack" onSubmit={addSource}>
    <SelectField label="Subject" options={[{id:'',label:'Choose subject'},...data.subjects.map(s=>({id:s.id,label:s.name}))]} value={subject} onChange={setSubject}/>
    <SelectField label="Source type" options={kinds} value={kind} onChange={setKind}/>
    <TextInput label="Source title" value={title} maxLength={200} required onChange={e=>setTitle(e.target.value)}/>
    <TextInput label="Edition / date / ISBN" value={edition} maxLength={100} onChange={e=>setEdition(e.target.value)}/>
    <Checkbox label="I am authorised to use this material privately" checked={authorised} onChange={setAuthorised}/>
    <Button type="submit" disabled={busy||!subject||!title.trim()||!authorised}>Save material source</Button>
   </form></details>}
   {save&&!!library?.materials.some(m=>m.kind==='sec-paper'||!!request)&&<details className="sl-disclosure"><summary>Batch question import</summary><SelectField label="Batch material source" value={batchMaterialId} options={[{id:'',label:'Choose source'},...library.materials.filter(m=>m.kind==='sec-paper'||!!request).map(m=>({id:m.id,label:m.title}))]} onChange={v=>{if(batchMaterialId&&v!==batchMaterialId&&!window.confirm('Switch batch source? Indexed drafts and opted-in private drafts can be recovered in this browser tab if storage is available. Other unsaved drafts will be discarded.'))return;setBatchMaterialId(v);}}/>{batchMaterial&&(batchMaterial.kind==='sec-paper'?<IndexedBatchImport key={batchMaterial.id} material={batchMaterial} data={data} save={save} request={request} ownerKey={ownerKey}/>:request?<MaterialBatchImport key={batchMaterial.id} material={batchMaterial} data={data} request={request} save={save} ownerKey={ownerKey}/>:null)}</details>}
   {save&&!!library?.materials.length&&<details className="sl-disclosure"><summary>Add a reviewed question</summary><form className="sl-stack" onSubmit={addQuestion}>
    <SelectField label="Source" options={[{id:'',label:'Choose source'},...library.materials.map(m=>({id:m.id,label:m.title}))]} value={materialId} disabled={busy} onChange={selectQuestionSource}/>
    {material&&<>
     {questionOwner&&!questionLocked&&<><Checkbox label="Keep this unfinished question in this browser tab" checked={rememberQuestion} disabled={busy} onChange={checked=>{if(checked){setRememberQuestion(true);return;}try{if(!clearQuestionDraft(window.sessionStorage,questionOwner)){setQuestionStorageFailed(true);return;}setRememberQuestion(false);setQuestionStorageFailed(false);}catch{setQuestionStorageFailed(true);}}}/><p className="sl-help">Optional recovery stores edited text and marks locally without encryption. Do not enable on a shared device. Original files and review approvals are not retained.</p></>}
     {questionStorageFailed&&<p role="status">Local draft storage is unavailable or the last edit exceeded its limits. Keep a separate copy before leaving.</p>}
     {questionRecovery.status==='ready'&&<div className="sl-card sl-stack"><p>Unfinished question found for this source. Recovery requires fresh review.</p><Button variant="outline" disabled={busy} onClick={()=>recoverQuestion(questionRecovery.value)}>Recover unfinished question</Button><Button variant="outline" disabled={busy} onClick={discardQuestionRecovery}>Discard saved question draft</Button></div>}
     {questionRecovery.status==='unreadable'&&<div className="sl-card sl-stack"><p>Local question draft could not be decoded and has not been overwritten.</p><Button variant="outline" onClick={discardQuestionRecovery}>Discard unavailable question draft</Button></div>}
     {!questionLocked&&<>
     {material.kind==='sec-paper'&&<ArchiveMaterialImport key={material.id} request={request} subjectKeys={archiveKeys} onUse={draft=>{if(archiveKeys&&!archiveKeys.includes(draft.archive.subjectKey))return;if((prompt||solution||workings)&&!window.confirm('Replace this unsaved question draft with the selected archive reference or extraction?'))return;resetQuestion();setArchive(draft.archive);setReference(draft.row.reference);setPrompt(draft.row.prompt);setMax(draft.row.maxMarks===null?'':String(draft.row.maxMarks));setMinutes(String(draft.minutes??15));}}/>}
     {archive&&<p className="sl-help">Archive: {archive.paperYear} · {archive.subjectKey} · paper page {archive.paperPage}{archive.paperEndPage?'–'+archive.paperEndPage:''}, scheme page {archive.schemePage}{archive.schemeEndPage?'–'+archive.schemeEndPage:''}. Copy only the relevant marking guidance from the selected scheme and review against the original.</p>}
     {request&&material.kind!=='sec-paper'&&<MaterialImport key={material.id} kind={material.kind} request={request} onUse={row=>{if((prompt||solution||workings)&&!window.confirm('Replace this unsaved question draft with the selected extraction?'))return;resetQuestion();setReference(row.reference);setPrompt(row.prompt);setSolution(row.solution);setWorkings(row.workings);setMax(row.maxMarks===null?'':String(row.maxMarks));setEarned(material.kind==='school-exam'&&row.teacherMarks!==null?String(row.teacherMarks):'');}}/>}
     <TextInput label="Page, question and subpart reference" value={reference} maxLength={200} required onChange={e=>{setReference(e.target.value);setReviewed(false);}}/>
     {archive&&<Checkbox label="Use original PDF only (self-check, no AI marking)" checked={referenceOnly} onChange={checked=>{if(checked&&(prompt||solution||workings)&&!window.confirm('Replace the transcription with the original PDF reference?'))return;setReferenceOnly(checked);setPrompt('');setSolution('');setWorkings('');setReviewed(false);}}/>}
     {referenceOnly?<p className="sl-help">The selected original question page or range will be shown during practice. Marking scheme links appear after submission; no AI marks are awarded.</p>:<>
     <TextArea label="Original question wording" rows={5} value={prompt} maxLength={6000} required onChange={e=>{setPrompt(e.target.value);setReviewed(false);}}/>
     <TextArea label="Reviewed solution or marking guidance (optional)" rows={4} value={solution} maxLength={6000} onChange={e=>{setSolution(e.target.value);setReviewed(false);}}/>
     </>}
     <p>Required sections — select every section the question depends on.</p>
     {indexScope&&<details className="sl-disclosure" open><summary>Section and topic-label matches from the indexed question</summary><p className="sl-help">Exact section titles and student-reviewed topic labels only. These are editorial search tags, not an exhaustive prerequisite list. Check the original question and add or remove every required section yourself.</p>{indexScope.matches.map(match=><p key={match.topic}>{match.topic}: {match.candidates.length===0?'No exact section title or reviewed label':match.candidates.length>1?'Ambiguous — choose the correct section below':match.candidates.map(s=>s.chapter+' · '+s.title+' ('+s.status+')').join(' · ')}</p>)}{indexScope.uniqueSectionIds.length>0&&<Button variant="outline" disabled={busy||new Set([...sections,...indexScope.uniqueSectionIds]).size>20} onClick={()=>{setSections(old=>[...new Set([...old,...indexScope.uniqueSectionIds])]);setReviewed(false);}}>Add exact matches to selection for review</Button>}</details>}
     {!referenceOnly&&request&&scope.length>0&&<QuestionScopeAssistant key={JSON.stringify([material.id,prompt,reference,max,scope.map(c=>[c.id,c.sections.map(s=>[s.id,s.title,s.topicTags??[]])])])} prompt={prompt} reference={reference} maxMarks={max.trim()?Number(max):null} options={scopeOptions(data.learningCoverage,material.subjectId)} request={request} onUse={suggestion=>{if(!sections.length||window.confirm('Replace current section selections with the proposed scope?')){setSections(suggestion.sectionIds);setMinutes(String(suggestion.minutes));setReviewed(false);}}}/> }
     {scope.flatMap(c=>c.sections.map(s=><Checkbox key={s.id} label={c.title+' · '+s.title+' ('+s.status+')'} checked={sections.includes(s.id)} disabled={!sections.includes(s.id)&&sections.length>=20} onChange={checked=>{setSections(old=>checked?[...new Set([...old,s.id])]:old.filter(id=>id!==s.id));setReviewed(false);}}/>))}
     {sections.filter(id=>!scope.some(c=>c.sections.some(s=>s.id===id))).map(id=><div key={id} className="sl-row"><p>Previously selected section unavailable. Check the original required scope before removing it.</p><Button variant="outline" onClick={()=>{setSections(old=>old.filter(s=>s!==id));setReviewed(false);}}>Remove unavailable section</Button></div>)}
     {!scope.length&&<p className="sl-help">No chapter outline yet. You can save the question, but automatic practice will exclude it.</p>}
     <TextInput label="Estimated completion minutes" type="number" min={5} max={120} value={minutes} onChange={e=>{setMinutes(e.target.value);setReviewed(false);}}/>
     <TextInput label="Maximum marks (optional)" type="number" min={1} max={1000} value={max} onChange={e=>{setMax(e.target.value);setReviewed(false);}}/>
     {material.kind==='school-exam'&&<><TextArea label="Original student workings (optional)" value={workings} maxLength={6000} rows={4} onChange={e=>{setWorkings(e.target.value);setReviewed(false);}}/><TextInput label="Teacher-awarded marks (optional)" type="number" min={0} max={1000} value={earned} onChange={e=>{setEarned(e.target.value);setReviewed(false);}}/>
      {request&&max.trim()&&earned.trim()&&<MarkLossAssistant key={JSON.stringify([prompt,workings,solution,max,earned])} prompt={prompt} workings={workings} solution={solution} maxMarks={Number(max)} teacherMarks={Number(earned)} request={request} onUse={rows=>{if(!losses.length||window.confirm('Replace current marking-point classifications with these suggestions?')){setLosses(rows);setReviewed(false);}}}/>}
      <p>Classify lost marking points only when supported by the corrected work. Use unknown if unclear.</p>
      {losses.map((l,i)=><div className="sl-row" key={i}><span>{l.marks} marks · {categories.find(c=>c.id===l.category)?.label} · {l.description}</span><Button variant="outline" onClick={()=>{setLosses(old=>old.filter((_,index)=>index!==i));setReviewed(false);}}>Remove loss</Button></div>)}
      <SelectField label="Mistake category" options={categories} value={category} onChange={v=>setCategory(v as MistakeCategory)}/>
      <TextInput label="Marks lost" type="number" min={1} max={1000} value={lost} onChange={e=>setLost(e.target.value)}/>
      <TextArea label="What the original workings show" value={description} maxLength={500} rows={2} onChange={e=>setDescription(e.target.value)}/>
      <Button variant="outline" disabled={!description.trim()||!Number.isInteger(Number(lost))||Number(lost)<1||losses.length>=50} onClick={()=>{setLosses(old=>[...old,{category,marks:Number(lost),description:description.trim()}]);setDescription('');setReviewed(false);}}>Add marking-point loss</Button>
     </>}
     <Checkbox label="I checked the wording, source, required sections and any recorded marks against the original" checked={reviewed} disabled={sections.some(id=>!scope.some(c=>c.sections.some(s=>s.id===id)))} onChange={setReviewed}/>
     <Button type="submit" disabled={busy||!reviewed||!reference.trim()||!referenceOnly&&!prompt.trim()||sections.some(id=>!scope.some(c=>c.sections.some(s=>s.id===id)))}>Save reviewed question</Button>
     </>}
    </>}
   </form></details>}
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
