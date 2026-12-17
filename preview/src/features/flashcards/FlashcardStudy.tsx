import { NativeButton, NativeInput, NativeSelect } from '../../ui/native-controls';
import { useContext,useEffect,useLayoutEffect,useMemo, useRef, useState } from 'react';
import {ParityContext} from '../../parity/presentation';
import {DesktopFlashcardContext,FlashcardDialog} from './DesktopFlashcards';
import {DesktopDeckDetail,flashcardSubjectColor} from './DesktopDeckDetail';
import {FlashcardCourseInsights} from './FlashcardCourseInsights';
import {DesktopDeckLibrary} from './DesktopDeckLibrary';
import './desktop-flashcards.css';
import './legacy-flip.css';
import {DeckDiagramStudy} from './DeckDiagramStudy';
import {speakLocalTerm,speakLocalVisible,visibleCardSpeech} from './card-speech';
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

import {AdaptivePracticeControls,type GenerateBank,type StartSmartReview,type StartBankReview} from './AdaptivePracticeControls';
import {AdaptivePracticeChoice} from './AdaptivePracticeChoice';
import {DesktopSavedReviews} from './DesktopSavedReviews';

type StartSavedTest = (deck: StudyDeck, cards: StudyCard[]) => void;
type StartMixedSavedTest=(refs:MixedRecallRef[],subjectId?:string)=>void;

