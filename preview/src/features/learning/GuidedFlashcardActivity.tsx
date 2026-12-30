import {useState} from 'react';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {type SaveAccountChange} from '../flashcards/AccountFlashcardEditor';
import {GuidedAccountFlashcardEditor as AccountFlashcardEditor} from '../flashcards/GuidedAccountFlashcardEditor';
import {readClassCoverage} from './class-coverage.ts';
import {guidedEditorAllowed,guidedEditorDecks,type GuidedEditorScope} from './guided-editor-scope.ts';
import {CardWriter} from './CardWriter';

export function GuidedFlashcardActivity({snapshot,revision,scope,save,owner,brand}:{snapshot:LegacyStudySnapshot;revision:string;scope:GuidedEditorScope;save:SaveAccountChange;owner:string;brand?:'lc'|'jc'}){
 const [more,setMore]=useState(false);
 const coverage=readClassCoverage(snapshot);
 const section=coverage?.chapters.find(c=>c.id===scope.chapterId)?.sections.find(s=>s.id===scope.sectionId);
 if(!guidedEditorAllowed(snapshot,scope))return <p role="status">This chapter or private deck is no longer available for guided editing. Review class progress or use the full editor.</p>;
 const audited=scope.kind==='flashcard-audit'?guidedEditorDecks(snapshot,scope).find(d=>d.raw.id===scope.deckId):undefined;
 const suggested=(section?.title??(isRecord(audited?.raw)&&typeof audited.raw.topic==='string'?audited.raw.topic:'')).slice(0,120);
 return <section className="sl-stack" aria-label="Flashcard editing within Study Mode">
  <p className="sl-help">{scope.kind==='flashcard-create'?'One question per card. Keep answers short enough to check at a glance.':'Fix any unclear or missing cards, then confirm the sections this deck covers.'}</p>
  <CardWriter key={JSON.stringify(scope)} snapshot={snapshot} revision={revision} save={save} scope={scope} owner={owner} brand={brand} suggestedName={suggested}/>
  <details className="sl-disclosure" onToggle={e=>{if(e.currentTarget.open)setMore(true);}}><summary>More options: lists, timelines, pictures, importing</summary>
   {more&&<AccountFlashcardEditor snapshot={snapshot} revision={revision} save={save} guidedScope={scope} guidedTopic={section?.title.slice(0,120)} draftOwner={owner} {...(brand?{draftBrand:brand}:{})}/>}
  </details>
 </section>;
}
