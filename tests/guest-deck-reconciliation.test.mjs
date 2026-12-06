import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createStudyGuestImport } from '../preview/src/data/study-guest-import.ts';
import { planIndependentDeckCopies } from '../preview/src/features/flashcards/deck-copy-reconciliation.ts';

const guest = JSON.parse(await readFile(new URL('./fixtures/legacy-flashcard-state.json', import.meta.url), 'utf8'));
const sourceDeck = guest.flashcardDecks[0];
const target = {
  settings: { theme: 'dark', communityPublishedIds: ['reserved'] },
  subjects: guest.subjects,
  flashcardDecks: [{ id: 'existing', subjectId: sourceDeck.subjectId, topic: 'Existing account work', cards: [{ id: 'existing-card' }] }],
  flashcardDeckTombstones: { removed: 123 },
  unrelated: { keep: true }
};

test('selective reconciliation isolates damaged, conflicting and linked decks', () => {
  const modified = {
    ...guest,
    flashcardDecks: [
      ...guest.flashcardDecks,
      { ...sourceDeck, id: 'removed', topic: 'Deleted earlier', cards: [{ id: 'unique-1', front: 'a', back: 'b' }] },
      { ...sourceDeck, id: 'reserved', topic: 'Published earlier', cards: [{ id: 'unique-2', front: 'a', back: 'b' }] },
      { ...sourceDeck, id: 'old-topic', topic: '  EXISTING ACCOUNT WORK ', cards: [{ id: 'unique-3', front: 'a', back: 'b' }] },
      { ...sourceDeck, id: 'wrong-subject', subjectId: 'absent', topic: 'Different subject', cards: [{ id: 'unique-4', front: 'a', back: 'b' }] },
      { ...sourceDeck, id: 'history-deck', topic: 'Has review history', cards: [{ id: 'unique-5', front: 'a', back: 'b' }] },
      { ...sourceDeck, id: 'card-collision', topic: 'Card already saved', cards: [{ id: 'existing-card', front: 'a', back: 'b' }] }
    ],
    flashcardLearning: { reviewHistory: [{ sourceRefs: [{ deckId: 'history-deck', cardId: 'unique-5' }] }] }
  };
  const plan = planIndependentDeckCopies(modified, target);
  assert.equal(plan.status, 'ready');
  assert.deepEqual(plan.decks.map(deck => deck.status === 'eligible' ? deck.id : deck.reason), [
    'fixture-deck', 'needs-recovery', 'conflict', 'conflict', 'conflict', 'different-subject', 'linked-data', 'conflict'
  ]);
  assert.deepEqual(planIndependentDeckCopies(guest, { ...target, flashcardDecks: null }), { status: 'unavailable' });
});

function importFixture(source = guest, destination = target, respond = async () => ({ data: '2025-01-03T00:00:00.123401Z', error: null })) {
  const storage = new Map([['simple-study-v1', JSON.stringify(source)]]);
  const review = { snapshot: source, payload: JSON.stringify(source) };
  const revision = '2025-01-03T00:00:00.123400Z';
  const session = {
    status: 'account', accountId: 'fixture-account', guestReview: review,
    cloud: destination === null ? { status: 'absent' } : { status: 'ready', ownerId: 'fixture-account', snapshot: destination, revision }
  };
  const requests = [];
  const importer = createStudyGuestImport({
    async rpc(name, payload) {
      assert.equal(name, 'save_study_state');
      requests.push(payload);
      return respond(payload);
    }
  }, { getSnapshot: () => session }, { getItem: key => storage.get(key) ?? null });
  return { importer, review, revision, requests, storage, session };
}

test('confirmation appends only the selected decks as private at the exact account revision', async () => {
  const { importer, review, revision, requests, storage } = importFixture();
  for (const invalid of [[], ['fixture-damaged-deck'], [sourceDeck.id, sourceDeck.id]]) {
    assert.deepEqual(await importer.confirmSelectedDecks(review, invalid), { status: 'blocked', reason: 'selection' });
  }
  assert.equal(requests.length, 0);
  assert.equal((await importer.confirmSelectedDecks(review, [sourceDeck.id])).status, 'saved');
  assert.equal(requests[0].p_expected_updated_at, revision);
  assert.deepEqual(requests[0].p_state, { ...target, flashcardDecks: [...target.flashcardDecks, { ...sourceDeck, isPrivate: true }] });
  assert.equal(storage.get('simple-study-v1'), JSON.stringify(guest));
  assert.equal(sourceDeck.isPrivate, undefined);
});

test('conflicts consume the reviewed revision and a changed source never dispatches', async () => {
  const { importer, review, requests, storage } = importFixture(guest, target, async () => ({ data: null, error: null }));
  storage.set('simple-study-v1', JSON.stringify({ ...guest, extras: true }));
  assert.deepEqual(await importer.confirmSelectedDecks(review, [sourceDeck.id]), { status: 'blocked', reason: 'source' });
  assert.equal(requests.length, 0);
  storage.set('simple-study-v1', JSON.stringify(guest));
  assert.deepEqual(await importer.confirmSelectedDecks(review, [sourceDeck.id]), { status: 'conflict' });
  assert.deepEqual(await importer.confirmSelectedDecks(review, [sourceDeck.id]), { status: 'blocked', reason: 'reload' });
  assert.equal(requests.length, 1);
});

test('a full import into an empty account copies decks privately and keeps original browser publication metadata', async () => {
  const source = {
    ...guest,
    settings: { ...guest.settings, communityPublishedIds: [sourceDeck.id], unrelated: 'keep' },
    flashcardDecks: [{ ...sourceDeck, isPrivate: false, communitySig: 'previous-signature' }]
  };
  const { importer, review, requests, storage } = importFixture(source, null);
  assert.equal((await importer.confirm(review)).status, 'saved');
  assert.equal(requests[0].p_expected_updated_at, null);
  assert.deepEqual(requests[0].p_state.settings, { ...source.settings, communityPublishedIds: [] });
  assert.deepEqual(requests[0].p_state.flashcardDecks, [{ ...sourceDeck, isPrivate: true }]);
  assert.equal(storage.get('simple-study-v1'), JSON.stringify(source));
});
