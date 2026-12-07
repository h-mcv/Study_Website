import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { readLegacyFlashcardLibrary } from './legacy-library.ts';

export type FlashcardCommand =
  | { kind: 'create-deck'; topic: string; subjectId: string; front: string; back: string }
  | { kind: 'rename-deck'; deckId: string; topic: string }
  | { kind: 'save-card'; deckId: string; cardId?: string; front: string; back: string };

export function editableFlashcardDecks(snapshot: LegacyStudySnapshot) {
  const library = readLegacyFlashcardLibrary(snapshot);
  return library.status === 'ready' ? library.decks.flatMap(deck =>
    deck.status === 'identified' && deck.raw.isPrivate === true && !deck.raw._flashcardCardsMissing
      && !(isRecord(snapshot.flashcardDeckTombstones) && Object.hasOwn(snapshot.flashcardDeckTombstones, deck.raw.id))
      ? [deck] : []) : [];
}

function text(value: unknown, limit: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= limit;
}

export function deckSyncStamp(deck: Readonly<Record<string, unknown>>, now: number) {
  const previous = deck._syncUpdatedAt;
  return Math.max(now, typeof previous === 'number' && Number.isSafeInteger(previous) && previous < Number.MAX_SAFE_INTEGER
    ? previous + 1 : 0);
}

export function applyFlashcardCommand(snapshot: LegacyStudySnapshot, command: FlashcardCommand): ReturnType<StudyMutation> {
  const { flashcardDecks } = snapshot;
  if (Object.hasOwn(snapshot, 'flashcardDecks') && !Array.isArray(flashcardDecks)
    || Object.hasOwn(snapshot, 'flashcardDeckTombstones') && !isRecord(snapshot.flashcardDeckTombstones)) {
    return { error: 'The flashcard library needs recovery before editing.' };
  }
  const decks: unknown[] = Array.isArray(flashcardDecks) ? flashcardDecks : [];
  const target = command.kind === 'create-deck' ? null : editableFlashcardDecks(snapshot).find(deck => deck.raw.id === command.deckId);
  if (command.kind !== 'create-deck' && !target) return { error: 'Choose an available private deck.' };

  const now = Date.now();
  if (command.kind === 'save-card' && target) {
    if (!text(command.front, 2000) || !text(command.back, 6000)) return { error: 'Enter a prompt and an answer.' };
    const previous = command.cardId ? target.cards.find(card => card.status === 'identified' && card.raw.id === command.cardId) : null;
    if (command.cardId && (!previous || previous.status !== 'identified'
      || (previous.raw.type != null && previous.raw.type !== 'term') || previous.raw.data != null
      || previous.raw.backHtml != null)) return { error: 'This card format needs the original editor.' };
    const card = { ...(previous?.status === 'identified' ? previous.raw : {}),
      id: command.cardId ?? crypto.randomUUID(), front: command.front.trim(), back: command.back.trim() };
    const cards: unknown[] = Array.isArray(target.raw.cards) ? target.raw.cards : [];
    const nextCards = previous ? cards.map(record => record === previous.raw ? card : record) : [...cards, card];
    const updated = { ...target.raw, cards: nextCards, _syncUpdatedAt: deckSyncStamp(target.raw, now) };
    return { snapshot: { ...snapshot, flashcardDecks: decks.map(deck => deck === target.raw ? updated : deck) } };
  }
  if (command.kind === 'save-card') return { error: 'Choose an available private deck.' };
  const subjectId = command.kind === 'create-deck' ? command.subjectId : target?.raw.subjectId;
  if (!text(command.topic, 120)) return { error: 'Enter a name for the deck.' };
  const topic = command.topic.trim();
  if (decks.some(deck => deck !== target?.raw && isRecord(deck) && deck.subjectId === subjectId
    && typeof deck.topic === 'string' && deck.topic.trim().toLowerCase() === topic.toLowerCase())) {
    return { error: 'This subject already has a deck with that name.' };
  }
  if (target) {
    const updated = { ...target.raw, topic, _syncUpdatedAt: deckSyncStamp(target.raw, now) };
    return { snapshot: { ...snapshot, flashcardDecks: decks.map(deck => deck === target.raw ? updated : deck) } };
  }
  if (command.kind !== 'create-deck' || !text(command.front, 2000) || !text(command.back, 6000)
    || typeof subjectId !== 'string' || (subjectId && (!Array.isArray(snapshot.subjects)
      || snapshot.subjects.filter(subject => isRecord(subject) && subject.id === subjectId).length !== 1))) {
    return { error: 'Enter the first card and choose an available subject.' };
  }
  const deck = {
    id: crypto.randomUUID(), subjectId, topic, isPrivate: true, keepOrder: true, createdAt: now, _syncUpdatedAt: now,
    cards: [{ id: crypto.randomUUID(), front: command.front.trim(), back: command.back.trim() }]
  };
  return { snapshot: { ...snapshot, flashcardDecks: [...decks, deck] } };
}
