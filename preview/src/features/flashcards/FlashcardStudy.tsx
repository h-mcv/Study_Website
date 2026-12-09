import { NativeButton, NativeInput, NativeSelect } from '../../ui/native-controls';
import { useMemo, useRef, useState } from 'react';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readStudyDecks, shuffleStudyCards, type StudyCard, type StudyDeck } from './backup-decks.ts';
import { FlashcardTest, canTestCard } from './FlashcardTest.tsx';
import { StudyCardAnswer } from './StudyCardAnswer.tsx';
import { canStoreStudyCard } from './stored-study-question.ts';
import { ReviewOverview } from './ReviewOverview';
import { readReviewSummary } from './review-summary';
import { MusicRecording, type ReadRecording } from './MusicRecording.tsx';

type StartMixedTest=(deckIds:string[],mode:'due'|'all')=>void;
type StartSavedTest = (deck: StudyDeck, cards: StudyCard[]) => void;

function FlipThrough({ cards, readRecording, mobile=false }: { cards: StudyCard[]; readRecording?: ReadRecording | undefined;mobile?:boolean }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = cards[index];
  const touch=useRef<{x:number;y:number}|null>(null);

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
      <div className="flashcard-face" aria-live="polite" style={mobile?{touchAction:'pan-y'}:undefined} onTouchStart={e=>{if(mobile&&e.touches[0])touch.current={x:e.touches[0].clientX,y:e.touches[0].clientY};}} onTouchEnd={e=>{const from=touch.current,to=e.changedTouches[0];touch.current=null;if(!mobile||!from||!to)return;const dx=to.clientX-from.x,dy=to.clientY-from.y;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)move(Math.max(0,Math.min(cards.length,index+(dx<0?1:-1))));}} onTouchCancel={()=>{touch.current=null;}}>
        <p>Card {index + 1} of {cards.length} · {flipped ? 'Answer' : 'Prompt'}</p>
        {flipped ? <StudyCardAnswer key={card.id} card={card} /> : <p className="card-text">{card.front}</p>}
        {card.answer.kind === 'music' && (card.answer.extract || flipped)
          && <MusicRecording key={JSON.stringify([card.id, card.answer.audioPath, !!readRecording])}
            path={card.answer.audioPath} start={card.answer.start} end={card.answer.end} {...(readRecording ? { read: readRecording } : {})} />}
      </div>
      <div className="study-actions">
        <NativeButton type="button" disabled={index === 0} onClick={() => move(index - 1)}>Previous card</NativeButton>
        <NativeButton type="button" onClick={() => setFlipped(!flipped)}>{flipped ? 'Show prompt' : 'Show answer'}</NativeButton>
        <NativeButton type="button" onClick={() => move(index + 1)}>{index === cards.length - 1 ? 'Finish deck' : 'Next card'}</NativeButton>
      </div>
    </>
  );
}

function DeckStudy({ deck, close, startSavedTest, readRecording, mobile=false }: {
  deck: StudyDeck; close: () => void; startSavedTest?: StartSavedTest; readRecording?: ReadRecording | undefined;mobile?:boolean;
}) {
  const scopes = [{ label: 'Whole deck', sectionId: null, subId: null }, ...deck.sections.flatMap(section => [
    { label: section.name, sectionId: section.id, subId: null },
    ...section.subs.map(sub => ({ label: section.name + ' › ' + sub.name, sectionId: section.id, subId: sub.id }))
  ])].map(scope => ({ ...scope, key: JSON.stringify([scope.sectionId, scope.subId]) }));
  const [scopeKey, setScopeKey] = useState(scopes[0]!.key);
  const [orderIds, setOrderIds] = useState(() => shuffleStudyCards(deck.cards).map(card => card.id));
  const [shuffles, setShuffles] = useState(0);
  const [test, setTest] = useState(false);
  const scope = scopes.find(entry => entry.key === scopeKey) ?? scopes[0]!;
  const byId = new Map(deck.cards.map(card => [card.id, card]));
  const order = deck.keepOrder ? deck.cards : [...new Set([...orderIds, ...byId.keys()])]
    .map(id => byId.get(id)).filter(card => card !== undefined);
  const cards = scope.sectionId === null ? order : order.filter(card => card.sectionId === scope.sectionId
    && (scope.subId === null || card.subId === scope.subId));
  const testable = cards.filter(canTestCard);
  const storable = startSavedTest ? cards.filter(canStoreStudyCard).slice(0, 80) : [];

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
          <FlashcardTest cards={testable} />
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
            <NativeButton type="button" disabled={!testable.length} onClick={() => setTest(true)}>{mobile?'Test':'Start card-type test'}</NativeButton>
            {startSavedTest && <NativeButton type="button" disabled={!storable.length}
              onClick={() => startSavedTest(deck, storable)}>Start saved test ({storable.length} {storable.length === 1 ? 'card' : 'cards'})</NativeButton>}
            {!deck.keepOrder && <NativeButton type="button" onClick={() => {
              setOrderIds(shuffleStudyCards(deck.cards).map(card => card.id));
              setShuffles(count => count + 1);
            }}>Shuffle</NativeButton>}
          </div>
          {cards.length > 0 ? <FlipThrough key={scope.key + '/' + shuffles} cards={cards} readRecording={readRecording} mobile={mobile} />
            : <p>This section has no readable cards.</p>}
        </>
      )}
    </>
  );
}

