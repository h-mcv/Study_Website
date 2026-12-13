import {useState} from 'react';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {testTopics} from './test-model';
import {examSubjects} from './exam-setup-model';
import {NativeButton,NativeInput} from '../../ui/native-controls';

export type TopicDraft={topicIds:string[];topicsUnknown:boolean;newTopicLabels?:string[]};
export function AssessmentTopicPicker({draft,topics,change,disabled=false}:{draft:TopicDraft;topics:readonly {id:string;label:string}[];change:(patch:Partial<TopicDraft>)=>void;disabled?:boolean}){
 const [name,setName]=useState('');
 const newTopics=draft.newTopicLabels??[];
 const blocked=disabled||draft.topicsUnknown;
 function add(){
  const label=name.trim();
  if(!label||[...topics.map(t=>t.label),...newTopics].some(t=>t.toLocaleLowerCase()===label.toLocaleLowerCase())||newTopics.length>=30)return;
  change({newTopicLabels:[...newTopics,label]});setName('');
 }
 return <div className="assessment-topic-picker"><h3>Which topics are on it?</h3>
  <div className="list">
   {!topics.length&&!newTopics.length&&<p className="empty">No topics tracked for this subject yet — add one below if it's covered.</p>}
   {topics.map(topic=><label key={topic.id} className="switch-row"><NativeInput type="checkbox" checked={draft.topicIds.includes(topic.id)} disabled={blocked} onChange={event=>change({topicIds:event.target.checked?[...draft.topicIds,topic.id]:draft.topicIds.filter(id=>id!==topic.id)})}/> {topic.label}</label>)}
   {newTopics.map(label=><label key={label} className="switch-row"><NativeInput type="checkbox" checked disabled={blocked} onChange={()=>change({newTopicLabels:newTopics.filter(t=>t!==label)})}/> {label}</label>)}
  </div>
  <div className="form-grid assessment-topics"><NativeInput type="text" aria-label="New topic" className="span-2" placeholder="Add a topic not yet in class" maxLength={160} value={name} onChange={e=>setName(e.target.value)} disabled={blocked} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();add();}}}/><NativeButton type="button" className="button span-2" onClick={add} disabled={blocked}>+ Add topic</NativeButton></div>
  <label className="switch-row unknown"><NativeInput type="checkbox" checked={draft.topicsUnknown} disabled={disabled} onChange={event=>change({topicsUnknown:event.target.checked})}/> Unknown — could be anything already covered</label>
 </div>;
}

export function assignableTopics(snapshot:LegacyStudySnapshot,subjectId:string){
 const paused=new Set(Array.isArray(snapshot.classTopics)?snapshot.classTopics.flatMap(t=>isRecord(t)&&t.status==='paused'?[t.id]:[]):[]);
 return testTopics(snapshot,subjectId).filter(topic=>!paused.has(topic.id));
}

export function wizardSubjects(snapshot:LegacyStudySnapshot){
 const eligible=new Map(examSubjects(snapshot).map(subject=>[subject.id,subject]));
 return Array.isArray(snapshot.subjects)?snapshot.subjects.flatMap(s=>{
  if(!isRecord(s)||typeof s.id!=='string')return [];
  const subject=eligible.get(s.id);
  return subject?[subject]:[];
 }):[];
}
