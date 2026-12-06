import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';

type IdentifiedRecord = Readonly<Record<string, unknown>> & { readonly id: string };
type RecoveryEntry = {
  status: 'recovery-needed';
  reason: 'invalid-record' | 'duplicate-id' | 'missing-cards';
  raw: unknown;
};
type CardEntry = RecoveryEntry | { status: 'identified'; raw: IdentifiedRecord };
type DeckEntry = RecoveryEntry | { status: 'identified'; raw: IdentifiedRecord; cards: CardEntry[] };

type Library = { status: 'missing' } | { status: 'invalid'; raw: unknown } | { status: 'ready'; decks: DeckEntry[] };

function hasId(value: unknown): value is IdentifiedRecord {
  return isRecord(value) && typeof value.id === 'string' && value.id.trim().length > 0;
}

function duplicateIds(records: unknown[]) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const record of records) {
    if (!hasId(record)) continue;
    if (seen.has(record.id)) duplicates.add(record.id);
    seen.add(record.id);
  }
  return duplicates;
}

function readCards(records: unknown[]): CardEntry[] {
  const duplicates = duplicateIds(records);
  return records.map(raw => {
    if (!hasId(raw)) return { status: 'recovery-needed', reason: 'invalid-record', raw };
    if (duplicates.has(raw.id)) return { status: 'recovery-needed', reason: 'duplicate-id', raw };
    return { status: 'identified', raw };
  });
}

/** Project stable IDs and recovery cases without rewriting the legacy snapshot. */
export function readLegacyFlashcardLibrary(snapshot: LegacyStudySnapshot): Library {
  const { flashcardDecks } = snapshot;
  if (!Object.hasOwn(snapshot, 'flashcardDecks')) return { status: 'missing' };
  if (!Array.isArray(flashcardDecks)) return { status: 'invalid', raw: flashcardDecks };

  const duplicates = duplicateIds(flashcardDecks);
  const publishedIds = new Set(
    Array.isArray(snapshot.settings.communityPublishedIds) ? snapshot.settings.communityPublishedIds : []
  );
  const decks = flashcardDecks.map((raw): DeckEntry => {
    if (!hasId(raw)) return { status: 'recovery-needed', reason: 'invalid-record', raw };
    if (duplicates.has(raw.id)) return { status: 'recovery-needed', reason: 'duplicate-id', raw };
    const { cards } = raw;
    if (!Array.isArray(cards) || (cards.length === 0
      && (raw._flashcardCardsMissing || raw.communitySig || publishedIds.has(raw.id)))) {
      return { status: 'recovery-needed', reason: 'missing-cards', raw };
    }
    return { status: 'identified', raw, cards: readCards(cards) };
  });
  return { status: 'ready', decks };
}
