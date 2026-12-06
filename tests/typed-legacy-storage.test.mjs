import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import { readLegacyStudyStorage } from '../preview/src/data/legacy-storage.ts';

const fixture = await fs.readFile(new URL('./fixtures/legacy-flashcard-state.json', import.meta.url), 'utf8');
const state = 'simple-study-v1';
const owner = state + ':userId';
const updatedAt = state + ':updatedAt';
const revision = state + ':cloudRevision';
const dirty = state + ':dirty';

const read = (entries, accountId) => readLegacyStudyStorage({
  getItem: key => Object.hasOwn(entries, key) ? entries[key] : null
}, accountId);

test('the typed reader retains legacy IDs, unknown fields and incomplete deck payloads', () => {
  const snapshot = { ...JSON.parse(fixture), historicField: { keep: true } };
  const existing = {
    [state]: JSON.stringify(snapshot),
    [owner]: 'fixture-account',
    [updatedAt]: '1735689600000',
    [revision]: '2025-01-01T00:00:00Z',
    [dirty]: '1'
  };
  assert.deepEqual(read(existing, 'fixture-account'), {
    status: 'ready',
    snapshot,
    sync: {
      ownerId: 'fixture-account',
      updatedAt: 1735689600000,
      cloudRevision: '2025-01-01T00:00:00Z',
      dirty: true
    }
  });
  assert.equal(existing[state], JSON.stringify(snapshot));
});

test('same-origin cached work cannot be read as a different account or as guest', () => {
  const reads = [];
  const storage = {
    getItem(key) {
      reads.push(key);
      return key === owner ? 'fixture-owner' : fixture;
    }
  };
  assert.deepEqual(readLegacyStudyStorage(storage, 'fixture-other'), { status: 'other-account' });
  assert.deepEqual(readLegacyStudyStorage(storage, null), { status: 'other-account' });
  assert.deepEqual(reads, [owner, owner]);
});

test('guest data requires a distinct import flow for a signed-in caller', () => {
  assert.deepEqual(read({ [state]: fixture }, 'fixture-account'), { status: 'guest-import-required' });
  const result = read({ [state]: fixture }, null);
  assert.equal(result.status, 'ready');
  assert.equal(result.snapshot.flashcardDecks[0].id, 'fixture-deck');
});

test('a cloud revision without an owner cannot be reviewed as guest work', () => {
  const entries = { [state]: fixture, [revision]: '2025-01-01T00:00:00Z' };
  assert.deepEqual(read(entries, null), { status: 'unverified-owner' });
  assert.deepEqual(read(entries, 'fixture-account'), { status: 'unverified-owner' });
});

test('empty storage, corrupt data and unavailable storage are separate results', () => {
  assert.deepEqual(read({}, null), { status: 'absent' });
  for (const raw of ['{', '[]', '{}', '{"settings":[]}', '{"settings":null}']) {
    assert.deepEqual(read({ [state]: raw }, null), { status: 'invalid' });
  }
  assert.deepEqual(readLegacyStudyStorage({
    getItem() { throw new Error('Storage off'); }
  }, null), { status: 'unavailable' });
});

test('unrecognised dirty and date metadata do not invent a clean sync state', () => {
  const result = read({ [state]: fixture, [updatedAt]: 'invalid', [dirty]: 'unexpected' }, null);
  assert.equal(result.status, 'ready');
  assert.deepEqual(result.sync, { ownerId: null, updatedAt: null, cloudRevision: null, dirty: 'unknown' });
});

test('the reader detects observed changes to ownership, snapshot or sync metadata', () => {
  for (const [changingKey, first, second] of [
    [owner, 'fixture-account', 'fixture-other'],
    [state, fixture, '{}'],
    [dirty, '0', '1'],
    [revision, 'old', 'new']
  ]) {
    let count = 0;
    const stable = { [owner]: 'fixture-account', [state]: fixture };
    const storage = {
      getItem(key) {
        if (key === changingKey) return count++ === 0 ? first : second;
        return stable[key] ?? null;
      }
    };
    assert.deepEqual(readLegacyStudyStorage(storage, 'fixture-account'), { status: 'changed-during-read' });
  }
});