function FlipThrough({ cards, readRecording, mobile=false, speechEnabled=false,visible=true,topic='',close,onTest,onShuffle }: { topic?:string;close?:()=>void;onTest?:()=>void;onShuffle?:()=>void;cards: StudyCard[]; readRecording?: ReadRecording | undefined;mobile?:boolean;speechEnabled?:boolean;visible?:boolean }) {
  const parity=!!useContext(ParityContext),lastSwipe=useRef(0);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [slide,setSlide]=useState<"next"|"previous"|null>(null);
  const face=useRef<HTMLDivElement>(null),keepFocus=useRef(false);
  const [leaving,setLeaving]=useState<"next"|"previous"|null>(null);
  const pendingMove=useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(()=>()=>{if(pendingMove.current!==null)clearTimeout(pendingMove.current);},[]);
  useLayoutEffect(()=>{if(keepFocus.current){face.current?.focus();keepFocus.current=false;}},[index]);
  const card = cards[index];
  const labels=card&&(card.faceLabels??(card.answer.kind==='music'?(card.answer.extract?['Listening extract','Analysis and answers']:['Set work','Musical analysis']):({
   term:['Term','Definition'],list:['List','Items'],timeline:['Timeline','In order'],info:['Info card','Contents'],
   graph:['Graph','Model answer'],music:['Music','Answer'],fallback:['Term','Definition'],
  } as const)[card.answer.kind]));
  const [speechStatus,setSpeechStatus]=useState('');
  const spoke=useRef(false);
  const visibleSpeech=card?visibleCardSpeech(card,flipped):'';
  function readVisible(){
    if(!speechEnabled||!visible||!visibleSpeech||!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance==='undefined')return false;
    const ok=speakLocalVisible(visibleSpeech,window.speechSynthesis,text=>new SpeechSynthesisUtterance(text));if(ok)spoke.current=true;return ok;
  }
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
  },[speechEnabled,visible,flipped,card?.id,visibleSpeech]);
  const swipe=useMobileCardSwipe(mobile,direction=>{lastSwipe.current=performance.now();move(Math.max(0,Math.min(cards.length,index+(direction==='next'?1:-1))));});

  function move(to: number) {
    if(to===index||to<0||to>cards.length||pendingMove.current!==null)return;
    const direction=to>index?"next":"previous";
    const go=()=>{pendingMove.current=null;setLeaving(null);setSlide(direction);setIndex(to);setFlipped(false);};
    if(parity&&close&&to<cards.length&&card&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      setLeaving(direction);
      pendingMove.current=setTimeout(go,130);
    }else go();
  }

  useEffect(()=>{
    if(!parity||!close||!visible||!card)return;
    const onKey=(event:KeyboardEvent)=>{
      if(event.defaultPrevented||event.metaKey||event.ctrlKey||event.altKey||event.repeat)return;
      const target=event.target;
      if(target instanceof Element&&target.closest('input,textarea,select,[contenteditable="true"],audio,video,[role="dialog"],[data-no-card-swipe]'))return;
      if(document.querySelector('[role="dialog"][aria-modal="true"],dialog[open]'))return;
      if(target instanceof Element&&target.closest('button,a')&&[' ','Enter'].includes(event.key))return;
      if([' ','Enter','ArrowUp','ArrowDown'].includes(event.key)){
        event.preventDefault();if(pendingMove.current===null)setFlipped(value=>!value);
      }else if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
        event.preventDefault();keepFocus.current=target===face.current;move(index+(event.key==='ArrowRight'?1:-1));
      }
    };
    document.addEventListener('keydown',onKey);
    return ()=>document.removeEventListener('keydown',onKey);
  });

  if(parity&&close)return <div className={card? "fc-wrap":"fc-wrap narrow"}>
      <div className="fc-topbar"><NativeButton type="button" className="button ghost" aria-label="Exit" onClick={close}>✕</NativeButton><div className="fc-title"><strong>{card?'Flip through':'Deck complete'}</strong><span>{topic}</span></div></div>
      <div className="fc-progressbar" role="progressbar" aria-label="Deck progress" aria-valuemin={0} aria-valuemax={cards.length} aria-valuenow={Math.min(index+1,cards.length)}><i style={{width:(Math.min(index+1,cards.length)/Math.max(1,cards.length)*100)+'%'}}/></div>
      {card?<><div key={card.id+':'+index} className={'fc-legacy-scene'+(leaving?' exit-'+leaving:slide?' '+slide:'')}><div className={'fc-legacy-card'+(flipped?' flipped':'')} ref={face} role="button" tabIndex={0} data-card-face="true" aria-label="Flip card" aria-pressed={flipped} style={mobile?{touchAction:'pan-y'}:undefined} {...swipe}
       onClick={event=>{if(pendingMove.current!==null||lastSwipe.current>0&&performance.now()-lastSwipe.current<400||event.target instanceof Element&&event.target.closest('button,a,input,select,textarea,audio,video,[data-no-card-swipe]'))return;setFlipped(value=>!value);}}>
       <div className="fc-legacy-face front" aria-hidden={flipped} inert={flipped}><span className="fc-label">{labels?.[0]}</span>
        {card.answer.kind==='music'&&card.answer.extract&&!flipped&&<MusicRecording key={card.id} simple label="Play extract" path={card.answer.audioPath} start={card.answer.start} end={card.answer.end} {...(readRecording?{read:readRecording}:{})}/>}
        <p className="card-text">{card.front}</p><span className="fc-hint">Click or press space to flip</span>
       </div>
       <div className={'fc-legacy-face back'+(card.wordBankBack?.kind==='synonyms'?' rich synonym':card.wordBankBack?.kind==='verb'||card.answer.kind!=='term'?' rich':'')} aria-hidden={!flipped} inert={!flipped}><span className="fc-label">{labels?.[1]}</span><StudyCardAnswer card={card} recording={card.answer.kind==='music'&&flipped&&card.answer.audioPath?<MusicRecording key={card.id} simple label={card.answer.extract?'Play extract':'Play recording'} path={card.answer.audioPath} start={card.answer.start} end={card.answer.end} {...(readRecording?{read:readRecording}:{})}/>:null}/>
       </div>
      </div></div><div className="fc-controls">
       {!mobile&&<NativeButton type="button" className="button round" aria-label="Previous card" disabled={index===0} onClick={()=>move(index-1)}>←</NativeButton>}
       <span className="fc-count">{index+1} / {cards.length}</span>
       {!mobile&&<NativeButton type="button" className="button round primary" aria-label={index===cards.length-1?'Finish':'Next card'} onClick={()=>move(index+1)}>{index===cards.length-1?'✓':'→'}</NativeButton>}
      </div>
      {!mobile&&<div className="fc-tools">{speechEnabled&&visible&&!!visibleSpeech&&<NativeButton type="button" className="button ghost" onClick={()=>setSpeechStatus(readVisible()?'':'Speech is unavailable for this text.')}>🔊 Listen</NativeButton>}{onShuffle&&<NativeButton type="button" className="button ghost" disabled={!!leaving} onClick={onShuffle}>🔀 Shuffle</NativeButton>}</div>}
      {!mobile&&<p className="fc-kbd">Space flips · ← → move through the deck</p>}{speechStatus&&<p role="status">{speechStatus}</p>}</>:<div className="fc-done"><div className="fc-done-emoji" aria-hidden="true">🎉</div><h2>You went through all {cards.length} cards</h2><p>Lock it in by testing yourself next.</p><div className="fc-controls"><NativeButton type="button" onClick={()=>move(0)}>↺ Go again</NativeButton>{onTest&&<NativeButton type="button" onClick={onTest}>🧠 Test yourself</NativeButton>}<NativeButton type="button" onClick={close}>Back to deck</NativeButton></div></div>}
    </div>;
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
        {speechEnabled&&visible&&!!visibleSpeech&&<NativeButton type="button" onClick={()=>setSpeechStatus(readVisible()?'':'Speech is unavailable for this text (no local voice or text exceeds 2,000 characters). You can still read the card.')}>{flipped?'Read answer aloud':card.answer.kind==='term'?'Read term aloud':'Read prompt aloud'}</NativeButton>}
        <NativeButton type="button" disabled={index === 0} onClick={() => move(index - 1)}>Previous card</NativeButton>
        <NativeButton type="button" onClick={() => setFlipped(!flipped)}>{flipped ? 'Show prompt' : 'Show answer'}</NativeButton>
        <NativeButton type="button" onClick={() => move(index + 1)}>{index === cards.length - 1 ? 'Finish deck' : 'Next card'}</NativeButton>
      </div>
      {speechStatus&&<p role="status">{speechStatus}</p>}
    </>
  );
}

