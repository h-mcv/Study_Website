import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const fixture = fs.readFileSync(new URL('./fixtures/legacy-flashcard-state.json', import.meta.url), 'utf8');

function sourceBetween(html, start, end) {
  const beginning = html.indexOf(start);
  const ending = html.indexOf(end, beginning + start.length);
  assert.ok(beginning >= 0 && ending > beginning, `Missing legacy source near ${start}`);
  return html.slice(beginning, ending);
}

for (const path of ['index.html', 'mobile/index.html']) {
  const html = fs.readFileSync(path, 'utf8');
  const defaults = sourceBetween(html, 'const blankState = () => ({', '\n            });') + '\n});';
  const reader = sourceBetween(html, 'function mergeSettings(', '\n            // While a demo/preview');
  const cloudLoader = sourceBetween(html, 'async function loadCloudState()', '\n            // Debounced by default');

  function loadFixture({ data, error, rejected = false, dirty = false, localState = fixture } = {}) {
    const slots = new Map([
      ['simple-study-v1', localState],
      ['owner', 'fixture-user'],
      ['updated', '1735689600000'],
      ['revision', '2025-01-01T00:00:00Z']
    ]);
    if (dirty) slots.set('dirty', '1');
    const before = [...slots];
    const query = {
      select() { return this; },
      eq(column, value) {
        assert.equal(column, 'user_id');
        assert.equal(value, 'fixture-user');
        return this;
      },
      async maybeSingle() {
        if (rejected) throw new Error('Temporary network failure');
        return { data, error };
      }
    };
    const vmContext = vm.createContext({
      localStorage: {
        getItem: key => slots.get(key) ?? null,
        setItem: (key, value) => slots.set(key, value),
        removeItem: key => slots.delete(key)
      },
      supabaseClient: {
        from(table) {
          assert.equal(table, 'study_state');
          return query;
        }
      },
      console: { error() {} },
      localDate: () => '2025-01-01',
      weekStart: () => '2024-12-30',
      guessSubjectCategory: () => { throw new Error('Unexpected subject classification'); },
      guessSubjectTaxonomyId: () => { throw new Error('Unexpected subject taxonomy lookup'); },
      fcResetDeckSyncTracker() {},
      fcMergeStudyStates: cloud => cloud,
      pushStateToCloud() { assert.fail('Unexpected cloud write'); },
      render() {}
    });
    vm.runInContext(`
      const DEFAULT_THEME_ACCENT = '#000000', DEFAULT_TIMETABLE_ACCENT = '#000000';
      const STORE = 'simple-study-v1', STORE_USER_ID = 'owner', STORE_DIRTY = 'dirty';
      const STORE_UPDATED_AT = 'updated', STORE_CLOUD_REVISION = 'revision';
      ${defaults}
      ${reader}
      let currentUser = { id: 'fixture-user' }, stateOwnerId = currentUser.id;
      let state = load(), cloudRevision = '2025-01-01T00:00:00Z';
      let cloudSyncFailed = false, cloudResolutionPending = true, lastSyncedAt = null;
      ${cloudLoader}
      globalThis.sync = loadCloudState;
      globalThis.snapshot = () => JSON.stringify({ state, cloudRevision, cloudSyncFailed, cloudResolutionPending });
    `, vmContext);
    return { vmContext, slots, before, snapshot: () => JSON.parse(vmContext.snapshot()) };
  }

  test(`${path}: reads legacy IDs and preserves a damaged deck for recovery`, () => {
    const { snapshot, slots, before } = loadFixture();
    const [intact, damaged] = snapshot().state.flashcardDecks;
    assert.deepEqual(intact, JSON.parse(fixture).flashcardDecks[0]);
    assert.equal(damaged.id, 'fixture-damaged-deck');
    assert.equal(damaged._flashcardCardsMissing, true);
    assert.deepEqual(damaged._flashcardCardsRaw, JSON.parse(fixture).flashcardDecks[1].cards);
    assert.deepEqual(damaged.cards, []);
    assert.deepEqual([...slots], before);
  });

  test(`${path}: preserves saved questions, answers and review history when reading an older snapshot`, () => {
    const stored = JSON.parse(fixture);
    const savedSession = {
      id: 'fixture-session', reviewSessionId: 'fixture-review',
      scopeDeckIds: ['fixture-deck'], queueIds: ['fixture-question'], retryQueueIds: [],
      index: 0, pendingAnswer: 'Four', status: 'paused', updatedAt: 1735689600000
    };
    const review = {
      id: 'fixture-entry', sessionId: 'fixture-session', questionId: 'fixture-question',
      sourceRefs: [{ deckId: 'fixture-deck', cardId: 'fixture-card-1' }]
    };
    stored.flashcardLearning = { savedSessions: [savedSession], reviewHistory: [review] };
    const { snapshot, slots, before } = loadFixture({ localState: JSON.stringify(stored) });
    const learning = snapshot().state.flashcardLearning;
    assert.deepEqual(learning.savedSessions, [savedSession]);
    assert.deepEqual(learning.reviewHistory, [review]);
    assert.deepEqual([...slots], before);
  });

  test(`${path}: accepts a valid older-format cloud snapshot`, async () => {
    const cloud = JSON.parse(fixture);
    cloud.flashcardDecks[0].topic = 'Fixture Cloud Arithmetic';
    const { vmContext, snapshot, slots } = loadFixture({
      data: { state: cloud, updated_at: '2025-01-02T00:00:00Z' }
    });
    await vmContext.sync();
    assert.equal(snapshot().state.flashcardDecks[0].topic, 'Fixture Cloud Arithmetic');
    assert.equal(JSON.parse(slots.get('simple-study-v1')).flashcardDecks[0].id, 'fixture-deck');
    assert.equal(snapshot().cloudResolutionPending, false);
    assert.equal(snapshot().cloudSyncFailed, false);
  });

  for (const [failure, response] of [
    ['missing settings', { data: { state: {}, updated_at: '2025-01-02T00:00:00Z' } }],
    ['malformed subject', { data: { state: { settings: {}, subjects: [null] }, updated_at: '2025-01-02T00:00:00Z' }, dirty: true }],
    ['rejected fetch', { rejected: true }]
  ]) {
    test(`${path}: ${failure} leaves the local snapshot and revision intact`, async () => {
      const { vmContext, snapshot, slots, before } = loadFixture(response);
      const initial = snapshot();
      await vmContext.sync();
      assert.deepEqual(snapshot(), { ...initial, cloudResolutionPending: false, cloudSyncFailed: true });
      assert.deepEqual([...slots], before);
    });
  }
}
