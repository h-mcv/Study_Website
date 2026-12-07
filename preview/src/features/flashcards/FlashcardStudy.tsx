import { useId, useRef, useState } from 'react';
import { isRecord, parseLegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readLegacyFlashcardLibrary } from './legacy-library.ts';

type Card = { id: string; front: string; back: string };
type Deck = { id: string; topic: string; subject: string; cards: Card[]; skipped: number };
type Backup = { decks: Deck[]; skipped: number };

function readBackup(text: string): Backup | null {
  const snapshot = parseLegacyStudySnapshot(text);
  if (!snapshot) return null;
  const library = readLegacyFlashcardLibrary(snapshot);
  if (library.status !== 'ready') return null;

  const subjects = new Map<string, string>();
  const tombstones = snapshot.flashcardDeckTombstones;
  for (const raw of Array.isArray(snapshot.subjects) ? snapshot.subjects : []) {
    if (isRecord(raw) && typeof raw.id === 'string' && typeof raw.name === 'string') {
      subjects.set(raw.id, raw.name);
    }
  }
  const decks: Deck[] = [];
  for (const deck of library.decks) {
    if (deck.status !== 'identified' || deck.raw._flashcardCardsMissing
      || (isRecord(tombstones) && Object.hasOwn(tombstones, deck.raw.id))) continue;
    const cards: Card[] = [];
    for (const card of deck.cards) {
      if (card.status !== 'identified') continue;
      const { id, front, back, type, data } = card.raw;
      if (typeof front === 'string' && front.trim() && typeof back === 'string' && back.trim()
        && (type === undefined || type === 'term') && data == null) {
        cards.push({ id, front, back });
      }
    }
    if (!cards.length) continue;
    const { id, topic, subjectId } = deck.raw;
    decks.push({
      id, topic: typeof topic === 'string' && topic.trim() ? topic : 'Untitled deck',
      subject: typeof subjectId === 'string' ? subjects.get(subjectId) ?? '' : '',
      cards, skipped: deck.cards.length - cards.length
    });
  }
  return { decks, skipped: library.decks.length - decks.length };
}

function FlipThrough({ deck, close }: { deck: Deck; close: () => void }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = deck.cards[index];
  if (!card) return null;

  function move(to: number) {
    setIndex(to);
    setFlipped(false);
  }

  return (
    <>
      <button type="button" onClick={close}>Back to decks</button>
      <h3>{deck.topic}</h3>
      {deck.skipped > 0 && <p>The original player can open other card formats. Skipped cards in this deck: {deck.skipped}.</p>}
      <div className="flashcard-face" aria-live="polite">
        <p>Card {index + 1} of {deck.cards.length} · {flipped ? 'Answer' : 'Prompt'}</p>
        <p key={card.id}>{flipped ? card.back : card.front}</p>
      </div>
      <div className="study-actions">
        <button type="button" disabled={index === 0} onClick={() => move(index - 1)}>Previous card</button>
        <button type="button" onClick={() => setFlipped(!flipped)}>{flipped ? 'Show prompt' : 'Show answer'}</button>
        <button type="button" disabled={index === deck.cards.length - 1} onClick={() => move(index + 1)}>Next card</button>
      </div>
    </>
  );
}

export function FlashcardStudy() {
  const title = useId();
  const request = useRef(0);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [selected, setSelected] = useState<Deck | null>(null);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');

  function clearBackup() {
    request.current++;
    setBackup(null);
    setSelected(null);
    setSearch('');
    setMessage('');
  }

  async function openBackup(file: File) {
    clearBackup();
    const loading = request.current;
    if (file.size > 32 * 1024 * 1024) {
      setMessage('Choose a JSON backup up to 32 MB.');
      return;
    }
    setMessage('Reading backup…');
    let result: Backup | null = null;
    try {
      const text = await file.text();
      if (request.current !== loading) return;
      result = readBackup(text);
    } catch {
      // The selected file may become unreadable while the picker is open.
    }
    if (request.current !== loading) return;
    setBackup(result);
    setMessage(result ? '' : 'This file could not be read as a StudyLC or StudyJC flashcard backup.');
  }

  const query = search.trim().toLowerCase();
  const matching = backup?.decks.filter(deck => (deck.topic + ' ' + deck.subject).toLowerCase().includes(query));
  return (
    <section className="study-panel" id="flashcards" aria-labelledby={title}>
      <h2 id={title}>Study flashcards</h2>
      <p>Open a JSON backup from Settings to flip through its text cards. The file stays in this tab.</p>
      <div className="study-actions">
        <label>
          Open flashcard backup
          <input type="file" accept=".json,application/json" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void openBackup(file);
          }} />
        </label>
        {(backup || message) && <button type="button" onClick={clearBackup}>Clear backup</button>}
      </div>
      {message && <p role="status">{message}</p>}
      {selected ? <FlipThrough key={selected.id} deck={selected} close={() => setSelected(null)} /> : backup && (
        <>
          {backup.skipped > 0 && <p>Skipped decks: {backup.skipped}. These decks are deleted, incomplete or have no readable text cards.</p>}
          {backup.decks.length > 0 && (
            <label>
              Search decks
              <input type="search" value={search} onChange={event => setSearch(event.currentTarget.value)} />
            </label>
          )}
          {matching?.length ? (
            <ul className="flashcard-decks">{matching.map(deck => (
              <li key={deck.id}>
                <button type="button" onClick={() => setSelected(deck)}>{deck.topic}{deck.subject && ' · ' + deck.subject}</button>
                <span>{deck.cards.length} text cards</span>
              </li>
            ))}</ul>
          ) : <p>{backup.decks.length ? 'No matching decks.' : 'This backup has no decks available for text study.'}</p>}
        </>
      )}
    </section>
  );
}
