import { NativeButton, NativeInput, NativeSelect } from '../../ui/native-controls';
import { useEffect,useLayoutEffect,useMemo, useRef, useState } from 'react';
import {speakLocalTerm} from './card-speech';
import { useMobileCardSwipe } from '../mobile/card-swipe';
import { MobileDeckLibrary } from '../mobile/MobileDeckLibrary';
import { mobileDeckLibrary } from '../mobile/mobile-library-model.ts';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readStudyDecks, shuffleStudyCards, mixedRecallCards, type StudyCard, type StudyDeck, type MixedRecallRef } from './backup-decks.ts';
import { FlashcardTest, canTestCard } from './FlashcardTest.tsx';
import { StudyCardAnswer } from './StudyCardAnswer.tsx';
import { canStoreStudyCard } from './stored-study-question.ts';
import { ReviewOverview } from './ReviewOverview';
import { readReviewSummary } from './review-summary';
import { MusicRecording, type ReadRecording } from './MusicRecording.tsx';

import {DeckTutor} from './DeckTutor';
import {buildDeckTutorContext} from './deck-tutor';
import type {createStudyAiJson} from '../../data/study-ai-json';
import { bankSelection,bankMode,type BankMode } from './adaptive-bank.ts';

type GenerateBank=(deckIds:string[],mode:BankMode,signal:AbortSignal)=>Promise<string>;
type StartSmartReview=(deckIds:string[],mode:BankMode,subjectId:string|undefined,signal:AbortSignal)=>Promise<string>;
type StartBankReview=(deckIds:string[],mode:BankMode,subjectId?:string)=>void;
type StartSavedTest = (deck: StudyDeck, cards: StudyCard[]) => void;
type StartMixedSavedTest=(refs:MixedRecallRef[],subjectId?:string)=>void;

function FlipThrough({ cards, readRecording, mobile=false, speechEnabled=false,visible=true }: { cards: StudyCard[]; readRecording?: ReadRecording | undefined;mobile?:boolean;speechEnabled?:boolean;visible?:boolean }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = cards[index];
  const [speechStatus,setSpeechStatus]=useState('');
  const spoke=useRef(false);
  function readTerm(){
    if(!speechEnabled||!visible||flipped||card?.answer.kind!=='term'||!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance==='undefined')return false;
    const ok=speakLocalTerm(card.front,window.speechSynthesis,text=>new SpeechSynthesisUtterance(text));
    if(ok)spoke.current=true;
    return ok;
  }
  useEffect(()=>{
    setSpeechStatus('');
    if(speechEnabled&&visible&&!flipped&&card?.answer.kind==='term')readTerm();
    return ()=>{if(spoke.current){try{window.speechSynthesis.cancel();}catch{/* optional browser capability */}spoke.current=false;}};
  },[speechEnabled,visible,flipped,card?.id,card?.front]);
  const swipe=useMobileCardSwipe(mobile,direction=>move(Math.max(0,Math.min(cards.length,index+(direction==='next'?1:-1)))));

  function move(to: number) {
    setIndex(to);
    setFlipped(false);
  }

  if (!card) return (
    <div aria-live="polite">
      <p>You went through all {cards.length} cards.</p>
      <NativeButton type="button" onClick={() => move(0)}>Study again</NativeButton>
    </div>
  );
  return (
    <>
      <div className="flashcard-face" aria-live="polite" style={mobile?{touchAction:'pan-y'}:undefined} {...swipe}>
        <p>Card {index + 1} of {cards.length} · {flipped ? 'Answer' : 'Prompt'}</p>
        {flipped ? <StudyCardAnswer key={card.id} card={card} /> : <p className="card-text">{card.front}</p>}
        {card.answer.kind === 'music' && (card.answer.extract || flipped)
          && <MusicRecording key={JSON.stringify([card.id, card.answer.audioPath, !!readRecording])}
            path={card.answer.audioPath} start={card.answer.start} end={card.answer.end} {...(readRecording ? { read: readRecording } : {})} />}
      </div>
      <div className="study-actions">
        {speechEnabled&&visible&&!flipped&&card.answer.kind==='term'&&<NativeButton type="button" onClick={()=>setSpeechStatus(readTerm()?'':'No local voice is available. You can still read the term.')}>Read term aloud</NativeButton>}
        <NativeButton type="button" disabled={index === 0} onClick={() => move(index - 1)}>Previous card</NativeButton>
        <NativeButton type="button" onClick={() => setFlipped(!flipped)}>{flipped ? 'Show prompt' : 'Show answer'}</NativeButton>
        <NativeButton type="button" onClick={() => move(index + 1)}>{index === cards.length - 1 ? 'Finish deck' : 'Next card'}</NativeButton>
      </div>
      {speechStatus&&<p role="status">{speechStatus}</p>}
    </>
  );
}

