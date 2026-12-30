import {useEffect,useRef,useState,type FormEvent,type KeyboardEvent} from 'react';
import {Button,Checkbox,SelectField,TextArea,TextInput} from '../../ui/controls';
import {NativeButton} from '../../ui/native-controls';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {type SaveAccountChange} from '../flashcards/AccountFlashcardEditor';
import {readCardFields} from '../flashcards/structured-card-editor.ts';
import type {FlashcardCommand} from '../flashcards/flashcard-commands.ts';
import {readClassCoverage,deckCoverageStamp,coverageAllowsDeck} from './class-coverage.ts';
import {applyGuidedFlashcardCommand,confirmGuidedDeckScope,guidedEditorDecks,type GuidedEditorScope} from './guided-editor-scope.ts';
import './question.css';

type Draft={front:string;back:string;cardId:string};
const blank:Draft={front:'',back:'',cardId:''};

/** The unsaved card stays in this tab, so a reload or a resumed session keeps it. */
function useCardDraft(key:string){
 const [draft,setDraft]=useState<Draft>(()=>{
  try{const value:unknown=JSON.parse(sessionStorage.getItem(key)??'null');
   return isRecord(value)&&typeof value.front==='string'&&typeof value.back==='string'&&typeof value.cardId==='string'?{front:value.front.slice(0,2000),back:value.back.slice(0,20000),cardId:value.cardId}:blank;
  }catch{return blank;}
 });
 useEffect(()=>{try{if(draft.front||draft.back)sessionStorage.setItem(key,JSON.stringify(draft));else sessionStorage.removeItem(key);}catch{/* Storage is a convenience only. */}},[key,draft]);
 return [draft,setDraft] as const;
}

function CoverSections({snapshot,revision,scope,save,deckId,cardCount}:{snapshot:LegacyStudySnapshot;revision:string;scope:GuidedEditorScope;save:SaveAccountChange;deckId:string;cardCount:number}){
 const coverage=readClassCoverage(snapshot),deck=guidedEditorDecks(snapshot,scope).find(d=>d.raw.id===deckId);
 const chapters=coverage?.chapters.filter(c=>c.subjectId===scope.subjectId&&(scope.kind!=='flashcard-create'||c.id===scope.chapterId))??[];
 const prior=coverage?.links.find(l=>l.deckId===deckId);
 const preset=(id:string)=>[...new Set([...(prior?.chapterId===id?prior.sectionIds:[]),...(scope.kind==='flashcard-create'&&scope.sectionId?[scope.sectionId]:[])])];
 const [chapterId,setChapterId]=useState(scope.chapterId??prior?.chapterId??chapters[0]?.id??'');
 const chapter=chapters.find(c=>c.id===chapterId),stamp=deckCoverageStamp(deck?.raw);
 const [selected,setSelected]=useState<string[]>(()=>preset(chapterId));
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 if(!deck||!stamp||!chapters.length)return null;
 const confirmed=coverageAllowsDeck(coverage,scope.subjectId,deckId,stamp)&&coverage?.links.some(l=>l.deckId===deckId&&l.stamp===stamp);
 const valid=!!chapter&&selected.length>0&&selected.every(id=>chapter.sections.some(s=>s.id===id));
 async function confirm(){
  if(!stamp||!valid||busy)return;
  setBusy(true);setMessage('');
  try{const ok=await save(revision,current=>confirmGuidedDeckScope(current,scope,{deckId,chapterId,sectionIds:selected,stamp,reviewed:true}));
   if(!ok)setMessage('Not saved. Check the deck and try again.');
  }catch{setMessage('Not saved. Check the deck and try again.');}finally{setBusy(false);}
 }
 return <div className="card-cover">
  <h5>Which sections do these cards cover?</h5>
  <p className="sl-help">The deck is only tested automatically once every section it covers is marked as covered in class.</p>
  {chapters.length>1&&<SelectField label="Chapter" value={chapterId} options={chapters.map(c=>({id:c.id,label:c.title}))} disabled={busy} onChange={id=>{setChapterId(id);setSelected(preset(id));}}/>}
  <div className="card-sections">{chapter?.sections.map(s=><Checkbox key={s.id} label={s.title+(s.status==='covered'?'':s.status==='unseen'?' · not taught yet':' · in progress')} checked={selected.includes(s.id)} disabled={busy} onChange={on=>setSelected(old=>on?[...new Set([...old,s.id])]:old.filter(id=>id!==s.id))}/>)}</div>
  {confirmed?<p className="card-confirmed" role="status">✓ Sections confirmed for these {cardCount} card{cardCount===1?'':'s'}.</p>:<Button variant="outline" disabled={busy||!valid} onClick={()=>void confirm()}>I checked every card. Confirm sections</Button>}
  {message&&<p role="alert">{message}</p>}
 </div>;
}

