import { useMemo, useState } from 'react';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { Button, TextInput, SelectField, Tabs } from '../../ui/controls';
import { readClassRecords, type ClassRecord } from './class-records.ts';
import { findCourseSpec, courseSpecUrl } from './course-catalogue.ts';
import { site, variant } from '../../site';

function CourseView({subject}:{subject:ClassRecord}){
 const spec=variant==='lc'?findCourseSpec(subject.name):null;
 if(!spec)return <p>No matching specification document in the existing archive for this subject and cycle.</p>;
 return <div className="sl-card sl-stack">
  <h4>{spec.name}</h4>
  <p>Source document from the existing curriculum catalogue. Confirm that this specification applies to your exam year; revised curricula may differ.</p>
  <a href={courseSpecUrl(spec)} target="_blank" rel="noreferrer">Open archived specification PDF</a>
  <p className="sl-help">Cached analysis, outcome mapping and mastery calculations still use the original workspace. The preview does not infer coverage from topic names.</p>
  <a href={site.origin+'/classes?section=syllabus'}>Open original syllabus tracker</a>
 </div>;
}
function TopicList({subject}:{subject:ClassRecord}){
 return <div className="sl-stack">{[['learning','Currently learning'],['paused','Paused'],['done','Completed']].map(([status,label])=>{
  const topics=subject.topics.filter(t=>t.status===status);
  return <section className="sl-card sl-stack" key={status} aria-label={label}><h4>{label} ({topics.length})</h4>
    {topics.length?topics.map(t=><div key={t.id} className="class-record-row"><strong>{t.label}</strong><span className="sl-help">{[t.rating?'Rating: '+t.rating:'',t.completedDate?'Completed '+t.completedDate:'',t.lastStudied?'Last studied '+t.lastStudied:''].filter(Boolean).join(' · ')}</span></div>):<p className="sl-help">No saved topics.</p>}
  </section>;
 })}</div>;
}
function Wordbank({subject}:{subject:ClassRecord}){
 const [query,setQuery]=useState('');const [kind,setKind]=useState('vocab');
 const match=(...words:string[])=>words.join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
 return <div className="sl-stack"><TextInput label="Search wordbank" type="search" value={query} onChange={e=>setQuery(e.target.value)} onClear={()=>setQuery('')}/>
 <Tabs label="Wordbank categories" options={[{id:'vocab',label:'Vocabulary'},{id:'verbs',label:'Verbs'},{id:'synonyms',label:'Synonyms'}]} value={kind} onChange={setKind}>
 <div className="sl-stack">{kind==='vocab'?subject.vocab.filter(v=>match(v.phrase,v.english)).map(v=><div className="sl-card sl-stack" key={v.id}><strong>{v.phrase}</strong><span>{v.english}</span></div>):kind==='verbs'?subject.verbs.filter(v=>match(v.infinitive,v.english)).map(v=><details className="sl-disclosure" key={v.id}><summary>{v.infinitive} · {v.english}</summary>{v.tenses.map(t=><div key={t.id} className="sl-disclosure-body"><h4>{t.id}</h4>{t.note&&<p>{t.note}</p>}<dl>{t.forms.map((f,i)=><div key={i}><dt>{f.pronoun}</dt><dd>{f.form}</dd></div>)}</dl></div>)}</details>):subject.synonyms.filter(v=>match(v.word,...v.synonyms)).map(v=><div className="sl-card sl-stack" key={v.id}><strong>{v.word}</strong><span>{v.synonyms.join(' · ')}</span></div>)}
 {(kind==='vocab'?!subject.vocab.some(v=>match(v.phrase,v.english)):kind==='verbs'?!subject.verbs.some(v=>match(v.infinitive,v.english)):!subject.synonyms.some(v=>match(v.word,...v.synonyms)))&&<p className="sl-help">No matching saved entries.</p>}</div>
 </Tabs></div>;
}
function Notes({subject}:{subject:ClassRecord}){
 const [section,setSection]=useState('');const [selected,setSelected]=useState('');
 const notes=subject.notes.filter(n=>!section||n.sectionId===section);const note=notes.find(n=>n.id===selected);
 return <div className="sl-stack">
  <SelectField label="Notebook section" options={[{id:'',label:'All sections'},...subject.sections.map(s=>({id:s.id,label:s.name}))]} value={section} onChange={v=>{setSection(v);setSelected('');}}/>
  {notes.map(n=><Button variant="outline" aria-pressed={selected===n.id} key={n.id} onClick={()=>setSelected(n.id)}>{n.title} · {n.type||'note'}</Button>)}
  {!notes.length&&<p>No saved notes in this section.</p>}
  {note&&<section className="sl-card sl-stack"><h4>{note.title}</h4><p>Saved {note.type||'note'} record. The original rich editor and drawing layers have not yet been migrated.</p>{note.type==='document'&&note.html&&<details className="sl-disclosure"><summary>View saved document source</summary><pre className="sl-code">{note.html}</pre></details>}<a href={site.origin+'/classes'}>Open original notebook</a></section>}
 </div>;
}
export function ClassesView({snapshot}:{snapshot:LegacyStudySnapshot}){
 const classes=useMemo(()=>readClassRecords(snapshot),[snapshot]);
 const [selected,setSelected]=useState('');const [tab,setTab]=useState('topics');const [query,setQuery]=useState('');
 const subject=classes.find(s=>s.id===selected);const filtered=classes.filter(s=>s.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 return <section className="sl-ui sl-tool sl-stack" aria-label="Saved classes">
  <h3>Classes and learning records</h3><p className="sl-help">Read-only view of the opened study snapshot. Editing remains in the original site.</p>
  {subject?<><Button variant="ghost" onClick={()=>setSelected('')}>← All subjects</Button><h3>{subject.name}</h3>
   <Tabs label="Subject workspace" options={[{id:'topics',label:'Topics'},{id:'wordbank',label:'Wordbank'},{id:'notes',label:'Notes'},{id:'specification',label:'Course specification'}]} value={tab} onChange={setTab}>
    {tab==='topics'?<TopicList subject={subject}/>:tab==='wordbank'?<Wordbank key={subject.id} subject={subject}/>:tab==='notes'?<Notes key={subject.id} subject={subject}/>:<CourseView subject={subject}/>}
   </Tabs></>:<>
    <TextInput label="Search subjects" type="search" value={query} onChange={e=>setQuery(e.target.value)} onClear={()=>setQuery('')}/>
    {([true,false] as const).map(exam=>{const group=filtered.filter(s=>s.exam===exam);return group.length>0&&<div className="sl-stack" key={String(exam)}><h4>{exam?'Exam subjects':'Non-exam subjects'}</h4><div className="sl-grid">{group.map(s=><Button key={s.id} variant="outline" onClick={()=>{setSelected(s.id);setTab('topics');}}>{s.name} · {s.topics.filter(t=>t.status==='learning').length} in progress</Button>)}</div></div>;})}
    {!filtered.length&&<p>No matching subjects.</p>}
   </>}
 </section>;
}
