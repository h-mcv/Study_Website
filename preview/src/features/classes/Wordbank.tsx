import { useContext,useEffect,useRef,useState, type FormEvent } from 'react';
import { Button, TextInput, TextArea, Tabs, SelectField, Checkbox } from '../../ui/controls';
import { type ClassRecord } from './class-records';
import { parseSynonyms, type WordbankCommand } from './wordbank-commands';

import { type createStudyAiJson } from '../../data/study-ai-json';
import { proposeVerbConjugations,type ConjugationCommand } from './wordbank-conjugation';

import { lookupWordbank,searchWordbank,wordbankAlternatives } from './wordbank-ai';

import { VocabularyPhotoImport } from './VocabularyPhotoImport';
import {ParityContext} from '../../parity/presentation';
import {LegacyWordbank} from './LegacyWordbank';

export type WordbankSave=(command:WordbankCommand)=>Promise<boolean>;
type Kind=Exclude<WordbankCommand['kind'],'delete'|'learned-tense'|'conjugations'|'photo-vocab'>;
type Entry={id:string;front:string;back:string};
const normalize=(value:string)=>value.normalize('NFC').trim().toLocaleLowerCase().replace(/\s+/g,' ');

function Recall({entries}:{entries:readonly Entry[]}){
 const [index,setIndex]=useState(0),[answer,setAnswer]=useState(''),[revealed,setRevealed]=useState(false),[direction,setDirection]=useState('front');
 const item=entries[index%entries.length];
 if(!item)return <p>No saved entries to practise.</p>;
 const reset=()=>{setAnswer('');setRevealed(false);};
 const expected=direction==='front'?item.back:item.front;
 return <section className="sl-card sl-stack" aria-label="Wordbank recall">
  <SelectField label="Practice direction" options={[{id:'front',label:'Term → meaning / forms'},{id:'back',label:'Meaning / forms → term'}]} value={direction} onChange={v=>{setDirection(v);reset();}}/>
  <p className="sl-help">Entry {index%entries.length+1} of {entries.length} · Local recall only</p>
  <h4>{direction==='front'?item.front:item.back}</h4>
  <form className="sl-stack" onSubmit={e=>{e.preventDefault();setRevealed(true);}}>
   <TextArea label="Your answer" value={answer} maxLength={1000} rows={2} onChange={e=>setAnswer(e.target.value)} readOnly={revealed}/>
   {!revealed&&<Button type="submit">Reveal saved answer</Button>}
  </form>
  {revealed&&<div className="sl-stack" role="status"><strong>{expected}</strong><p>{normalize(answer)===normalize(expected)?'Exact match with the saved answer.':'Compare your answer with the saved entry. Other valid translations or synonyms may exist.'}</p><Button onClick={()=>{setIndex(i=>i+1);reset();}}>Next entry</Button></div>}
  <p className="sl-help">This practice does not modify review schedules or mastery.</p>
 </section>;
}
type WordbankProps={subject:ClassRecord;initialKind?:Kind;save?:WordbankSave;request?:ReturnType<typeof createStudyAiJson>;onPendingChange?:((value:boolean)=>void)|undefined};
export function Wordbank(props:WordbankProps){
 const parity=!!useContext(ParityContext);
 return parity&&props.subject.language?<LegacyWordbank {...props} initialKind={props.initialKind??'vocab'}/>:<WorkspaceWordbank {...props}/>;
}
function WorkspaceWordbank({subject,save,request,initialKind='vocab',onPendingChange}:WordbankProps){
 const [query,setQuery]=useState(''),[kind,setKind]=useState<Kind>(initialKind),[sort,setSort]=useState('front');
 const [practice,setPractice]=useState(false),[editing,setEditing]=useState<{id?:string;front:string;back:string}|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [proposal,setProposal]=useState<ConjugationCommand|null>(null);
 const [semantic,setSemantic]=useState<{ids:string[];note:string;checked:number;total:number}|null>(null);
 const [alternatives,setAlternatives]=useState<{original:string;items:{front:string;back:string}[]}|null>(null);
 const generating=useRef<AbortController|null>(null);
 useEffect(()=>()=>generating.current?.abort(),[]);
 const pending=!!editing||!!proposal||busy;
 useEffect(()=>{onPendingChange?.(pending);return()=>onPendingChange?.(false);},[onPendingChange,pending]);
 async function generate(id:string){
  if(busy||generating.current||!save)return;
  const control=new AbortController();generating.current=control;setBusy(true);setProposal(null);setMessage('Preparing missing conjugation tables…');
  try{const result=await proposeVerbConjugations(subject,id,request,control.signal);if(control.signal.aborted)return;
   if(result.status==='ready'){setProposal(result.command);setMessage(result.message||'Review the proposed tables before saving.');}else setMessage(result.message);
  }catch{if(!control.signal.aborted)setMessage('Conjugation generation failed. No tables were saved.');}
  finally{if(generating.current===control){generating.current=null;setBusy(false);}}
 }
 async function saveTables(){
  if(!proposal||!save||busy)return;
  setBusy(true);setMessage('');
  try{if(await save(proposal)){setProposal(null);setMessage('Conjugation tables saved. Existing forms were preserved.');}else setMessage('Save not confirmed. Refresh the account before retrying.');}
  catch{setMessage('Could not save conjugations.');}finally{setBusy(false);}
 }
 const match=(...words:string[])=>words.join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
 const entries:Entry[]=kind==='vocab'?subject.vocab.map(v=>({id:v.id,front:v.phrase,back:v.english})):kind==='verb'?subject.verbs.map(v=>({id:v.id,front:v.infinitive,back:v.english})):subject.synonyms.map(v=>({id:v.id,front:v.word,back:v.synonyms.join(' · ')}));
 const filtered=semantic?semantic.ids.flatMap(id=>entries.filter(e=>e.id===id)):entries.filter(e=>match(e.front,e.back)).sort((a,b)=>(sort==='back'?a.back.localeCompare(b.back):a.front.localeCompare(b.front))||a.id.localeCompare(b.id));
 async function aiAction(work:(signal:AbortSignal)=>Promise<void>){
  if(busy||generating.current)return;
  const control=new AbortController();generating.current=control;setBusy(true);setMessage('');
  try{await work(control.signal);}catch{if(!control.signal.aborted)setMessage('AI request failed. Your saved wordbank has not changed.');}
  finally{if(generating.current===control){generating.current=null;setBusy(false);}}
 }
 function lookup(){if(!request||!editing||kind==='synonyms')return;const draft=editing,category=kind;void aiAction(async signal=>{const result=await lookupWordbank(subject,category,draft,request,signal);if(signal.aborted)return;if(result.status==='ready'){setEditing({...draft,...result.pair});setMessage('Translation suggested. Review it before saving.');}else setMessage(result.message);});}
 function findMeaning(){if(!request||kind==='synonyms')return;void aiAction(async signal=>{const result=await searchWordbank(subject,entries,query,request,signal);if(signal.aborted)return;if(result.status==='ready')setSemantic(result);else setMessage(result.message);});}
 function suggest(entry:Entry){if(!request||kind==='synonyms')return;const category=kind;void aiAction(async signal=>{const result=await wordbankAlternatives(subject,category,entry,request,signal);if(signal.aborted)return;if(result.status==='ready')setAlternatives({original:entry.front,items:result.items});else setMessage(result.message);});}
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!save||!editing||busy)return;
  const identity={subjectId:subject.id,...(editing.id?{id:editing.id}:{})};
  const command:WordbankCommand=kind==='vocab'?{...identity,kind,phrase:editing.front,english:editing.back}:kind==='verb'?{...identity,kind,infinitive:editing.front,english:editing.back}:{...identity,kind,word:editing.front,synonyms:parseSynonyms(editing.back)};
  setBusy(true);setMessage('');
  try{if(await save(command)){setEditing(null);setMessage('Saved to your account.');}else setMessage('Save not confirmed. Review the account status before retrying.');}
  catch{setMessage('The change could not be saved.');}finally{setBusy(false);}
 }
 async function remove(entry:Entry){
  if(!save||busy||!window.confirm('Delete '+entry.front+' from your saved wordbank?'+(kind==='verb'?' Its saved conjugations will also be removed.':'')))return;
  setBusy(true);setMessage('');
  try{if(await save({kind:'delete',entryKind:kind,subjectId:subject.id,id:entry.id}))setMessage('Entry deleted from your account.');else setMessage('Deletion not confirmed. Review the account status before retrying.');}
  catch{setMessage('The change could not be saved.');}finally{setBusy(false);}
 }
 async function changeTense(tenseId:string,learned:boolean){
  if(!save||busy)return;
  setBusy(true);setMessage('');
  try{if(await save({kind:'learned-tense',subjectId:subject.id,tenseId,learned}))setMessage('Tense preference saved.');else setMessage('Change not confirmed. Review the account status.');}
  catch{setMessage('The change could not be saved.');}finally{setBusy(false);}
 }
 return <div className="sl-stack">
  <Tabs label="Wordbank categories" options={[{id:'vocab',label:'Vocabulary'},{id:'verb',label:'Verbs'},{id:'synonyms',label:'Synonyms'}]} value={kind} onChange={v=>{if(!busy&&(v==='vocab'||v==='verb'||v==='synonyms')){setKind(v);setEditing(null);setProposal(null);setSemantic(null);setAlternatives(null);setPractice(false);setMessage('');}}}>
   {save&&subject.language&&<p className="sl-help">Manual additions, edits and confirmed deletions save to your verified account. Learned-tense preferences are also supported. Missing conjugations use local rules and an optional AI fallback. Review generated forms before saving. AI meaning search and alternative suggestions are available with a verified account; Photo import supports reviewing and selecting vocabulary pairs before saving.</p>}
   {message&&<p role="status">{message}</p>}
   {generating.current&&<Button variant="outline" onClick={()=>{generating.current?.abort();generating.current=null;setBusy(false);setMessage('AI request cancelled.');}}>Cancel AI request</Button>}
   {proposal&&kind==='verb'&&<section className="sl-card sl-stack" aria-label="Review generated conjugations"><h4>Review conjugations for {proposal.infinitive}</h4>
    <p>These are proposed forms, not verified dictionary entries. Check the tables and correct any mistakes before saving. Previously saved tenses are never overwritten.</p>
    {proposal.tables.map((item,ti)=><div className="sl-card sl-stack" key={item.tenseId}><h5>{subject.tenseOptions.find(t=>t.id===item.tenseId)?.label??item.tenseId} · {item.source==='local'?'Local rules':'AI suggestion'}</h5>{item.table.note&&<p>{item.table.note}</p>}
     {item.table.forms.map((row,ri)=><TextInput key={ri} label={row.pronoun} value={row.form} maxLength={250} disabled={busy} onChange={event=>{const value=event.currentTarget.value;setProposal(previous=>previous?{...previous,tables:previous.tables.map((table,index)=>index===ti?{...table,table:{...table.table,forms:table.table.forms.map((form,i)=>i===ri?{...form,form:value}:form)}}:table)}:null);}}/>)}
    </div>)}
    <div className="sl-row"><Button disabled={busy||proposal.tables.some(item=>item.table.forms.some(row=>!row.form.trim()))} onClick={()=>void saveTables()}>Save reviewed conjugations</Button><Button variant="outline" disabled={busy} onClick={()=>{setProposal(null);setMessage('Proposed tables discarded.');}}>Discard proposed tables</Button></div>
   </section>}

   {kind==='verb'&&subject.language&&<details className="sl-card sl-disclosure"><summary>Tenses learnt ({subject.learnedTenses?.length??'unavailable'})</summary>{subject.learnedTenses===null?<p role="status">Saved tense preferences are unreadable. Recover them before editing.</p>:<div className="sl-stack"><p className="sl-help">Choose the tenses you have studied. Existing verb conjugations are preserved; changing a preference does not generate forms or assign mastery.</p>{['Present','Past','Future','Other'].map(group=>{const options=subject.tenseOptions.filter(t=>t.group===group);return options.length>0&&<fieldset className="sl-fieldset sl-stack" key={group}><legend>{group}</legend>{options.map(t=><Checkbox key={t.id} label={t.label} checked={subject.learnedTenses?.includes(t.id)??false} disabled={!save||busy} onChange={v=>void changeTense(t.id,v)}/>)}</fieldset>;})}{subject.learnedTenses.some(id=>!subject.tenseOptions.some(t=>t.id===id))&&<p className="sl-help">Additional saved tense IDs are retained without editing them here.</p>}</div>}</details>}
   {!practice&&<><TextInput label="Search wordbank" type="search" value={query} disabled={busy} onChange={e=>{setQuery(e.target.value);setSemantic(null);}} onClear={()=>{setQuery('');setSemantic(null);}}/>
   {request&&kind!=='synonyms'&&<div className="sl-row"><Button variant="outline" disabled={busy||!query.trim()||!!editing||!!proposal} onClick={findMeaning}>Search by meaning with AI</Button>{semantic&&<Button variant="outline" onClick={()=>setSemantic(null)}>Show text matches</Button>}</div>}
   {semantic&&<p role="status">{semantic.note||'Semantic search results.'} Checked {semantic.checked} of {semantic.total} saved entries{semantic.checked<semantic.total?' (bounded candidate shortlist)':''}.</p>}
   <SelectField label="Sort wordbank" options={[{id:'front',label:'Term'},{id:'back',label:'Meaning'}]} value={sort} onChange={setSort}/></>}
   <div className="sl-row">
    {save&&subject.language&&!editing&&!practice&&!proposal&&<Button disabled={busy} onClick={()=>{setEditing({front:'',back:''});setMessage('');}}>Add {kind==='vocab'?'phrase':kind==='verb'?'verb':'synonym entry'}</Button>}
    {!editing&&!proposal&&(filtered.length>0||practice)&&<Button variant="outline" disabled={busy} onClick={()=>setPractice(v=>!v)}>{practice?'Show saved entries':'Practise saved entries'}</Button>}
   </div>
   {kind==='vocab'&&request&&save&&!editing&&!practice&&!proposal&&<VocabularyPhotoImport subjectId={subject.id} language={subject.name} request={request} save={save}/>}
   {editing&&<form className="sl-card sl-stack" onSubmit={submit}>
    <h4>{editing.id?'Edit entry':'New entry'}</h4>
    <TextInput label={kind==='vocab'?'Phrase':kind==='verb'?'Infinitive':'Word'} value={editing.front} maxLength={kind==='vocab'?500:160} required readOnly={kind==='verb'&&!!editing.id} disabled={busy} onChange={e=>setEditing({...editing,front:e.target.value})}/>
    <TextArea label={kind==='synonyms'?'Synonyms (one per line or separated by commas)':'English meaning'} value={editing.back} maxLength={kind==='synonyms'?8500:500} required disabled={busy} onChange={e=>setEditing({...editing,back:e.target.value})}/>
    {request&&kind!=='synonyms'&&!editing.id&&<Button type="button" variant="outline" disabled={busy||(!editing.front.trim()===!editing.back.trim())} onClick={lookup}>Look up missing translation</Button>}
    <div className="sl-row"><Button type="submit" disabled={busy||!editing.front.trim()||!editing.back.trim()}>Save wordbank entry</Button><Button variant="outline" disabled={busy} onClick={()=>setEditing(null)}>Cancel</Button></div>
   </form>}
   {alternatives&&<section className="sl-card sl-stack" aria-label="Suggested alternatives"><h4>Alternatives to {alternatives.original}</h4><p>Review the suggested meaning before adding an entry. Nothing is saved automatically.</p>{alternatives.items.map((item,i)=><div className="sl-row" key={i}><div className="sl-grow"><strong>{item.front}</strong><p>{item.back}</p></div><Button variant="outline" disabled={busy||!!proposal||!!editing} onClick={()=>{setEditing(item);setAlternatives(null);setMessage('Review the suggested entry before saving.');}}>Use as new entry</Button></div>)}<Button variant="outline" onClick={()=>setAlternatives(null)}>Dismiss suggestions</Button></section>}
   {practice?<Recall key={kind+JSON.stringify(filtered.map(e=>e.id))} entries={filtered}/>:<div className="sl-stack">
    {filtered.map(e=><div key={e.id} className="sl-card sl-stack">
     <strong>{e.front}</strong><span>{e.back}</span>
     {kind==='verb'&&subject.verbs.find(v=>v.id===e.id)?.tenses.map(t=><details key={t.id} className="sl-disclosure"><summary>{t.id}</summary>{t.note&&<p>{t.note}</p>}<dl>{t.forms.map((f,i)=><div key={i}><dt>{f.pronoun}</dt><dd>{f.form}</dd></div>)}</dl></details>)}
     {request&&kind!=='synonyms'&&!editing&&!proposal&&<Button variant="outline" disabled={busy} onClick={()=>suggest(e)}>Suggest alternatives to {e.front}</Button>}
     {save&&subject.language&&kind==='verb'&&!editing&&!proposal&&subject.learnedTenses?.some(id=>subject.tenseOptions.some(t=>t.id===id)&&!subject.verbs.find(v=>v.id===e.id)?.tenses.some(t=>t.id===id))&&<Button variant="outline" disabled={busy} onClick={()=>void generate(e.id)}>Generate missing conjugations for {e.front}</Button>}
     {save&&subject.language&&!editing&&!proposal&&<div className="sl-row"><Button size="sm" variant="outline" disabled={busy} onClick={()=>{setEditing({id:e.id,front:e.front,back:kind==='synonyms'?subject.synonyms.find(s=>s.id===e.id)?.synonyms.join('\n')??'':e.back});setMessage('');}}>Edit {e.front}</Button><Button size="sm" variant="danger" disabled={busy} aria-label={'Delete '+e.front} onClick={()=>void remove(e)}>Delete</Button></div>}
    </div>)}
    {!filtered.length&&<p className="sl-help">No matching saved entries.</p>}
   </div>}
  </Tabs>
 </div>;
}
