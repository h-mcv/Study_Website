import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readLegacyFlashcardLibrary } from '../preview/src/features/flashcards/legacy-library.ts';

const fixture = await readFile(new URL('./fixtures/legacy-flashcard-state.json', import.meta.url), 'utf8');

test('the legacy library keeps healthy cards visible and retains incomplete deck payloads', () => {
  const source = JSON.parse(fixture);
  const result = readLegacyFlashcardLibrary(source);
  assert.equal(result.status, 'ready');
  const [healthy, incomplete] = result.decks;
  assert.equal(healthy.status, 'identified');
  assert.equal(healthy.raw.id, 'fixture-deck');
  assert.equal(healthy.raw.subjectId, 'fixture-maths');
  assert.deepEqual(healthy.cards.map(card => card.raw.id), ['fixture-card-1', 'fixture-card-2', 'fixture-card-3']);
  assert.deepEqual(incomplete, {
    status: 'recovery-needed', reason: 'missing-cards', raw: source.flashcardDecks[1]
  });
  assert.equal(incomplete.raw.cards.id, 'fixture-recoverable-card');
  assert.deepEqual(source, JSON.parse(fixture));
});

test('missing and invalid libraries differ from a valid empty collection', () => {
  assert.deepEqual(readLegacyFlashcardLibrary({ settings: {} }), { status: 'missing' });
  const record = { id: 'legacy-root' };
  assert.deepEqual(readLegacyFlashcardLibrary({ settings: {}, flashcardDecks: record }), {
    status: 'invalid', raw: record
  });
  assert.deepEqual(readLegacyFlashcardLibrary({ settings: {}, flashcardDecks: [] }), { status: 'ready', decks: [] });
});

test('duplicate IDs, unresolved community decks and invalid entries are isolated without changing source data', () => {
  const originalCard = { id: 'chart', type: 'graph', data: { board: { shapes: [] } }, mediaId: 'original-media' };
  const mixed = { id: 'mixed', cards: [{ id: 'same' }, { id: 'same' }, null, originalCard] };
  const duplicated = [{ id: 'duplicate', cards: [] }, { id: 'duplicate', cards: [{ id: 'old-card' }] }];
  const published = { id: 'published', cards: [] };
  const flagged = { id: 'flagged', cards: [], _flashcardCardsMissing: true, _flashcardCardsRaw: { value: 'keep' } };
  const empty = { id: 'empty', cards: [] };
  const library = readLegacyFlashcardLibrary({
    settings: { communityPublishedIds: ['published'] }, flashcardDecks: [mixed, ...duplicated, null, published, flagged, empty]
  });
  const [deck, ...rest] = library.decks;
  assert.equal(deck.status, 'identified');
  assert.deepEqual(deck.cards.map(card => card.reason ?? card.status), [
    'duplicate-id', 'duplicate-id', 'invalid-record', 'identified'
  ]);
  assert.strictEqual(deck.cards.at(-1).raw, originalCard);
  assert.deepEqual(rest.map(entry => entry.reason ?? entry.status), [
    'duplicate-id', 'duplicate-id', 'invalid-record', 'missing-cards', 'missing-cards', 'identified'
  ]);
  assert.strictEqual(rest[4].raw, flagged);
  assert.deepEqual(rest[5].cards, []);
});
