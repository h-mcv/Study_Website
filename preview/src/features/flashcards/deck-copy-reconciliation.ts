import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readLegacyFlashcardLibrary } from './legacy-library.ts';

type DeckRecord = Readonly<Record<string, unknown>> & { id: string; topic: string; subjectId: string };
type EligibleDeck = {
  status: 'eligible';
  id: string;
  topic: string;
  deck: DeckRecord;
};
type BlockedDeck = {
  status: 'blocked';
  topic: string;
  reason: 'different-subject' | 'conflict' | 'needs-recovery' | 'linked-data';
};

function identifiedDeck(value: unknown): DeckRecord | null {
  return isRecord(value) && typeof value.id === 'string' && typeof value.topic === 'string'
    && typeof value.subjectId === 'string' ? { ...value, id: value.id, topic: value.topic, subjectId: value.subjectId } : null;
}

function occurrences(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

function topicKey(subjectId: string, topic: string) {
  return JSON.stringify([subjectId, topic.trim().toLowerCase()]);
}

function linkedDecks(backup: LegacyStudySnapshot) {
  const learning = backup.flashcardLearning;
  const ids = new Set<string>();
  if (learning == null) return ids;
  if (!isRecord(learning)) return null;
  const scopes = [learning.activeSession];
  for (const list of [learning.sessions, learning.savedSessions]) {
    if (list == null) continue;
    if (!Array.isArray(list)) return null;
    for (const row of list) scopes.push(row);
  }
  for (const scope of scopes) {
    if (scope == null) continue;
    if (!isRecord(scope) || !Array.isArray(scope.scopeDeckIds)
      || !scope.scopeDeckIds.every(id => typeof id === 'string')) return null;
    for (const id of scope.scopeDeckIds) ids.add(id);
  }
  if (learning.reviewHistory != null) {
    if (!Array.isArray(learning.reviewHistory)) return null;
    for (const entry of learning.reviewHistory as unknown[]) {
      if (!isRecord(entry) || !Array.isArray(entry.sourceRefs)) return null;
      for (const ref of entry.sourceRefs as unknown[]) {
        if (!isRecord(ref) || typeof ref.deckId !== 'string') return null;
        ids.add(ref.deckId);
      }
    }
  }
  return ids;
}

/** Identify complete, independent backup decks that can be appended without changing existing records. */
export function planIndependentDeckCopies(backup: LegacyStudySnapshot, account: LegacyStudySnapshot):
  { status: 'unavailable' } | { status: 'ready'; decks: (EligibleDeck | BlockedDeck)[] } {
  const source = readLegacyFlashcardLibrary(backup);
  if (source.status !== 'ready' || !Array.isArray(account.flashcardDecks) || !Array.isArray(account.subjects)
    || (backup.flashcardDeckTombstones != null && !isRecord(backup.flashcardDeckTombstones))
    || (account.flashcardDeckTombstones != null && !isRecord(account.flashcardDeckTombstones))) {
    return { status: 'unavailable' };
  }

  const existingDeckIds = new Set(Object.keys(account.flashcardDeckTombstones ?? {}));
  if (Array.isArray(account.settings.communityPublishedIds)) {
    for (const id of account.settings.communityPublishedIds) if (typeof id === 'string') existingDeckIds.add(id);
  }
  const existingTopics = new Set<string>();
  const existingCardIds = new Set<string>();
  for (const row of account.flashcardDecks as unknown[]) {
    if (!isRecord(row)) continue;
    if (typeof row.id === 'string') existingDeckIds.add(row.id);
    if (typeof row.topic === 'string' && typeof row.subjectId === 'string') existingTopics.add(topicKey(row.subjectId, row.topic));
    if (Array.isArray(row.cards)) for (const card of row.cards as unknown[]) {
      if (isRecord(card) && typeof card.id === 'string') existingCardIds.add(card.id);
    }
  }
  const subjects = occurrences((account.subjects as unknown[]).flatMap(subject =>
    isRecord(subject) && typeof subject.id === 'string' ? [subject.id] : []));
  const sourceTopics = occurrences(source.decks.flatMap(({ raw }) => {
    const deck = identifiedDeck(raw);
    return deck ? [topicKey(deck.subjectId, deck.topic)] : [];
  }));
  const sourceCardIds = occurrences(source.decks.flatMap(entry =>
    isRecord(entry.raw) && Array.isArray(entry.raw.cards) ? (entry.raw.cards as unknown[]).flatMap(card =>
      isRecord(card) && typeof card.id === 'string' ? [card.id] : []) : []));
  const links = linkedDecks(backup);

  const decks = source.decks.map((entry): EligibleDeck | BlockedDeck => {
    const deck = identifiedDeck(entry.raw);
    const topic = deck?.topic || 'Untitled deck';
    const blocked = (reason: BlockedDeck['reason']): BlockedDeck => ({ status: 'blocked', topic, reason });
    if (!deck || !deck.topic.trim() || entry.status !== 'identified' || !entry.cards.length
      || entry.cards.some(card => card.status !== 'identified' || typeof card.raw.front !== 'string'
        || typeof card.raw.back !== 'string' || (card.raw.type != null && card.raw.type !== 'term'))) {
      return blocked('needs-recovery');
    }
    if (subjects.get(deck.subjectId) !== 1) return blocked('different-subject');
    const key = topicKey(deck.subjectId, deck.topic);
    if (existingDeckIds.has(deck.id) || existingTopics.has(key) || sourceTopics.get(key) !== 1
      || entry.cards.some(card => card.status === 'identified'
        && (existingCardIds.has(card.raw.id) || sourceCardIds.get(card.raw.id) !== 1))) return blocked('conflict');
    if (!links || links.has(deck.id) || deck.aiQuiz != null || deck.communitySig
      || (Array.isArray(backup.settings.communityPublishedIds) && backup.settings.communityPublishedIds.includes(deck.id))
      || (isRecord(backup.flashcardDeckTombstones) && Object.hasOwn(backup.flashcardDeckTombstones, deck.id))) {
      return blocked('linked-data');
    }
    return { status: 'eligible', id: deck.id, topic, deck };
  });
  return { status: 'ready', decks };
}

export function selectedDeckCopies(source: LegacyStudySnapshot, account: LegacyStudySnapshot, ids: readonly string[]) {
  if (!Array.isArray(ids) || !ids.length) return { status: 'selection' } as const;
  const plan = planIndependentDeckCopies(source, account);
  const destination = account.flashcardDecks;
  if (plan.status !== 'ready' || !Array.isArray(destination)) return { status: 'destination' } as const;
  const selected = new Set(ids);
  const additions = plan.decks.flatMap(deck => deck.status === 'eligible' && selected.has(deck.id)
    ? [{ ...deck.deck, isPrivate: true }] : []);
  if (selected.size !== ids.length || additions.length !== selected.size) {
    return { status: 'selection' } as const;
  }
  return { status: 'ready', snapshot: { ...account, flashcardDecks: [...destination, ...additions] } } as const;
}
