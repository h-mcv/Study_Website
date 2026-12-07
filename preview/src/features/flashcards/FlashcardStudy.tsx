import { useMemo, useState } from 'react';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readStudyDecks, shuffleStudyCards, type StudyCard, type StudyDeck } from './backup-decks.ts';
import { FlashcardTest, canTestCard } from './FlashcardTest.tsx';
import { StudyCardAnswer } from './StudyCardAnswer.tsx';
import { canStoreStudyCard } from './stored-study-question.ts';

type StartSavedTest = (deck: StudyDeck, cards: StudyCard[]) => void;

function FlipThrough({ cards }: { cards: StudyCard[] }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = cards[index];

  function move(to: number) {
    setIndex(to);
    setFlipped(false);
  }

  if (!card) return (
    <div aria-live="polite">
      <p>You went through all {cards.length} cards.</p>
      <button type="button" onClick={() => move(0)}>Study again</button>
    </div>
  );
  return (
    <>
      <div className="flashcard-face" aria-live="polite">
        <p>Card {index + 1} of {cards.length} · {flipped ? 'Answer' : 'Prompt'}</p>
        {flipped ? <StudyCardAnswer key={card.id} card={card} /> : <p className="card-text">{card.front}</p>}
      </div>
      <div className="study-actions">
        <button type="button" disabled={index === 0} onClick={() => move(index - 1)}>Previous card</button>
        <button type="button" onClick={() => setFlipped(!flipped)}>{flipped ? 'Show prompt' : 'Show answer'}</button>
        <button type="button" onClick={() => move(index + 1)}>{index === cards.length - 1 ? 'Finish deck' : 'Next card'}</button>
      </div>
    </>
  );
}

function DeckStudy({ deck, close, startSavedTest }: { deck: StudyDeck; close: () => void; startSavedTest?: StartSavedTest }) {
  const scopes = [{ label: 'Whole deck', sectionId: null, subId: null }, ...deck.sections.flatMap(section => [
    { label: section.name, sectionId: section.id, subId: null },
    ...section.subs.map(sub => ({ label: section.name + ' › ' + sub.name, sectionId: section.id, subId: sub.id }))
  ])];
  const [scopeIndex, setScopeIndex] = useState(0);
  const [order, setOrder] = useState(() => deck.keepOrder ? deck.cards : shuffleStudyCards(deck.cards));
  const [shuffles, setShuffles] = useState(0);
  const [test, setTest] = useState(false);
  const scope = scopes[scopeIndex]!;
  const cards = scope.sectionId === null ? order : order.filter(card => card.sectionId === scope.sectionId
    && (scope.subId === null || card.subId === scope.subId));
  const testable = cards.filter(canTestCard);
  const storable = startSavedTest ? cards.filter(canStoreStudyCard).slice(0, 80) : [];

  return (
    <>
      <div className="study-actions">
        <button type="button" onClick={test ? () => setTest(false) : close}>{test ? 'Back to deck' : 'Back to decks'}</button>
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
              <select value={scopeIndex} onChange={event => setScopeIndex(Number(event.currentTarget.value))}>
                {scopes.map((entry, index) => <option key={index} value={index}>{entry.label}</option>)}
              </select>
            </label>}
            <button type="button" disabled={!testable.length} onClick={() => setTest(true)}>Start card-type test</button>
            {startSavedTest && <button type="button" disabled={!storable.length}
              onClick={() => startSavedTest(deck, storable)}>Start saved test ({storable.length} {storable.length === 1 ? 'card' : 'cards'})</button>}
            {!deck.keepOrder && <button type="button" onClick={() => {
              setOrder(shuffleStudyCards(deck.cards));
              setShuffles(count => count + 1);
            }}>Shuffle</button>}
          </div>
          {cards.length > 0 ? <FlipThrough key={scopeIndex + '/' + shuffles} cards={cards} />
            : <p>This section has no readable cards.</p>}
        </>
      )}
    </>
  );
}

export function FlashcardStudy({ snapshot, startSavedTest }: { snapshot: LegacyStudySnapshot; startSavedTest?: StartSavedTest }) {
  const backup = useMemo(() => readStudyDecks(snapshot), [snapshot]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  if (backup.status === 'invalid') return <p role="status">This backup has an unreadable flashcard library.</p>;
  if (backup.status !== 'ready') return <p>This backup has no flashcard library.</p>;

  const query = search.trim().toLowerCase();
  const matching = backup.decks.filter(deck => (deck.topic + ' ' + deck.subject).toLowerCase().includes(query));
  const selected = backup.decks.find(deck => deck.id === selectedId);
  return selected ? <DeckStudy key={selected.id} deck={selected} close={() => setSelectedId(null)}
    {...(startSavedTest ? { startSavedTest } : {})} /> : (
    <>
      {backup.skipped > 0 && <p>Skipped decks: {backup.skipped}. These decks are deleted, incomplete or have no readable cards.</p>}
      {backup.decks.length > 0 && <label>Search decks
        <input type="search" value={search} onChange={event => setSearch(event.currentTarget.value)} />
      </label>}
      {matching.length ? (
        <ul className="flashcard-decks">{matching.map(deck => (
          <li key={deck.id}>
            <button type="button" onClick={() => setSelectedId(deck.id)}>{deck.topic}{deck.subject && ' · ' + deck.subject}</button>
            <span>{deck.cards.length} {deck.cards.length === 1 ? 'card' : 'cards'}</span>
          </li>
        ))}</ul>
      ) : <p>{backup.decks.length ? 'No matching decks.' : 'This backup has no decks available to study.'}</p>}
    </>
  );
}