function DeckStudy({ deck,snapshot,close,startSavedTest,startBankReview,generateBank,startSmartReview, readRecording, tutorRequest,onTutorPendingChange,mobile=false,speechEnabled=false,visible=true }: {
  deck: StudyDeck;snapshot:LegacyStudySnapshot;startBankReview?:StartBankReview|undefined;generateBank?:GenerateBank|undefined;startSmartReview?:StartSmartReview|undefined; close: () => void; startSavedTest?: StartSavedTest; readRecording?: ReadRecording | undefined; tutorRequest?:ReturnType<typeof createStudyAiJson>;onTutorPendingChange?:((pending:boolean)=>void)|undefined;mobile?:boolean;speechEnabled?:boolean;visible?:boolean;
}) {
  const parity=!!useContext(ParityContext);
  const workspace=!!useContext(DesktopFlashcardContext);
  const desktop=workspace&&!mobile;
  const [flipStarted,setFlipStarted]=useState(false),[testMenu,setTestMenu]=useState(false),[insights,setInsights]=useState(false);
  const scopes = [{ label: 'Whole deck', sectionId: null, subId: null }, ...deck.sections.flatMap(section => [
    { label: section.name, sectionId: section.id, subId: null },
    ...section.subs.map(sub => ({ label: section.name + ' › ' + sub.name, sectionId: section.id, subId: sub.id }))
  ])].map(scope => ({ ...scope, key: JSON.stringify([scope.sectionId, scope.subId]) }));
  const [scopeKey, setScopeKey] = useState(scopes[0]!.key);
  const [orderIds, setOrderIds] = useState(() => shuffleStudyCards(deck.cards).map(card => card.id));
  const [shuffles, setShuffles] = useState(0);
  const [test, setTest] = useState(false);
  const [diagramPractice,setDiagramPractice]=useState(false);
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
  if(parity&&flipStarted)return <FlipThrough key={scope.key+'/'+shuffles} cards={cards} topic={deck.topic} close={()=>setFlipStarted(false)} onTest={()=>{setFlipStarted(false);setTestMenu(true);}} {...(!deck.keepOrder?{onShuffle:()=>{setOrderIds(shuffleStudyCards(deck.cards).map(card=>card.id));setShuffles(count=>count+1);}}:{})} readRecording={readRecording} mobile={mobile} speechEnabled={speechEnabled} visible={visible}/>;
  if (desktop && !test && !diagramPractice) return <>
    <DesktopDeckDetail deck={deck} snapshot={snapshot} scope={scope} scopes={scopes} count={cards.length} setScope={setScopeKey}
      close={close} onFlip={()=>setFlipStarted(true)} onTest={()=>setTestMenu(true)} onInsights={()=>setInsights(true)}
      onTutor={tutorRequest&&tutorContext.cards.length?()=>setTutor(true):undefined} onDiagram={deck.diagram?.points.length?()=>setDiagramPractice(true):undefined}/>
    {testMenu&&<AdaptivePracticeChoice snapshot={snapshot} deckIds={deck.cards.length?[deck.id]:[]} label={deck.topic} scopeKind="deck"
      close={()=>setTestMenu(false)} visible={visible} startBankReview={startBankReview} startSmartReview={startSmartReview}
      {...(!startSmartReview&&!startBankReview&&testable.length?{offlinePractice:()=>{setTestMenu(false);setTest(true);}}:{})}/>}
    {insights&&<FlashcardDialog title="Deck insights" close={()=>setInsights(false)} wide>
      <FlashcardCourseInsights snapshot={snapshot} decks={[deck]} subjectId={deck.subjectId}><ReviewOverview summary={readReviewSummary(snapshot,Date.now())} dueOnly={false} onFilter={()=>{}} onRefresh={()=>{}}/></FlashcardCourseInsights>
    </FlashcardDialog>}
    <div className="fc-wrap fc-prep-link"><a className="button" href="/study?section=mistakes">Mistake notebook</a></div>
  </>;
  if(parity&&!test&&!diagramPractice&&!insights)return <div className="fc-wrap narrow"><div className="fc-deck-toolbar"><NativeButton type="button" className="button ghost" onClick={close}>← All decks</NativeButton><NativeButton type="button" className="button ghost" onClick={()=>setInsights(true)}>📊 Insights</NativeButton></div><div style={{borderTop:'5px solid '+flashcardSubjectColor(snapshot,deck.subjectId),paddingTop:12,marginBottom:20}}><h1>{deck.topic}</h1><p className="muted">{deck.subject}</p></div><section className="card section fc-deck-actions">
   {!mobile&&scopes.length>1&&<label>Study section<NativeSelect value={scope.key} onChange={event=>setScopeKey(event.currentTarget.value)}>{scopes.map(entry=><option key={entry.key} value={entry.key}>{entry.label}</option>)}</NativeSelect></label>}
   <NativeButton type="button" className="button primary" disabled={!cards.length} onClick={()=>setFlipStarted(true)}>👀 Flip through</NativeButton>
   <NativeButton type="button" className="button primary" disabled={!cards.length} onClick={()=>setTestMenu(true)}>🧠 Test yourself</NativeButton>
   {!mobile&&!!deck.diagram?.points.length&&<NativeButton type="button" onClick={()=>setDiagramPractice(true)}>Study diagram labels</NativeButton>}
   {tutorRequest&&!mobile&&<NativeButton type="button" disabled={!tutorContext.cards.length} onClick={()=>setTutor(true)}>Ask Sparky about this deck</NativeButton>}
   {!mobile&&!deck.keepOrder&&<NativeButton type="button" className="button ghost" onClick={()=>{setOrderIds(shuffleStudyCards(deck.cards).map(card=>card.id));setShuffles(count=>count+1);}}>🔀 Shuffle</NativeButton>}
   {deck.skipped>0&&<p>Some cards could not be read ({deck.skipped} skipped).</p>}
  </section>
  {testMenu&&<AdaptivePracticeChoice snapshot={snapshot} deckIds={deck.cards.length?[deck.id]:[]} label={deck.topic} scopeKind="deck"
   close={()=>setTestMenu(false)} visible={visible} startBankReview={startBankReview} startSmartReview={startSmartReview}
   {...(!startSmartReview&&!startBankReview&&testable.length?{offlinePractice:()=>{setTestMenu(false);setTest(true);}}:{})}/>}
  </div>;
  if(parity&&insights){const summary=readReviewSummary(snapshot,Date.now()),row=summary.status==='ready'?summary.decks.find(item=>item.deckId===deck.id):undefined;return <div className="fc-wrap narrow"><NativeButton type="button" onClick={()=>setInsights(false)}>Back to deck</NativeButton><h2>{deck.topic} · Insights</h2><p>{deck.cards.length} cards · {row?.reviewedCards??0} reviewed · {row?.due??0} questions due</p></div>;}
  return (
    <>
      <div className="study-actions">
        <NativeButton type="button" onClick={diagramPractice?()=>setDiagramPractice(false):test ? () => setTest(false) : parity&&testMenu?()=>setTestMenu(false):close}>{test||diagramPractice||parity&&testMenu ? 'Back to deck' : 'Back to decks'}</NativeButton>
      </div>
      <h3>{deck.topic}</h3>
      {diagramPractice&&deck.diagram?<DeckDiagramStudy diagram={deck.diagram}/>:test ? (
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
            {!mobile&&!!deck.diagram?.points.length&&<NativeButton type="button" onClick={()=>setDiagramPractice(true)}>Study diagram labels</NativeButton>}
            {tutorRequest&&<NativeButton type="button" disabled={!tutorContext.cards.length} onClick={()=>setTutor(true)}>Ask Sparky about this deck</NativeButton>}
            <NativeButton type="button" disabled={!testable.length} onClick={() => setTest(true)}>{mobile?'Test':'Start card-type test'}</NativeButton>
            {startSavedTest && <NativeButton type="button" disabled={!storable.length}
              onClick={() => startSavedTest(deck, storable)}>Start saved test ({storable.length} {storable.length === 1 ? 'card' : 'cards'})</NativeButton>}
            {!deck.keepOrder && <NativeButton type="button" onClick={() => {
              setOrderIds(shuffleStudyCards(deck.cards).map(card => card.id));
              setShuffles(count => count + 1);
            }}>Shuffle</NativeButton>}
          </div>
          {startBankReview&&<details className="sl-disclosure"><summary>Adaptive AI practice · whole deck</summary><AdaptivePracticeControls snapshot={snapshot} deckIds={[deck.id]} visible={visible} startBankReview={startBankReview} generateBank={generateBank} startSmartReview={startSmartReview}/><p className="sl-help">AI practice uses the whole deck, as on the original site. The section selector above applies to flip-through and card-type tests.</p></details>}
          {!parity&&(cards.length > 0 ? <FlipThrough key={scope.key + '/' + shuffles} cards={cards} readRecording={readRecording} mobile={mobile} speechEnabled={speechEnabled} visible={visible} />
            : <p>This section has no readable cards.</p>)}
        </>
      )}
    </>
  );
}

