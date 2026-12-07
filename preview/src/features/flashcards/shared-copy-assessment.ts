import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { sameStudyData } from '../../data/study-recovery.ts';
import { readLegacyFlashcardLibrary } from './legacy-library.ts';

type Metadata = { deckId: string | null; subject: string; topic: string };
type Card = { id: string | null; front: string; back: string; type: string; data: unknown };
type Result = {
  target: 'unavailable' | 'missing' | 'deleted' | 'ambiguous' | 'identified';
  counts: { matching: number; sourceOnly: number; different: number; unreadable: number };
};

function normalized(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function readCard(raw: unknown): Card | null {
  if (!isRecord(raw) || typeof raw.front !== 'string' || typeof raw.back !== 'string'
    || !raw.front.trim() || !raw.back.trim()) return null;
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : null,
    front: normalized(raw.front), back: normalized(raw.back),
    type: typeof raw.type === 'string' ? raw.type : 'term',
    data: raw.data ?? null
  };
}

/** Match by stable deck ID where available and classify differences without merging either copy. */
export function assessSharedCopy(source: Metadata, cards: unknown[], account: LegacyStudySnapshot | null): Result {
  const counts = { matching: 0, sourceOnly: 0, different: 0, unreadable: 0 };
  const copied = cards.map(readCard);
  counts.unreadable = copied.filter(card => card === null).length;
  const library = account ? readLegacyFlashcardLibrary(account) : null;
  if (!account || library?.status !== 'ready') return { target: 'unavailable', counts };
  if (source.deckId && isRecord(account.flashcardDeckTombstones) && Object.hasOwn(account.flashcardDeckTombstones, source.deckId)) {
    return { target: 'deleted', counts };
  }
  const subjects: unknown[] = Array.isArray(account.subjects) ? account.subjects : [];
  const matchingSubjects = subjects.filter(subject => isRecord(subject) && typeof subject.name === 'string'
    && normalized(subject.name) === normalized(source.subject));
  const subject = matchingSubjects[0];
  const subjectId = source.subject.trim() && matchingSubjects.length === 1 && isRecord(subject)
    && typeof subject.id === 'string' ? subject.id : null;
  const titleMatches = library.decks.filter(deck => isRecord(deck.raw) && typeof deck.raw.topic === 'string'
    && !!subjectId && deck.raw.subjectId === subjectId && normalized(deck.raw.topic) === normalized(source.topic));
  const candidates = source.deckId
    ? library.decks.filter(deck => isRecord(deck.raw) && deck.raw.id === source.deckId) : titleMatches;
  if (!candidates.length) {
    const target = matchingSubjects.length > 1 || (source.deckId && titleMatches.length) ? 'ambiguous' : 'missing';
    return { target, counts };
  }
  const candidate = candidates[0];
  if (candidates.length !== 1 || candidate?.status !== 'identified') return { target: 'ambiguous', counts };
  if (isRecord(account.flashcardDeckTombstones) && Object.hasOwn(account.flashcardDeckTombstones, candidate.raw.id)) {
    return { target: 'deleted', counts };
  }
  if (candidate.raw._flashcardCardsMissing) return { target: 'ambiguous', counts };

  const current = new Map<string, Card[]>();
  const byId = new Map<string, Card>();
  for (const entry of candidate.cards) {
    if (entry.status !== 'identified') return { target: 'ambiguous', counts };
    const card = readCard(entry.raw);
    if (!card) return { target: 'ambiguous', counts };
    byId.set(entry.raw.id, card);
    const group = current.get(card.front);
    if (group) group.push(card);
    else current.set(card.front, [card]);
  }
  for (const card of copied) {
    if (!card) continue;
    const sameId = card.id ? byId.get(card.id) : undefined;
    const others = sameId ? [sameId] : current.get(card.front);
    if (!others) counts.sourceOnly++;
    else if (others.some(other => other.front === card.front && other.back === card.back
      && other.type === card.type && sameStudyData(other.data, card.data))) {
      counts.matching++;
    } else counts.different++;
  }
  return { target: 'identified', counts };
}