function DeckStudy({ deck, close, startSavedTest, readRecording, tutorRequest,onTutorPendingChange,mobile=false,speechEnabled=false,visible=true }: {
  deck: StudyDeck; close: () => void; startSavedTest?: StartSavedTest; readRecording?: ReadRecording | undefined; tutorRequest?:ReturnType<typeof createStudyAiJson>;onTutorPendingChange?:((pending:boolean)=>void)|undefined;mobile?:boolean;speechEnabled?:boolean;visible?:boolean;
}) {
  const scopes = [{ label: 'Whole deck', sectionId: null, subId: null }, ...deck.sections.flatMap(section => [
    { label: section.name, sectionId: section.id, subId: null },
    ...section.subs.map(sub => ({ label: section.name + ' › ' + sub.name, sectionId: section.id, subId: sub.id }))
  ])].map(scope => ({ ...scope, key: JSON.stringify([scope.sectionId, scope.subId]) }));
  const [scopeKey, setScopeKey] = useState(scopes[0]!.key);
  const [orderIds, setOrderIds] = useState(() => shuffleStudyCards(deck.cards).map(card => card.id));
  const [shuffles, setShuffles] = useState(0);
  const [test, setTest] = useState(false);
  const [tutor,setTutor]=useState(false);
  const scope = scopes.find(entry => entry.key === scopeKey) ?? scopes[0]!;
  const byId = new Map(deck.cards.map(card => [card.id, card]));
  const order = deck.keepOrder ? deck.cards : [...new Set([...orderIds, ...byId.keys()])]
    .map(id => byId.get(id)).filter(card => card !== undefined);
  const cards = scope.sectionId === null ? order : order.filter(card => card.sectionId === scope.sectionId
    && (scope.subId === null || card.subId === scope.subId));
  const testable = cards.filter(card=>canTestCard(card,!!readRecording));
  const storable = startSavedTest ? cards.filter(canStoreStudyCard).slice(0, 80) : [];

  const tutorContext=buildDeckTutorContext(deck,cards);
  if(tutor&&tutorRequest)return <DeckTutor key={JSON.stringify(tutorContext)} context={tutorContext} request={tutorRequest} close={()=>setTutor(false)} onPendingChange={onTutorPendingChange}/>;
  return (
    <>
      <div className="study-actions">
        <NativeButton type="button" onClick={test ? () => setTest(false) : close}>{test ? 'Back to deck' : 'Back to decks'}</NativeButton>
      </div>
      <h3>{deck.topic}</h3>
      {test ? (
        <>
          <h4>Card-type test · {scope.label}</h4>
          <p>Practice results stay in this tab.</p>
          {testable.length < cards.length && <p>Use the original player to test the remaining cards in this selection.</p>}
          <FlashcardTest cards={testable} readRecording={readRecording} />
        </>
      ) : (
        <>
          {deck.skipped > 0 && <p>Some cards could not be read from this backup ({deck.skipped} skipped).</p>}
          <div className="study-actions">
            {scopes.length > 1 && <label>Study section
              <NativeSelect value={scope.key} onChange={event => setScopeKey(event.currentTarget.value)}>
                {scopes.map(entry => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
              </NativeSelect>
            </label>}
            {tutorRequest&&<NativeButton type="button" disabled={!tutorContext.cards.length} onClick={()=>setTutor(true)}>Ask Sparky about this deck</NativeButton>}
            <NativeButton type="button" disabled={!testable.length} onClick={() => setTest(true)}>{mobile?'Test':'Start card-type test'}</NativeButton>
            {startSavedTest && <NativeButton type="button" disabled={!storable.length}
              onClick={() => startSavedTest(deck, storable)}>Start saved test ({storable.length} {storable.length === 1 ? 'card' : 'cards'})</NativeButton>}
            {!deck.keepOrder && <NativeButton type="button" onClick={() => {
              setOrderIds(shuffleStudyCards(deck.cards).map(card => card.id));
              setShuffles(count => count + 1);
            }}>Shuffle</NativeButton>}
          </div>
          {cards.length > 0 ? <FlipThrough key={scope.key + '/' + shuffles} cards={cards} readRecording={readRecording} mobile={mobile} speechEnabled={speechEnabled} visible={visible} />
            : <p>This section has no readable cards.</p>}
        </>
      )}
    </>
  );
}

export function FlashcardStudy({ snapshot, startSavedTest, startMixedSavedTest, startBankReview, generateBank, startSmartReview, readRecording, tutorRequest,onTutorPendingChange,mobile=false,speechEnabled=false,visible=true,onStudyActiveChange }: {
  snapshot: LegacyStudySnapshot; startSavedTest?: StartSavedTest;startMixedSavedTest?:StartMixedSavedTest;startBankReview?:StartBankReview;generateBank?:GenerateBank;startSmartReview?:StartSmartReview; readRecording?: ReadRecording | undefined;tutorRequest?:ReturnType<typeof createStudyAiJson>;onTutorPendingChange?:((pending:boolean)=>void)|undefined;mobile?:boolean;speechEnabled?:boolean;visible?:boolean;onStudyActiveChange?:((active:boolean)=>void)|undefined;
}) {
  const backup = useMemo(() => readStudyDecks(snapshot), [snapshot]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mixedSubject,setMixedSubject]=useState('');
  const [reviewMode,setReviewMode]=useState<BankMode>('mixed');
  const [generating,setGenerating]=useState(false),[generationMessage,setGenerationMessage]=useState('');
  const generation=useRef<AbortController|null>(null);
  useEffect(()=>()=>generation.current?.abort(),[]);
  function cancelGeneration(){generation.current?.abort();generation.current=null;setGenerating(false);setGenerationMessage('');}
  async function runGeneration(work:(signal:AbortSignal)=>Promise<string>){
    if(generation.current)return;
    const controller=new AbortController();generation.current=controller;setGenerating(true);setGenerationMessage('');
    try{const message=await work(controller.signal);if(!controller.signal.aborted){setGenerationMessage(message);setAsOf(Date.now());}}
    catch{if(!controller.signal.aborted)setGenerationMessage('Question generation could not be completed.');}
    finally{if(generation.current===controller){generation.current=null;setGenerating(false);}}
  }
  const [mixedRound,setMixedRound]=useState<{label:string;cards:(StudyCard&{sourceLabel:string})[]}|null>(null);
  const [search, setSearch] = useState('');
  const [librarySubject,setLibrarySubject]=useState('');
  const [dueOnly,setDueOnly]=useState(false);
  const [asOf,setAsOf]=useState(()=>Date.now());
  const summary=useMemo(()=>readReviewSummary(snapshot,asOf),[snapshot,asOf]);
  const studying=visible&&backup.status==='ready'&&(mixedRound!==null||backup.decks.some(deck=>deck.id===selectedId));
  useLayoutEffect(()=>{onStudyActiveChange?.(studying);return ()=>onStudyActiveChange?.(false);},[studying,onStudyActiveChange]);
  if (backup.status === 'invalid') return <p role="status">This backup has an unreadable flashcard library.</p>;
  if (backup.status !== 'ready') return <p>This backup has no flashcard library.</p>;

  const query = search.trim().toLowerCase();
  const knownDue=new Set(summary.status==='ready'?summary.decks.filter(d=>d.due>0).map(d=>d.deckId):[]);
  const matching = backup.decks.filter(deck => (deck.topic + ' ' + deck.subject).toLowerCase().includes(query)&&(!dueOnly||summary.status!=='ready'||knownDue.has(deck.id)));
  const desktopLibrary=mobileDeckLibrary(snapshot,matching,{subjectId:'',search:''});
  const selected = backup.decks.find(deck => deck.id === selectedId);
  const subjects=new Map<string,string>();
  for(const deck of backup.decks)if(deck.subjectId&&deck.subject)subjects.set(deck.subjectId,deck.subject);
  const scopeId=subjects.has(mixedSubject)?mixedSubject:undefined;
  const scoped=scopeId?backup.decks.filter(deck=>deck.subjectId===scopeId):backup.decks;
  const scopeLabel=scopeId?subjects.get(scopeId)!:'All subjects';
  const testableCount=scoped.reduce((total,deck)=>total+deck.cards.filter(card=>canTestCard(card,!!readRecording)).length,0);
  const storableCount=scoped.reduce((total,deck)=>total+deck.cards.filter(canStoreStudyCard).length,0);
  const scopeDeckIds=scoped.map(deck=>deck.id);
  const bankCount=startBankReview?bankSelection(snapshot,{deckIds:scopeDeckIds,mode:reviewMode},asOf,80).length:0;
  if(mixedRound)return <>
    <NativeButton type="button" onClick={()=>setMixedRound(null)}>Back to decks</NativeButton>
    <h3>{mixedRound.label} · mixed practice</h3><p>Practice results stay in this tab.</p>
    <FlashcardTest cards={mixedRound.cards} readRecording={readRecording}/>
  </>;

  return selected ? <DeckStudy key={selected.id} deck={selected} close={() => setSelectedId(null)} readRecording={readRecording} mobile={mobile} speechEnabled={speechEnabled} visible={visible}
    {...(startSavedTest ? { startSavedTest } : {})} {...(tutorRequest?{tutorRequest}:{})} onTutorPendingChange={onTutorPendingChange} /> : (
    <>
      {backup.decks.length>0&&<section className="sl-card sl-stack" aria-label="Mixed deck practice">
        <h3>Study across decks</h3>
        <label>Practice scope<NativeSelect value={scopeId??''} onChange={event=>{cancelGeneration();setMixedSubject(event.currentTarget.value);}}>
          <option value="">All subjects</option>
          {[...subjects].map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </NativeSelect></label>
        <p>Mix cards across decks and subjects, up to 80 in one round.</p>
        {startBankReview&&<div className="sl-stack"><h4>Adaptive saved review</h4><p>Practise due and unseen questions from your saved question bank. More questions load as you progress; future scheduled questions are not brought forward.</p><label>Question mode<NativeSelect value={reviewMode} onChange={event=>{const mode=event.currentTarget.value;if(bankMode(mode)){cancelGeneration();setReviewMode(mode);}}}><option value="mixed">Mixed questions</option><option value="mcq">Multiple choice</option><option value="short">Written and structured answers</option></NativeSelect></label><p>{bankCount===80?'80+':bankCount} eligible saved questions (as of the last refresh).</p><NativeButton type="button" disabled={generating||!bankCount} onClick={()=>startBankReview(scopeDeckIds,reviewMode,scopeId)}>Start adaptive saved review</NativeButton>
          {generateBank&&<><p>Generate new exam-style questions using your selected flashcards as source material. Generated questions may contain mistakes; check the model answer against your cards.</p><div className="study-actions"><NativeButton type="button" disabled={generating} onClick={()=>void runGeneration(signal=>generateBank(scopeDeckIds,reviewMode,signal))}>Generate and save AI questions</NativeButton>
          {startSmartReview&&<NativeButton type="button" disabled={generating} onClick={()=>void runGeneration(signal=>startSmartReview(scopeDeckIds,reviewMode,scopeId,signal))}>Start continuous AI Smart Test</NativeButton>}
          {generating&&<p role="status">Preparing AI questions…</p>}
          {generating&&<NativeButton type="button" onClick={()=>{cancelGeneration();setGenerationMessage('Generation cancelled. A save already submitted may still complete.');}}>Cancel generation</NativeButton>}</div>
          {generationMessage&&<p role="status">{generationMessage}</p>}</>}
          </div>}
        <div className="study-actions">
          <NativeButton type="button" disabled={!testableCount} onClick={()=>{
            const cards=mixedRecallCards(scoped,card=>canTestCard(card,!!readRecording),80).map(({deck,card})=>({...card,id:JSON.stringify([deck.id,card.id]),sourceLabel:[deck.subject,deck.topic].filter(Boolean).join(' · ')}));
            setMixedRound({label:scopeLabel,cards});
          }}>Start mixed practice ({Math.min(80,testableCount)})</NativeButton>
          {startMixedSavedTest&&<NativeButton type="button" disabled={!storableCount} onClick={()=>{
            const refs=mixedRecallCards(scoped,canStoreStudyCard,80).map(({deck,card})=>({deckId:deck.id,cardId:card.id}));
            startMixedSavedTest(refs,scopeId);
          }}>Start mixed saved test ({Math.min(80,storableCount)})</NativeButton>}
        </div>
      </section>}
      {backup.decks.length>0&&<ReviewOverview summary={summary} dueOnly={dueOnly} onFilter={setDueOnly} onRefresh={()=>setAsOf(Date.now())}/>}
      {backup.skipped > 0 && <p>Skipped decks: {backup.skipped}. These decks are deleted, incomplete or have no readable cards.</p>}
      {mobile?<MobileDeckLibrary snapshot={snapshot} decks={backup.decks} search={search} onSearch={setSearch} subjectId={librarySubject} onSubjectChange={setLibrarySubject} onOpen={setSelectedId} dueOnly={dueOnly} summary={summary}/>:<>
      {backup.decks.length > 0 && <label>Search decks
        <NativeInput type="search" value={search} onChange={event => setSearch(event.currentTarget.value)} />
      </label>}
      {matching.length ? (<>
        {desktopLibrary.folders.filter(folder=>folder.decks.length>0).map(folder=><section className="sl-card sl-stack" key={folder.id} aria-label={'Folder: '+folder.name}><h4>{folder.name}</h4><ul className="flashcard-decks">{folder.decks.map(deck=><li key={deck.id}><NativeButton type="button" onClick={()=>setSelectedId(deck.id)}>{deck.topic}{deck.subject&&' · '+deck.subject}</NativeButton><span>{deck.cards.length} {deck.cards.length===1?'card':'cards'}</span></li>)}</ul></section>)}
        <ul className="flashcard-decks">{desktopLibrary.ungrouped.map(deck => (
          <li key={deck.id}>
            <NativeButton type="button" onClick={() => setSelectedId(deck.id)}>{deck.topic}{deck.subject && ' · ' + deck.subject}</NativeButton>
            <span>{deck.cards.length} {deck.cards.length === 1 ? 'card' : 'cards'}</span>
          </li>
        ))}</ul></>
      ) : <p>{backup.decks.length ? 'No matching decks.' : 'This backup has no decks available to study.'}</p>}
      </>}
    </>
  );
}