export function FlashcardStudy({ snapshot, startSavedTest, startMixedSavedTest, startBankReview, generateBank, startSmartReview, readRecording, tutorRequest,onTutorPendingChange,mobile=false,speechEnabled=false,visible=true,onStudyActiveChange,initialSubject='',openSavedReview,importedDeck,onImportedDeckOpened }: {
  snapshot: LegacyStudySnapshot; startSavedTest?: StartSavedTest;startMixedSavedTest?:StartMixedSavedTest;startBankReview?:StartBankReview;generateBank?:GenerateBank;startSmartReview?:StartSmartReview; readRecording?: ReadRecording | undefined;tutorRequest?:ReturnType<typeof createStudyAiJson>;onTutorPendingChange?:((pending:boolean)=>void)|undefined;mobile?:boolean;speechEnabled?:boolean;visible?:boolean;onStudyActiveChange?:((active:boolean)=>void)|undefined;initialSubject?:string;openSavedReview?:(id:string)=>void;importedDeck?:{id:string;subjectId:string}|null;onImportedDeckOpened?:()=>void;
}) {
  const parity=!!useContext(ParityContext),[mixedOpen,setMixedOpen]=useState(false),[reviewOpen,setReviewOpen]=useState(false);
  const originalWorkspace=!!useContext(DesktopFlashcardContext);
  const backup = useMemo(() => readStudyDecks(snapshot), [snapshot]);
  const [wordBank, setWordBank] = useState<{title:string;cards:StudyCard[];test:boolean}|null>(null);
  const openWordBank = (title:string,cards:StudyCard[],test:boolean)=>setWordBank({title,cards,test});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mixedSubject,setMixedSubject]=useState(initialSubject);
  const [mixedRound,setMixedRound]=useState<{label:string;cards:(StudyCard&{sourceLabel:string})[]}|null>(null);
  const [search, setSearch] = useState('');
  const [librarySubject,setLibrarySubject]=useState(initialSubject);
  useEffect(()=>{
   if(importedDeck){setSelectedId(importedDeck.id);setLibrarySubject(importedDeck.subjectId);setMixedSubject(importedDeck.subjectId);onImportedDeckOpened?.();}
  },[importedDeck,onImportedDeckOpened]);
  const [dueOnly,setDueOnly]=useState(false);
  const [asOf,setAsOf]=useState(()=>Date.now());
  const summary=useMemo(()=>readReviewSummary(snapshot,asOf),[snapshot,asOf]);
  const studying=visible&&backup.status==='ready'&&(mixedRound!==null||(!originalWorkspace||mobile)&&backup.decks.some(deck=>deck.id===selectedId));
  useLayoutEffect(()=>{onStudyActiveChange?.(studying);return ()=>onStudyActiveChange?.(false);},[studying,onStudyActiveChange]);
  if (wordBank) return wordBank.test ? <div className="fc-wrap narrow"><NativeButton type="button" className="button ghost" onClick={()=>setWordBank(null)}>← All decks</NativeButton><h2>{wordBank.title}</h2><FlashcardTest cards={wordBank.cards}/></div> : <FlipThrough cards={wordBank.cards} mobile={mobile} topic={wordBank.title} close={()=>setWordBank(null)} visible={visible} speechEnabled={speechEnabled}/>;
  if (backup.status === 'invalid') return <p role="status">This backup has an unreadable flashcard library.</p>;
  if (backup.status === 'missing' && originalWorkspace) return <DesktopDeckLibrary mobile={mobile} snapshot={snapshot} decks={[]} subjectId={librarySubject} onSubjectChange={setLibrarySubject} search={search} onSearch={setSearch} onOpen={setSelectedId} onWordBank={openWordBank} onStudy={()=>setMixedOpen(true)} insightContent={<p className="empty">No flashcard study activity yet.</p>}/>;
  if (backup.status !== 'ready') return <p>This backup has no flashcard library.</p>;

  const knownDue=dueOnly&&summary.status==='ready'?new Set(summary.decks.filter(d=>d.due>0).map(d=>d.deckId)):undefined;
  const desktopLibrary=mobileDeckLibrary(snapshot,backup.decks,{subjectId:librarySubject,search,...(knownDue?{dueIds:knownDue}:{})});
  const selected = backup.decks.find(deck => deck.id === selectedId);
  const subjects=new Map<string,string>();
  for(const deck of backup.decks)if(deck.subjectId&&deck.subject)subjects.set(deck.subjectId,deck.subject);
  const scopeId=subjects.has(mixedSubject)?mixedSubject:undefined;
  const scoped=scopeId?backup.decks.filter(deck=>deck.subjectId===scopeId):backup.decks;
  const scopeLabel=scopeId?subjects.get(scopeId)!:'All subjects';
  const testableCount=scoped.reduce((total,deck)=>total+deck.cards.filter(card=>canTestCard(card,!!readRecording)).length,0);
  const storableCount=scoped.reduce((total,deck)=>total+deck.cards.filter(canStoreStudyCard).length,0);
  const scopeDeckIds=scoped.map(deck=>deck.id);
  if(mixedRound)return <>
    <NativeButton type="button" onClick={()=>setMixedRound(null)}>Back to decks</NativeButton>
    <h3>{mixedRound.label} · mixed practice</h3><p>Practice results stay in this tab.</p>
    <FlashcardTest cards={mixedRound.cards} readRecording={readRecording}/>
  </>;

  const mixedControls = <section className="sl-card sl-stack" aria-label="Mixed deck practice">
        <h3>Study across decks</h3>
        <label>Practice scope<NativeSelect value={scopeId??''} onChange={event=>setMixedSubject(event.currentTarget.value)}>
          <option value="">All subjects</option>
          {[...subjects].map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </NativeSelect></label>
        <p>Mix cards across decks and subjects, up to 80 in one round.</p>
        {startBankReview&&<AdaptivePracticeControls key={JSON.stringify(scopeDeckIds)} snapshot={snapshot} deckIds={scopeDeckIds} subjectId={scopeId} visible={visible} startBankReview={startBankReview} generateBank={generateBank} startSmartReview={startSmartReview}/>}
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
      </section>;
  if (originalWorkspace && !selected) return <>
    <DesktopDeckLibrary mobile={mobile} snapshot={snapshot} decks={backup.decks} subjectId={librarySubject} onSubjectChange={id=>{setLibrarySubject(id);setMixedSubject(id);}} search={search} onSearch={setSearch} onOpen={setSelectedId} onWordBank={openWordBank}
      onStudy={()=>setMixedOpen(true)} continuation={openSavedReview?<DesktopSavedReviews snapshot={snapshot} decks={backup.decks} subjectId={librarySubject} open={openSavedReview}/>:undefined} insightContent={<ReviewOverview summary={summary} dueOnly={dueOnly} onFilter={setDueOnly} onRefresh={()=>setAsOf(Date.now())}/>}/>
    {mixedOpen&&<AdaptivePracticeChoice snapshot={snapshot} deckIds={scoped.filter(deck=>deck.cards.length).map(deck=>deck.id)}
        label={scopeLabel} scopeKind={scopeId?'subject':'all'} subjectId={scopeId} close={()=>setMixedOpen(false)} visible={visible} startBankReview={startBankReview} startSmartReview={startSmartReview}
        {...(!startSmartReview&&!startBankReview&&testableCount?{offlinePractice:()=>{
          const cards=mixedRecallCards(scoped,card=>canTestCard(card,!!readRecording),80).map(({deck,card})=>({...card,id:JSON.stringify([deck.id,card.id]),sourceLabel:[deck.subject,deck.topic].filter(Boolean).join(' · ')}));
          setMixedOpen(false);setMixedRound({label:scopeLabel,cards});
        }}:{})}/>}

    {!mobile&&<div className="fc-wrap fc-prep-link"><a className="button" href="/study?section=mistakes">Mistake notebook</a></div>}
  </>;
  return selected ? <DeckStudy key={selected.id} deck={selected} snapshot={snapshot} startBankReview={startBankReview} generateBank={generateBank} startSmartReview={startSmartReview} close={() => setSelectedId(null)} readRecording={readRecording} mobile={mobile} speechEnabled={speechEnabled} visible={visible}
    {...(startSavedTest ? { startSavedTest } : {})} {...(tutorRequest?{tutorRequest}:{})} onTutorPendingChange={onTutorPendingChange} /> : (
    <>
      {parity&&backup.decks.length>0&&<div className="fc-chips"><NativeButton type="button" className="button primary" onClick={()=>setMixedOpen(v=>!v)} aria-expanded={mixedOpen}>🧠 Study {scopeId?scopeLabel:'all subjects'}</NativeButton><NativeButton type="button" className="button ghost" onClick={()=>setReviewOpen(v=>!v)} aria-expanded={reviewOpen}>📊 Insights</NativeButton></div>}
      {backup.decks.length>0&&(!parity||mixedOpen)&&mixedControls}
      {backup.decks.length>0&&(!parity||reviewOpen)&&<ReviewOverview summary={summary} dueOnly={dueOnly} onFilter={setDueOnly} onRefresh={()=>setAsOf(Date.now())}/>}
      {backup.skipped > 0 && <p>Skipped decks: {backup.skipped}. These decks are deleted, incomplete or have no readable cards.</p>}
      {(mobile||parity)?<MobileDeckLibrary snapshot={snapshot} decks={backup.decks} search={search} onSearch={setSearch} subjectId={librarySubject} onSubjectChange={id=>{setLibrarySubject(id);setMixedSubject(id);}} onOpen={setSelectedId} dueOnly={dueOnly} summary={summary}/>:<section className="sl-stack" aria-label="Desktop flashcard decks">
      {backup.decks.length > 0 && <><label>Search decks
        <NativeInput type="search" autoComplete="off" placeholder="Search decks and cards…" value={search} onChange={event => setSearch(event.currentTarget.value)} />
      </label>{desktopLibrary.subjects.length>0&&<div className="study-actions" role="group" aria-label="Filter decks by subject">
        <NativeButton type="button" aria-pressed={!desktopLibrary.subjectId} onClick={()=>{setLibrarySubject('');setMixedSubject('');}}>All subjects</NativeButton>
        {desktopLibrary.subjects.map(subject=><NativeButton type="button" key={subject.id} aria-pressed={desktopLibrary.subjectId===subject.id} onClick={()=>{setLibrarySubject(subject.id);setMixedSubject(subject.id);}}>{subject.name}</NativeButton>)}
      </div>}</>}
      {desktopLibrary.count ? (<>
        {desktopLibrary.folders.filter(folder=>folder.decks.length>0).map(folder=><section className="sl-card sl-stack" key={folder.id} aria-label={'Folder: '+folder.name}><h4>{folder.name}</h4><ul className="flashcard-decks">{folder.decks.map(deck=><li key={deck.id}><NativeButton type="button" onClick={()=>setSelectedId(deck.id)}>{deck.topic}{deck.subject&&' · '+deck.subject}</NativeButton><span>{deck.cards.length} {deck.cards.length===1?'card':'cards'}</span></li>)}</ul></section>)}
        <ul className="flashcard-decks">{desktopLibrary.ungrouped.map(deck => (
          <li key={deck.id}>
            <NativeButton type="button" onClick={() => setSelectedId(deck.id)}>{deck.topic}{deck.subject && ' · ' + deck.subject}</NativeButton>
            <span>{deck.cards.length} {deck.cards.length === 1 ? 'card' : 'cards'}</span>
          </li>
        ))}</ul></>
      ) : <p>{backup.decks.length ? 'No matching decks.' : 'This backup has no decks available to study.'}</p>}
      </section>}
    </>
  );
}
