import { useContext, useMemo, type CSSProperties } from 'react';
import { NativeButton, NativeInput } from '../../ui/native-controls';
import {ParityContext} from '../../parity/presentation';
import {isRecord,type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import type { StudyDeck } from '../flashcards/backup-decks.ts';
import type { ReviewSummary } from '../flashcards/review-summary.ts';
import { mobileDeckLibrary } from './mobile-library-model.ts';

type Props={
 snapshot:LegacyStudySnapshot;
 decks:readonly StudyDeck[];
 search:string;
 onSearch:(search:string)=>void;
 subjectId:string;
 onSubjectChange:(subjectId:string)=>void;
 onOpen:(deckId:string)=>void;
 dueOnly:boolean;
 summary:ReviewSummary;
};

/** Mobile presentation only: controlled search/scope, shared read projection,
 * shared review evidence and existing deck-open callback. No new data store.
 */
export function MobileDeckLibrary({snapshot,decks,search,onSearch,subjectId,onSubjectChange,onOpen,dueOnly,summary}:Props){
 const parity=!!useContext(ParityContext);
 const evidence=useMemo(()=>new Map(summary.status==='ready'?summary.decks.map(row=>[row.deckId,row] as const):[]),[summary]);
 const dueIds=useMemo(()=>dueOnly&&summary.status==='ready'?new Set(summary.decks.filter(row=>row.due>0).map(row=>row.deckId)):undefined,[dueOnly,summary]);
 const library=useMemo(()=>mobileDeckLibrary(snapshot,decks,{subjectId,search,...(dueIds?{dueIds}:{})}),[snapshot,decks,subjectId,search,dueIds]);
 const subjectColor=(id:string|undefined)=>{const subject=(Array.isArray(snapshot.subjects)?snapshot.subjects:[]).find(row=>isRecord(row)&&row.id===id);return isRecord(subject)&&typeof subject.color==='string'&&/^#[0-9a-f]{6}$/i.test(subject.color)?subject.color:'var(--primary)';};
 const renderDecks=(rows:readonly StudyDeck[])=>parity?<div className="fc-deck-grid">{rows.map(deck=>{const review=evidence.get(deck.id);const progress=deck.cards.length?Math.min(100,Math.round((review?.reviewedCards??0)/deck.cards.length*100)):0;return <NativeButton key={deck.id} type="button" className="fc-deck" aria-label={deck.topic+(deck.subject?' · '+deck.subject:'')} style={{'--subject':subjectColor(deck.subjectId)} as CSSProperties} onClick={()=>onOpen(deck.id)}><strong>{deck.topic}</strong><span className="meta">{deck.subject||'No subject'} · {deck.cards.length} {deck.cards.length===1?'card':'cards'}</span><span className="fc-deck-foot"><span className="fc-mini" aria-hidden="true"><i style={{width:progress+'%'}}/></span><span className="meta">{progress}% reviewed{review?.due?' · '+review.due+' to review':''}</span></span></NativeButton>;})}</div>:<ul className="flashcard-decks mobile-deck-list">
  {rows.map(deck=>{
   const due=evidence.get(deck.id)?.due??0;
   return <li key={deck.id}>
    <NativeButton type="button" onClick={()=>onOpen(deck.id)}>{deck.topic}{deck.subject&&' · '+deck.subject}</NativeButton>
    <span>{deck.cards.length} {deck.cards.length===1?'card':'cards'}{due>0?' · '+due+' to review':''}</span>
   </li>;
  })}
 </ul>;
 return <section className={'sl-stack mobile-deck-library'+(parity?' fc-wrap':'')} aria-label={parity?"Flashcard decks":"Mobile flashcard decks"}>
  {decks.length>0&&<>
   <label>Search decks<NativeInput type="search" autoComplete="off" placeholder="Search decks and cards…" value={search} onChange={event=>onSearch(event.currentTarget.value)}/></label>
   {library.subjects.length>0&&<div className={parity?'fc-chips':'mobile-subject-chips'} role="group" aria-label="Filter decks by subject">
    <NativeButton type="button" className={parity?'fc-chip'+(!library.subjectId?' active':''):undefined} aria-pressed={!library.subjectId} onClick={()=>onSubjectChange('')}>{parity?'All':'All subjects'}</NativeButton>
    {library.subjects.map(subject=><NativeButton type="button" key={subject.id} className={parity?'fc-chip'+(library.subjectId===subject.id?' active':''):undefined} aria-pressed={library.subjectId===subject.id} onClick={()=>onSubjectChange(subject.id)}>{subject.name}</NativeButton>)}
   </div>}
  </>}
  {library.folders.map(folder=><section className="sl-card mobile-deck-folder" key={folder.id} aria-label={'Folder: '+folder.name}>
   <h4>{folder.name}{!library.subjectId&&library.subjects.find(subject=>subject.id===folder.subjectId)?' · '+library.subjects.find(subject=>subject.id===folder.subjectId)?.name:''}</h4>
   {folder.decks.length?renderDecks(folder.decks):<p>No readable decks in this folder.</p>}
  </section>)}
  {library.ungrouped.length>0&&<>
   {library.folders.length>0&&<h4>Ungrouped</h4>}
   {renderDecks(library.ungrouped)}
  </>}
  {!library.count&&<p>{decks.length?'No matching decks.':'This backup has no decks available to study.'}</p>}
 </section>;
}