export function CardWriter({snapshot,revision,scope,save,owner,brand,suggestedName}:{snapshot:LegacyStudySnapshot;revision:string;scope:GuidedEditorScope;save:SaveAccountChange;owner:string;brand?:'lc'|'jc'|undefined;suggestedName:string}){
 const decks=guidedEditorDecks(snapshot,scope);
 const [choice,setChoice]=useState<string|null>(scope.deckId??null),[name,setName]=useState(suggestedName);
 const topicOf=(deck:(typeof decks)[number])=>typeof deck.raw.topic==='string'?deck.raw.topic:'Untitled deck';
 // Until a deck is picked, keep writing into the one named after this section.
 const deck=choice==='new'?undefined:decks.find(d=>choice?d.raw.id===choice:topicOf(d).trim().toLowerCase()===name.trim().toLowerCase());
 const deckId=deck?String(deck.raw.id):'';
 const [draft,setDraft]=useCardDraft(['studylc-card-draft-v1',owner,brand??'hub',scope.subjectId,scope.sectionId??scope.deckId??''].join(':'));
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[added,setAdded]=useState(0);
 const front=useRef<HTMLTextAreaElement>(null);
 const cards=deck?.cards.flatMap(card=>card.status==='identified'?[{raw:card.raw,fields:readCardFields(card.raw)}]:[])??[];
 const editing=draft.cardId?cards.find(c=>c.raw.id===draft.cardId):undefined;
 const ready=!!draft.front.trim()&&!!draft.back.trim()&&(!!deck||!!name.trim());
 async function submit(event?:FormEvent){
  event?.preventDefault();
  if(!ready||busy)return;
  const previous=editing?.fields;
  const command:FlashcardCommand=!deck?{kind:'create-deck',topic:name.trim(),subjectId:scope.subjectId,front:draft.front,back:draft.back}
   :{kind:'save-card',deckId,front:draft.front,back:draft.back,...(editing&&previous?{cardId:String(editing.raw.id),fields:{...previous,front:draft.front,back:draft.back}}:{})};
  const check=applyGuidedFlashcardCommand(snapshot,scope,command);
  if('error' in check){setMessage(String(check.error));return;}
  setBusy(true);setMessage('');
  try{
   if(await save(revision,current=>applyGuidedFlashcardCommand(current,scope,command))){
    setDraft(blank);if(!editing)setAdded(n=>n+1);
    if(!deck)setChoice(null);
    front.current?.focus();
   }else setMessage('Not saved. Your words are still here.');
  }catch{setMessage('Not saved. Your words are still here.');}
  finally{setBusy(false);}
 }
 const shortcut=(event:KeyboardEvent)=>{if(event.key==='Enter'&&(event.metaKey||event.ctrlKey)){event.preventDefault();void submit();}};
 return <div className="card-writer">
  {scope.kind==='flashcard-create'&&<div className="card-decks" role="group" aria-label="Deck">
   {decks.map(d=><NativeButton unstyled type="button" key={String(d.raw.id)} aria-pressed={d.raw.id===deckId} disabled={busy} onClick={()=>{setChoice(String(d.raw.id));setDraft(old=>({...old,cardId:''}));setMessage('');}}>{topicOf(d)}</NativeButton>)}
   <NativeButton unstyled type="button" aria-pressed={!deck} disabled={busy} onClick={()=>{setChoice('new');setDraft(old=>({...old,cardId:''}));if(decks.some(d=>topicOf(d).trim().toLowerCase()===name.trim().toLowerCase()))setName('');setMessage('');}}>+ New deck</NativeButton>
  </div>}
  {!deck&&<TextInput label="New deck name" value={name} maxLength={120} disabled={busy} onChange={e=>{setName(e.target.value);setChoice('new');}}/>}
  <form className="card-form" onSubmit={e=>void submit(e)}>
   <div className="card-faces">
    <TextArea label="Question" inputRef={front} rows={4} maxLength={2000} value={draft.front} disabled={busy} placeholder="One clear question" onKeyDown={shortcut} onChange={e=>setDraft(old=>({...old,front:e.target.value}))}/>
    <TextArea label="Answer" rows={4} maxLength={20000} value={draft.back} disabled={busy} placeholder="The short answer you want to remember" onKeyDown={shortcut} onChange={e=>setDraft(old=>({...old,back:e.target.value}))}/>
   </div>
   <div className="card-actions">
    <Button type="submit" disabled={!ready||busy}>{editing?'Save changes':'Add card'}</Button>
    {editing&&<Button variant="ghost" disabled={busy} onClick={()=>setDraft(blank)}>Cancel edit</Button>}
    <span className="sl-help" role="status">{added>0?added+' card'+(added===1?'':'s')+' added this session':'Ctrl or ⌘ + Enter adds the card'}</span>
   </div>
   {message&&<p role="alert">{message}</p>}
  </form>
  {cards.length>0&&<div className="card-list">
   <h5>{cards.length} card{cards.length===1?'':'s'} in this deck</h5>
   <ol>{cards.map(({raw,fields})=><li key={String(raw.id)} className={draft.cardId===raw.id?'editing':undefined}>
    <span><strong>{String(raw.front??fields?.front??'Card')}</strong><small>{fields?.format==='term'?fields.back:'Edit under More options'}</small></span>
    {fields?.format==='term'&&<Button variant="ghost" size="sm" disabled={busy} aria-label={'Edit '+fields.front} onClick={()=>{setDraft({front:fields.front,back:fields.back,cardId:String(raw.id)});front.current?.focus();}}>Edit</Button>}
   </li>)}</ol>
  </div>}
  {deck&&cards.length>0&&<CoverSections key={JSON.stringify([deckId,deckCoverageStamp(deck.raw)])} snapshot={snapshot} revision={revision} scope={scope} save={save} deckId={deckId} cardCount={cards.length}/>}
 </div>;
}