export function FlashcardStudy({ snapshot, startSavedTest, startMixedTest, readRecording, mobile=false }: {
  snapshot: LegacyStudySnapshot; startSavedTest?: StartSavedTest; startMixedTest?:StartMixedTest; readRecording?: ReadRecording | undefined;mobile?:boolean;
}) {
  const backup = useMemo(() => readStudyDecks(snapshot), [snapshot]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mixedSubject,setMixedSubject]=useState('');
  const [search, setSearch] = useState('');
  const [dueOnly,setDueOnly]=useState(false);
  const [asOf,setAsOf]=useState(()=>Date.now());
  const summary=useMemo(()=>readReviewSummary(snapshot,asOf),[snapshot,asOf]);
  if (backup.status === 'invalid') return <p role="status">This backup has an unreadable flashcard library.</p>;
  if (backup.status !== 'ready') return <p>This backup has no flashcard library.</p>;

  const query = search.trim().toLowerCase();
  const knownDue=new Set(summary.status==='ready'?summary.decks.filter(d=>d.due>0).map(d=>d.deckId):[]);
  const matching = backup.decks.filter(deck => (deck.topic + ' ' + deck.subject).toLowerCase().includes(query)&&(!dueOnly||summary.status!=='ready'||knownDue.has(deck.id)));
  const subjects=[...new Set(backup.decks.map(d=>d.subject).filter(Boolean))].sort();
  const scope=backup.decks.filter(d=>!mixedSubject||d.subject===mixedSubject).map(d=>d.id);
  const selected = backup.decks.find(deck => deck.id === selectedId);
  return selected ? <DeckStudy key={selected.id} deck={selected} close={() => setSelectedId(null)} readRecording={readRecording} mobile={mobile}
    {...(startSavedTest ? { startSavedTest } : {})} /> : (
    <>
      {startMixedTest&&backup.decks.length>0&&<section className="sl-card sl-stack" aria-label="Mixed saved practice"><h3>Study across decks</h3><p>Interleave questions from your selected subjects. Due questions come first, then new ones. Each saved session contains up to 80 questions and keeps its progress across devices.</p><label>Practice scope<NativeSelect value={mixedSubject} onChange={event=>setMixedSubject(event.currentTarget.value)}><option value="">All subjects</option>{subjects.map(subject=><option key={subject} value={subject}>{subject}</option>)}</NativeSelect></label><div className="study-actions"><NativeButton type="button" disabled={!scope.length} onClick={()=>startMixedTest(scope,'due')}>Study due and new questions</NativeButton><NativeButton type="button" disabled={!scope.length} onClick={()=>startMixedTest(scope,'all')}>Start mixed saved test</NativeButton></div></section>}
      {backup.decks.length>0&&<ReviewOverview summary={summary} dueOnly={dueOnly} onFilter={setDueOnly} onRefresh={()=>setAsOf(Date.now())}/>}
      {backup.skipped > 0 && <p>Skipped decks: {backup.skipped}. These decks are deleted, incomplete or have no readable cards.</p>}
      {backup.decks.length > 0 && <label>Search decks
        <NativeInput type="search" value={search} onChange={event => setSearch(event.currentTarget.value)} />
      </label>}
      {matching.length ? (
        <ul className="flashcard-decks">{matching.map(deck => (
          <li key={deck.id}>
            <NativeButton type="button" onClick={() => setSelectedId(deck.id)}>{deck.topic}{deck.subject && ' · ' + deck.subject}</NativeButton>
            <span>{deck.cards.length} {deck.cards.length === 1 ? 'card' : 'cards'}</span>
          </li>
        ))}</ul>
      ) : <p>{backup.decks.length ? 'No matching decks.' : 'This backup has no decks available to study.'}</p>}
    </>
  );
}
