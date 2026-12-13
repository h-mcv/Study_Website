import {useState,type FormEvent} from 'react';
import type {createStudyAiJson} from '../../data/study-ai-json';
import {BookOutlineLibrary} from './BookOutlineLibrary';
import {ChapterOutlineAssistant} from './ChapterOutlineAssistant';
import {Button,Checkbox,SelectField,TextInput,TextArea} from '../../ui/controls';
import {type PlannerData} from '../planner/planner-model';
import {type SavePlanner} from '../planner/PlannerWorkspace';
import {type ReviewSummary} from '../flashcards/review-summary';
import {suggestDeckSection,type ClassCoverageCommand,type CoverageStatus} from './class-coverage';

const statuses=[{id:'unseen',label:'Not covered'},{id:'in-progress',label:'Partly covered'},{id:'covered',label:'Covered in class'}];
export function ClassCoverageEditor({data,review,save,request}:{data:PlannerData;request?:ReturnType<typeof createStudyAiJson>|undefined;review:ReviewSummary|undefined;save:SavePlanner|undefined}){
 const [subject,setSubject]=useState(''),[book,setBook]=useState(''),[edition,setEdition]=useState(''),[title,setTitle]=useState(''),[sections,setSections]=useState('');
 const [chapterId,setChapterId]=useState(''),[deckId,setDeckId]=useState(''),[selected,setSelected]=useState<string[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [selectedStamp,setSelectedStamp]=useState<string|null>(null),[scopeReviewed,setScopeReviewed]=useState(false),[suggestionMessage,setSuggestionMessage]=useState('');
 const [frontier,setFrontier]=useState<Record<string,string>>({}),[split,setSplit]=useState<{chapterId:string;sectionId:string}|null>(null),[parts,setParts]=useState('');
 const [tagEditor,setTagEditor]=useState<{chapterId:string;sectionId:string}|null>(null),[tags,setTags]=useState(''),[tagsReviewed,setTagsReviewed]=useState(false);
 const [dependencySubject,setDependencySubject]=useState(''),[before,setBefore]=useState(''),[after,setAfter]=useState(''),[dependencyReviewed,setDependencyReviewed]=useState(false);
 const coverage=data.learningCoverage;
 const chapters=coverage?.chapters??[];
 const chapter=chapters.find(c=>c.id===chapterId);
 const sectionOptions=chapters.filter(c=>c.subjectId===dependencySubject).flatMap(c=>c.sections.map(s=>({id:s.id,label:c.title+' · '+s.title})));
 const sectionLabels=new Map(chapters.flatMap(c=>c.sections.map(s=>[s.id,c.title+' · '+s.title] as const)));
 const decks=review?.status==='ready'?review.decks.filter(d=>d.planning?.subjectId===chapter?.subjectId):[];
 const currentDeck=decks.find(d=>d.deckId===deckId);
 const matchingDecks=review?.status==='ready'?review.decks.flatMap(d=>{
  if(!d.planning?.subjectId||!d.coverageStamp||coverage?.links.some(l=>l.deckId===d.deckId&&l.stamp===d.coverageStamp))return [];
  const suggestion=suggestDeckSection(coverage,d.planning.subjectId,d.topic);
  return suggestion?[{deck:d,suggestion}]:[];
 }):[];
 function selectScopeDeck(id:string,chapterKey:string){
  const row=review?.status==='ready'?review.decks.find(d=>d.deckId===id):undefined;
  const link=coverage?.links.find(l=>l.deckId===id&&l.chapterId===chapterKey);
  setDeckId(id);setSelected(link?.sectionIds??[]);setSelectedStamp(row?.coverageStamp??null);setScopeReviewed(false);setSuggestionMessage('');
 }

 async function commit(command:ClassCoverageCommand){
  if(!save||busy)return false;
  setBusy(true);setMessage('');
  try{const ok=await save(command);if(!ok)setMessage('Change was not confirmed saved. Review the planner status.');return ok;}
  catch{setMessage('Change was not confirmed saved.');return false;}finally{setBusy(false);}
 }
 async function add(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(await commit({kind:'add-learning-chapter',subjectId:subject,book,edition,title,sections:sections.split('\n').map(s=>s.trim()).filter(Boolean)})){setTitle('');setSections('');}
 }
 return <section className="sl-card sl-stack" aria-label="What we covered in class">
  <h4>What we covered in class</h4>
  <p>Track chapters and smaller sections in the edition you actually use. Mark only what has been taught. A partly covered section does not authorise testing the rest of it.</p>
  {coverage===null?<p role="status">Saved chapter progress needs recovery.</p>:<>
   {chapters.map(c=><details key={c.id} className="sl-disclosure"><summary>{data.subjects.find(s=>s.id===c.subjectId)?.name??'Previous subject'} · {c.title} · {c.sections.filter(s=>s.status==='covered').length}/{c.sections.length} covered</summary>
    <p>{c.book}{c.edition?' · '+c.edition:''}</p>
    {save&&<><SelectField label={'Current or last completed section of '+c.title} options={[{id:'',label:'Choose a section'},...c.sections.map(s=>({id:s.id,label:s.title}))]} value={frontier[c.id]??''} onChange={v=>setFrontier(old=>({...old,[c.id]:v}))}/><div className="sl-row"><Button variant="outline" disabled={busy||!frontier[c.id]} onClick={()=>{if(window.confirm('Confirm every earlier section is covered, this section is partly covered and later sections are unseen?'))void commit({kind:'set-learning-frontier',chapterId:c.id,sectionId:frontier[c.id]!,complete:false});}}>Currently learning this section</Button><Button variant="outline" disabled={busy||!frontier[c.id]} onClick={()=>{if(window.confirm('Confirm every section through this point is covered and later sections are unseen?'))void commit({kind:'set-learning-frontier',chapterId:c.id,sectionId:frontier[c.id]!,complete:true});}}>Covered through this section</Button></div></>}
    {c.sections.map(s=><div key={s.id} className="sl-row"><span>{s.title}{!!s.topicTags?.length&&<small> · {s.topicTags.join(', ')}</small>}</span><SelectField label={'Class progress for '+s.title} options={statuses} value={s.status} disabled={!save||busy} onChange={v=>{if(statuses.some(option=>option.id===v))void commit({kind:'set-learning-section',chapterId:c.id,sectionId:s.id,status:v as CoverageStatus});}}/>{save&&<Button variant="outline" size="sm" disabled={busy} onClick={()=>{setSplit({chapterId:c.id,sectionId:s.id});setParts('');}}>Split section</Button>}{save&&<Button variant="outline" size="sm" disabled={busy} onClick={()=>{setTagEditor({chapterId:c.id,sectionId:s.id});setTags((s.topicTags??[]).join('\n'));setTagsReviewed(false);}}>Edit topic labels</Button>}</div>)}
    {tagEditor?.chapterId===c.id&&<div className="sl-card sl-stack"><h5>Topic labels for {c.sections.find(s=>s.id===tagEditor.sectionId)?.title}</h5><p className="sl-help">Add exact alternative topic names or concepts actually represented in this section, one per line. These are reusable question-search suggestions, not official curriculum outcomes or confirmation that the material is covered. Leave empty to remove labels.</p><TextArea label="Reviewed topic labels, one per line" rows={4} maxLength={3400} value={tags} onChange={e=>{setTags(e.target.value);setTagsReviewed(false);}}/><Checkbox label="I checked these labels against this section" checked={tagsReviewed} onChange={setTagsReviewed}/><div className="sl-row"><Button disabled={busy||!tagsReviewed} onClick={()=>void commit({kind:'set-learning-topic-tags',chapterId:tagEditor.chapterId,sectionId:tagEditor.sectionId,tags:tags.split('\n').map(s=>s.trim()).filter(Boolean),reviewed:tagsReviewed}).then(ok=>{if(ok)setTagEditor(null);})}>Save reviewed topic labels</Button><Button variant="outline" onClick={()=>setTagEditor(null)}>Cancel</Button></div></div>}
    {split?.chapterId===c.id&&<div className="sl-card sl-stack"><p>Break a partly covered section into smaller headings. New headings start as unseen; existing deck confirmations, prerequisite relationships and question mappings for the replaced section need review.</p><TextArea label="Smaller sections, one per line" rows={4} value={parts} onChange={e=>setParts(e.target.value)}/><div className="sl-row"><Button disabled={busy||parts.split('\n').filter(p=>p.trim()).length<2} onClick={()=>{if(window.confirm('Replace this section and withdraw its existing scope confirmations?'))void commit({kind:'split-learning-section',chapterId:split.chapterId,sectionId:split.sectionId,sections:parts.split('\n').map(p=>p.trim()).filter(Boolean)}).then(ok=>{if(ok)setSplit(null);});}}>Split and review coverage</Button><Button variant="outline" onClick={()=>setSplit(null)}>Cancel</Button></div></div>}
   </details>)}
   {save&&chapters.length>0&&<details className="sl-disclosure"><summary>Reviewed section prerequisites ({coverage?.dependencies?.length??0})</summary><div className="sl-stack">
    <p>Link sections where one genuinely supports the other. The engine can prioritise a weak prerequisite for covered material. It never assumes that untested material is weak, or blocks practice merely because a prerequisite has not been assessed.</p>
    <SelectField label="Prerequisite subject" options={[{id:'',label:'Choose a subject'},...data.subjects.map(s=>({id:s.id,label:s.name}))]} value={dependencySubject} onChange={v=>{setDependencySubject(v);setBefore('');setAfter('');setDependencyReviewed(false);}}/>
    {dependencySubject&&<><SelectField label="Section needed first" options={[{id:'',label:'Choose a section'},...sectionOptions]} value={before} onChange={v=>{setBefore(v);setDependencyReviewed(false);}}/><SelectField label="Section that depends on it" options={[{id:'',label:'Choose a section'},...sectionOptions.filter(s=>s.id!==before)]} value={after} onChange={v=>{setAfter(v);setDependencyReviewed(false);}}/><Checkbox label="I reviewed this prerequisite relationship" checked={dependencyReviewed} onChange={setDependencyReviewed}/><Button disabled={busy||!dependencyReviewed||before===after||!sectionOptions.some(s=>s.id===before)||!sectionOptions.some(s=>s.id===after)} onClick={()=>void commit({kind:'set-section-dependency',before,after,reviewed:dependencyReviewed}).then(ok=>{if(ok){setBefore('');setAfter('');setDependencyReviewed(false);}})}>Save section prerequisite</Button></>}
    {coverage?.dependencies?.map(e=><div key={JSON.stringify([e.before,e.after])} className="sl-row"><span>{sectionLabels.get(e.before)} → {sectionLabels.get(e.after)}</span><Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Remove this prerequisite relationship?'))void commit({kind:'set-section-dependency',...e,reviewed:true,remove:true});}}>Remove prerequisite</Button></div>)}
   </div></details>}
   {save&&<BookOutlineLibrary data={data} save={save} onChooseBook={(name,version)=>{if((book||edition||title||sections)&&!window.confirm('Set the book identity for the chapter editor? Existing chapter headings will be kept.'))return;setBook(name);setEdition(version);}}/>}
   {save&&<details className="sl-disclosure"><summary>Add chapter or textbook section outline</summary><form onSubmit={add} className="sl-stack">
    <SelectField label="Subject" value={subject} options={[{id:'',label:'Choose a subject'},...data.subjects.map(s=>({id:s.id,label:s.name}))]} onChange={setSubject}/>
    <TextInput label="Book or source name" maxLength={200} required value={book} onChange={e=>setBook(e.target.value)}/>
    <TextInput label="Edition / year / ISBN (optional)" maxLength={100} value={edition} onChange={e=>setEdition(e.target.value)}/>
    <TextInput label="Chapter title or number" maxLength={200} required value={title} onChange={e=>setTitle(e.target.value)}/>
    {request&&<ChapterOutlineAssistant key={JSON.stringify([book,edition,title])} book={book} edition={edition} chapter={title} request={request} onUse={headings=>{if(!sections.trim()||window.confirm('Replace the current unsaved outline?'))setSections(headings.join('\n'));}}/>}
    <TextArea label="Section headings, one per line" rows={5} value={sections} onChange={e=>setSections(e.target.value)} placeholder={'4.1 Definitions\n4.2 Worked examples\n4.3 Applications'} maxLength={16000} required/>
    <Button type="submit" disabled={busy||!subject||!book.trim()||!title.trim()||!sections.trim()}>Add chapter outline</Button>
   </form></details>}
   {save&&chapters.length>0&&review?.status==='ready'&&<details className="sl-disclosure"><summary>Confirm which sections a flashcard deck covers</summary>
    <p className="sl-help">Choose all sections represented in the entire deck. Automatic Study Mode excludes unlinked decks for subjects with chapter tracking, and excludes linked decks until every linked section is covered. Split a mixed deck if needed. Manual flashcard access remains available.</p>
    {matchingDecks.length>0&&<div className="sl-stack"><h5>Possible matches for your existing decks</h5><p className="sl-help">Exact deck title or topic-label matches. Check every card before confirming; the title alone does not establish its complete scope.</p>{matchingDecks.slice(0,20).map(({deck,suggestion})=><div className="sl-row" key={deck.deckId}><span>{deck.topic} → {suggestion.chapterTitle} · {suggestion.sectionTitle} ({suggestion.status==='covered'?'covered':suggestion.status==='in-progress'?'partly covered':'not covered'})</span><Button variant="outline" size="sm" disabled={busy} onClick={()=>{setChapterId(suggestion.chapterId);selectScopeDeck(deck.deckId,suggestion.chapterId);setSelected([suggestion.sectionId]);setSuggestionMessage('Suggested section selected. Check the entire deck and add any other represented sections before confirming.');}}>Review suggested scope</Button></div>)}{matchingDecks.length>20&&<p className="sl-help">Showing 20 possible matches. Other decks can be linked manually.</p>}</div>}
    <SelectField label="Chapter" options={[{id:'',label:'Choose chapter'},...chapters.map(c=>({id:c.id,label:c.title+' · '+(data.subjects.find(s=>s.id===c.subjectId)?.name??'Subject')}))]} value={chapterId} onChange={v=>{setChapterId(v);selectScopeDeck('',v);}}/>
    {chapter&&<><SelectField label="Deck" options={[{id:'',label:'Choose deck'},...decks.map(d=>({id:d.deckId,label:d.topic}))]} value={deckId} onChange={v=>{selectScopeDeck(v,chapter.id);}}/>
     {deckId&&<>{chapter.sections.map(s=><Checkbox key={s.id} label={s.title} checked={selected.includes(s.id)} onChange={checked=>{setSelected(old=>checked?[...new Set([...old,s.id])]:old.filter(id=>id!==s.id));setScopeReviewed(false);}}/>)}
     {suggestionMessage&&<p role="status">{suggestionMessage}</p>}
     {selectedStamp!==currentDeck?.coverageStamp&&<p role="status">This deck changed or is unavailable. Recheck its current contents before confirming.</p>}
     {currentDeck?.coverageStamp&&selectedStamp!==currentDeck.coverageStamp&&<Button variant="outline" disabled={busy} onClick={()=>{setSelectedStamp(currentDeck.coverageStamp!);setScopeReviewed(false);}}>Review current deck version</Button>}
     <a href="/flashcards" target="_blank" rel="noreferrer">Open flashcards to check the deck contents</a>
     <Checkbox label="I checked the entire current deck and selected every section it represents" checked={scopeReviewed} disabled={busy} onChange={setScopeReviewed}/>
     <Button disabled={busy||!scopeReviewed||!selected.length||!selectedStamp||selectedStamp!==currentDeck?.coverageStamp} onClick={()=>{if(selectedStamp)void commit({kind:'link-learning-deck',deckId,chapterId,sectionIds:selected,expectedStamp:selectedStamp}).then(ok=>{if(ok){setScopeReviewed(false);setSuggestionMessage('Deck scope confirmed. Automatic review still requires every selected section to be covered.');}});}}>Confirm deck scope</Button></>}
    </>}
    {coverage?.links.map(l=><div className="sl-row" key={l.deckId}><span>{review.decks.find(d=>d.deckId===l.deckId)?.topic??'Unavailable deck'} · {chapters.find(c=>c.id===l.chapterId)?.title}</span><Button variant="outline" disabled={busy} onClick={()=>void commit({kind:'unlink-learning-deck',deckId:l.deckId})}>Remove scope link</Button></div>)}
   </details>}
  </>}
  {message&&<p role="status">{message}</p>}
  <p className="sl-help">This stores chapter headings and your progress only; no textbook content is uploaded or shared.</p>
 </section>;
}
