import {useState} from 'react';
import {Button,Checkbox,SelectField} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {AccountFlashcardEditor,type SaveAccountChange} from '../flashcards/AccountFlashcardEditor';
import {readClassCoverage,deckCoverageStamp,coverageAllowsDeck} from './class-coverage.ts';
import {guidedEditorAllowed,guidedEditorDecks,confirmGuidedDeckScope,type GuidedEditorScope} from './guided-editor-scope.ts';

function ConfirmScope({snapshot,scope,revision,save,deckId}:{snapshot:LegacyStudySnapshot;scope:GuidedEditorScope;revision:string;save:SaveAccountChange;deckId:string}){
 const coverage=readClassCoverage(snapshot),deck=guidedEditorDecks(snapshot,scope).find(d=>d.raw.id===deckId);
 const chapters=coverage?.chapters.filter(c=>c.subjectId===scope.subjectId&&(scope.kind!=='flashcard-create'||c.id===scope.chapterId))??[];
 const prior=coverage?.links.find(l=>l.deckId===deckId);
 const [chapterId,setChapterId]=useState(scope.chapterId??prior?.chapterId??chapters[0]?.id??'');
 const chapter=chapters.find(c=>c.id===chapterId),stamp=deckCoverageStamp(deck?.raw);
 const [selected,setSelected]=useState<string[]>(prior?.chapterId===chapterId?prior.sectionIds:scope.kind==='flashcard-create'&&scope.sectionId?[scope.sectionId]:[]);
 const [reviewed,setReviewed]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 if(!deck||!stamp||!chapters.length)return <p className="sl-help">No confirmable chapter mapping is available. You can still use the full manual flashcard editor.</p>;
 const confirmed=coverageAllowsDeck(coverage,scope.subjectId,deckId,stamp)&&coverage?.links.some(l=>l.deckId===deckId&&l.stamp===stamp);
 async function confirm(){
  if(!stamp||!chapter||!reviewed||busy)return;
  setBusy(true);setMessage('');
  try{const ok=await save(revision,current=>confirmGuidedDeckScope(current,scope,{deckId,chapterId,sectionIds:selected,stamp,reviewed:true}));
   setMessage(ok?'Current deck scope confirmed. Testing requires every selected section to be covered.':'Scope save not confirmed. Check the current deck and account.');if(ok)setReviewed(false);
  }catch{setMessage('Scope save not confirmed.');}finally{setBusy(false);}
 }
 return <div className="sl-card sl-stack">
  <h5>Confirm the entire deck’s current scope</h5>
  {confirmed&&<p role="status">This version has a confirmed, covered scope.</p>}
  <p>Check every card, not just the one you added or edited. Select all represented sections. This will not change what has been taught.</p>
  <SelectField label="Chapter" value={chapterId} options={chapters.map(c=>({id:c.id,label:c.title}))} disabled={busy} onChange={v=>{setChapterId(v);setSelected(scope.kind==='flashcard-create'&&scope.sectionId?[scope.sectionId]:[]);setReviewed(false);}}/>
  {chapter?.sections.map(s=><Checkbox key={s.id} label={s.title+' · '+s.status} checked={selected.includes(s.id)} disabled={busy} onChange={checked=>{setSelected(old=>checked?[...new Set([...old,s.id])]:old.filter(id=>id!==s.id));setReviewed(false);}}/>)}
  <Checkbox label="I checked the entire current deck and selected every section it represents" checked={reviewed} disabled={busy} onChange={setReviewed}/>
  <Button disabled={busy||!reviewed||!chapter||!selected.length||selected.some(id=>!chapter.sections.some(s=>s.id===id))} onClick={()=>void confirm()}>Confirm current deck scope</Button>
  {message&&<p role="status">{message}</p>}
 </div>;
}
export function GuidedFlashcardActivity({snapshot,revision,scope,save,owner,brand}:{snapshot:LegacyStudySnapshot;revision:string;scope:GuidedEditorScope;save:SaveAccountChange;owner:string;brand?:'lc'|'jc'}){
 const [confirmDeck,setConfirmDeck]=useState(scope.deckId??'');
 const decks=guidedEditorDecks(snapshot,scope),coverage=readClassCoverage(snapshot);
 const section=coverage?.chapters.find(c=>c.id===scope.chapterId)?.sections.find(s=>s.id===scope.sectionId);
 if(!guidedEditorAllowed(snapshot,scope))return <p role="status">This chapter or private deck is no longer available for guided editing. Review class progress or use the full editor.</p>;
 const target=decks.find(d=>d.raw.id===confirmDeck),stamp=deckCoverageStamp(target?.raw);
 return <section className="sl-card sl-stack" aria-label="Flashcard editing within Study Mode">
  <p>{scope.kind==='flashcard-create'?'Build your own cards from the taught material, using the existing editor.':'Review and improve the existing cards only when needed. You do not need to create a replacement deck.'}</p>
  <AccountFlashcardEditor snapshot={snapshot} revision={revision} save={save} guidedScope={scope} guidedTopic={section?.title.slice(0,120)} draftOwner={owner} {...(brand?{draftBrand:brand}:{})}/>
  {decks.length>0&&<><SelectField label="Deck to confirm after editing" value={confirmDeck} options={[{id:'',label:'Choose the deck'},...decks.map(d=>({id:d.raw.id,label:String(d.raw.topic??'Untitled deck')}))]} onChange={setConfirmDeck}/>
  {target&&<ConfirmScope key={JSON.stringify([confirmDeck,stamp,coverage?.chapters,coverage?.links.find(l=>l.deckId===confirmDeck)])} snapshot={snapshot} scope={scope} revision={revision} save={save} deckId={confirmDeck}/>}</>}
  <p className="sl-help">An edited deck must be confirmed again before automatic testing. Save any open card form before finishing this activity; recognised account drafts can be recovered in the full editor.</p>
 </section>;
}
