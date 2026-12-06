import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeckBackupRecovery } from '../preview/src/data/study-deck-backup-recovery.ts';
import { createStudyRecovery } from '../preview/src/data/study-recovery.ts';

const accountId = 'account-a';
const revision = '2025-01-03T00:00:00.123400Z';
const backupKey = 'simple-study-v1:recovery:' + accountId;
const deck = { id: 'legacy', subjectId: 'maths', topic: 'Recovered arithmetic',
  cards: [{ id: 'card-legacy', front: 'Two plus two', back: 'Four', custom: true }] };
const archived = { settings: {}, flashcardDecks: [deck] };

function fixture() {
  const snapshot = {
    settings: { theme: 'dark', communityPublishedIds: ['reserved'] },
    subjects: [{ id: 'maths' }], flashcardDecks: [{ id: 'current', subjectId: 'maths', topic: 'Keep', cards: [] }],
    flashcardDeckTombstones: { removed: 1 }, reviewHistory: [{ id: 'original-review' }]
  };
  const initial = { status: 'account', accountId, cloud: { status: 'ready', ownerId: accountId, revision, snapshot } };
  let state = initial;
  const local = new Map([[backupKey, JSON.stringify(archived)]]);
  const storage = { getItem: key => local.get(key) ?? null };
  const session = { getSnapshot: () => state };
  const device = createStudyRecovery(session, storage);
  const source = { kind: 'device', backup: device.reviewSavedBackup().backup };
  const historyBackup = {};
  const history = { export: handle => handle === historyBackup && state === initial ? JSON.stringify(archived) : null };
  const requests = [];
  let result = { data: '2025-01-03T00:00:00.123401Z', error: null };
  const command = createDeckBackupRecovery({
    async rpc(name, input) {
      assert.equal(name, 'save_study_state');
      requests.push(input);
      return result;
    }
  }, session, storage, device, history);
  return {
    command, snapshot, source, historyBackup, requests, local,
    change: next => { state = next; },
    respond: next => { result = next; }
  };
}

test('only selected independent backup decks are appended and they remain private', async () => {
  const { command, snapshot, source, requests, local } = fixture();
  const backupBefore = local.get(backupKey);
  const { review } = command.prepare(source);
  assert.deepEqual(review.choices, [{ id: deck.id, topic: deck.topic }]);
  assert.deepEqual(await command.restore(review, ['current']), { status: 'blocked', reason: 'selection' });
  assert.equal((await command.restore(review, [deck.id])).status, 'saved');
  assert.deepEqual(requests, [{
    p_user_id: accountId, p_expected_updated_at: revision,
    p_state: { ...snapshot, flashcardDecks: [...snapshot.flashcardDecks, { ...deck, isPrivate: true }] }
  }]);
  assert.equal(local.get(backupKey), backupBefore);
});

test('account or source changes and dirty browser data block archived deck restoration', async () => {
  const { command, source, requests, local, change } = fixture();
  const original = local.get(backupKey);
  const { review } = command.prepare(source);
  local.set(backupKey, original + ' ');
  assert.deepEqual(await command.restore(review, [deck.id]), { status: 'blocked', reason: 'source' });
  local.set(backupKey, original);
  local.set('simple-study-v1', original);
  local.set('simple-study-v1:userId', accountId);
  local.set('simple-study-v1:dirty', '1');
  assert.deepEqual(await command.restore(review, [deck.id]), { status: 'blocked', reason: 'local' });
  change({ status: 'guest' });
  assert.deepEqual(await command.restore(review, [deck.id]), { status: 'superseded' });
  assert.equal(requests.length, 0);
});

test('archived history requires an inspected handle and conflicts require reload', async () => {
  const { command, historyBackup, requests, respond } = fixture();
  assert.deepEqual(command.prepare({ kind: 'history', backup: {} }), { status: 'blocked', reason: 'source' });
  const { review } = command.prepare({ kind: 'history', backup: historyBackup });
  respond({ data: null, error: null });
  assert.deepEqual(await command.restore(review, [deck.id]), { status: 'conflict' });
  assert.deepEqual(await command.restore(review, [deck.id]), { status: 'blocked', reason: 'reload' });
  assert.equal(requests.length, 1);
});
