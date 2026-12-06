import { planGuestDeckCopies } from '../features/flashcards/guest-deck-reconciliation.ts';
import { isRecord, type LegacyStudySnapshot } from './legacy-snapshot.ts';
import { readLegacyStudyStorage } from './legacy-storage.ts';
import { type GuestStudyReview, type StudySessionState } from './study-session.ts';
import { writeStudySnapshot, type StudyStateWriteClient, type StudyStateWriteReceipt } from './study-state-write.ts';

type GuestImportResult =
  | { status: 'blocked'; reason: 'session' | 'review' | 'destination' | 'source' | 'selection' | 'reload' }
  | StudyStateWriteReceipt;

function privateGuestCopy(snapshot: LegacyStudySnapshot): LegacyStudySnapshot {
  const { settings, flashcardDecks } = snapshot;
  return {
    ...snapshot,
    ...(Object.hasOwn(settings, 'communityPublishedIds') ? { settings: { ...settings, communityPublishedIds: [] } } : {}),
    ...(Array.isArray(flashcardDecks) ? { flashcardDecks: flashcardDecks.map(deck => {
      if (!isRecord(deck)) return deck;
      const copy: Record<string, unknown> = { ...deck, isPrivate: true };
      delete copy.communitySig;
      return copy;
    }) } : {})
  };
}

/** Insert reviewed guest work into an empty account or append selected independent decks. */
export function createStudyGuestImport(
  client: StudyStateWriteClient,
  session: { getSnapshot(): StudySessionState },
  storage: Pick<Storage, 'getItem'>
) {
  const submitted = new WeakSet();
  async function save(reviewed: GuestStudyReview, selectedDeckIds?: readonly string[]): Promise<GuestImportResult> {
    const state = session.getSnapshot();
    if (state.status !== 'account') return { status: 'blocked', reason: 'session' };
    const { cloud, accountId, guestReview } = state;
    if (!guestReview || reviewed !== guestReview) return { status: 'blocked', reason: 'review' };
    if (selectedDeckIds === undefined ? cloud.status !== 'absent'
      : cloud.status !== 'ready' || cloud.ownerId !== accountId) return { status: 'blocked', reason: 'destination' };
    if (submitted.has(cloud)) return { status: 'blocked', reason: 'reload' };

    const source = readLegacyStudyStorage(storage, null);
    if (source.status !== 'ready' || JSON.stringify(source.snapshot) !== guestReview.payload) {
      return { status: 'blocked', reason: 'source' };
    }

    let payload: LegacyStudySnapshot;
    let revision: string | null = null;
    if (cloud.status === 'ready') {
      const plan = planGuestDeckCopies(source.snapshot, cloud.snapshot);
      const destinationDecks = cloud.snapshot.flashcardDecks;
      if (plan.status !== 'ready' || !Array.isArray(destinationDecks)) return { status: 'blocked', reason: 'destination' };
      const selected = new Set(selectedDeckIds);
      const additions = plan.decks.flatMap(deck => deck.status === 'eligible' && selected.has(deck.id)
        ? [{ ...deck.deck, isPrivate: true }] : []);
      if (!selected.size || selected.size !== selectedDeckIds?.length || additions.length !== selected.size) {
        return { status: 'blocked', reason: 'selection' };
      }
      payload = { ...cloud.snapshot, flashcardDecks: [...destinationDecks, ...additions] };
      revision = cloud.revision;
    } else payload = privateGuestCopy(source.snapshot);

    submitted.add(cloud);
    return writeStudySnapshot(client, accountId, payload, revision, () => {
      const current = session.getSnapshot();
      return current.status === 'account' && current.accountId === accountId
        && current.cloud === cloud && current.guestReview === guestReview;
    });
  }
  return {
    confirm: (reviewed: GuestStudyReview) => save(reviewed),
    confirmSelectedDecks: (reviewed: GuestStudyReview, deckIds: readonly string[]) => save(reviewed, deckIds)
  };
}
