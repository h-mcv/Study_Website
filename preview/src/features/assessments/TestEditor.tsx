import {useEffect,useState} from 'react';
import {Button,Checkbox,MultiSelectField,SelectField,TextInput,TextArea} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {todayInIreland} from './assessment-model';
import {courseworkSubjects} from './coursework-model';
import {readEditableTests,testTime,testTopics,type TestCommand} from './test-model';
import {topicDraftLines} from './assessment-topics';

type Save=(command:TestCommand)=>Promise<boolean>;
type Draft={id?:string;subjectId:string;name:string;date:string;topicIds:string[];topicsUnknown:boolean;hasResults:boolean;newTopics?:string};
export function TestEditor({snapshot,save,revision,onPendingChange,blocked=false}:{snapshot:LegacyStudySnapshot;save:Save;revision?:string|undefined;onPendingChange?:((pending:boolean)=>void)|undefined;blocked?:boolean}){
 const subjects=courseworkSubjects(snapshot),tests=readEditableTests(snapshot);
 const [draft,setDraft]=useState<Draft|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [base,setBase]=useState(revision);
 const stale=!!draft&&base!==revision,pending=!!draft||busy;
 useEffect(()=>{onPendingChange?.(pending);return()=>onPendingChange?.(false);},[pending,onPendingChange]);
 const time=draft?testTime(snapshot,draft.subjectId,draft.date):null;
 async function submit(){
  if(!draft||busy||stale||blocked)return;
  setBusy(true);setMessage('');
  try{const ok=await save({kind:'save-test',...(draft.id?{id:draft.id}:{}),subjectId:draft.subjectId,name:draft.name,date:draft.date,topicIds:draft.topicsUnknown?[]:draft.topicIds,topicsUnknown:draft.topicsUnknown,newTopicLabels:draft.topicsUnknown?[]:topicDraftLines(draft.newTopics??'')});if(ok){setDraft(null);setMessage('Test saved.');}else setMessage('Save not confirmed. Review account status before retrying.');}
  catch{setMessage('Test could not be saved.');}finally{setBusy(false);}
 }
 return <section className="sl-card sl-stack" aria-label="Manage tests"><h2>Manage tests</h2>
  {!draft?<><Button disabled={!subjects.length||busy||blocked} onClick={()=>{setBase(revision);setDraft({subjectId:subjects[0]?.id??'',name:'',date:todayInIreland(),topicIds:[],topicsUnknown:false,hasResults:false});}}>Add test</Button>{tests.map(t=><div className="sl-row" key={t.id}><span>{t.name} · {t.date}</span><Button variant="outline" aria-label={'Edit test '+t.name} disabled={busy||blocked} onClick={()=>{setBase(revision);setDraft({...t});}}>Edit</Button></div>)}</>:<form className="sl-stack" onSubmit={e=>{e.preventDefault();void submit();}}>
   <h3>{draft.id?'Edit test':'New test'}</h3>
   <SelectField label="Test subject" value={draft.subjectId} options={subjects} disabled={busy||!!draft.id} onChange={v=>setDraft({...draft,subjectId:v,topicIds:[],newTopics:''})}/>
   <TextInput label="Test name" value={draft.name} required maxLength={160} disabled={busy} onChange={e=>setDraft({...draft,name:e.target.value})}/>
   <TextInput label="Test date" type="date" value={draft.date} required disabled={busy} onChange={e=>setDraft({...draft,date:e.target.value})}/>
   <p className="sl-help">{time?.time?'Suggested start: '+time.time+' · ':''}{time?.reason}{draft.id?' An unchanged date retains a valid existing start time.':''}</p>
   <Checkbox label="Topics not yet known" checked={draft.topicsUnknown} disabled={busy||draft.hasResults} onChange={v=>setDraft({...draft,topicsUnknown:v})}/>
   {!draft.topicsUnknown&&<MultiSelectField label="Test topics" options={testTopics(snapshot,draft.subjectId)} value={draft.topicIds} disabled={busy||draft.hasResults} maxSelected={200} onChange={v=>setDraft({...draft,topicIds:v})}/>}
   {!draft.topicsUnknown&&!draft.hasResults&&<TextArea label="New test topics (one per line)" value={draft.newTopics??''} onChange={e=>setDraft({...draft,newTopics:e.target.value})} maxLength={4800} disabled={busy} description="New topics are added to Classes only when the test is saved."/>}
   {draft.hasResults&&<p className="sl-help">Recorded grades and topic results are retained. The covered topics cannot be changed here after results have been recorded.</p>}
   <div className="sl-row"><Button type="submit" disabled={busy||stale||blocked||!draft.name.trim()||!draft.date||!draft.subjectId||(!draft.id&&!time?.time)}>Save test</Button><Button variant="outline" disabled={busy} onClick={()=>setDraft(null)}>Cancel</Button></div>
  </form>}
  {stale&&<p role="status">Account data changed. Cancel and reopen the test before saving.</p>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
