import assert from 'node:assert/strict';
import test from 'node:test';
import { createDraftRecovery } from '../preview/src/features/flashcards/draft-recovery.ts';

function session(status) {
  let state = status;
  const listeners = new Set();
  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change(next) {
      state = next;
      for (const listener of listeners) listener();
    }
  };
}

test('switching identity during a draft read discards the old result and closes the late database', async () => {
  const auth = session({ status: 'account', accountId: 'account-a' });
  const open = {};
  let closed = 0;
  const recovery = createDraftRecovery(auth, {
    indexedDB: { open: () => open },
    storage: { get length() { assert.fail('Cancelled read must skip fallback storage'); } }
  });
  const pending = recovery.reviewAccount('history');
  assert.equal(recovery.getSnapshot().status, 'loading');
  auth.change({ status: 'account-loading' });
  assert.equal(recovery.getSnapshot().status, 'locked');
  auth.change({ status: 'account', accountId: 'account-b' });
  await pending;
  open.result = { close() { closed++; } };
  open.onsuccess();
  assert.equal(closed, 1);
  assert.deepEqual(recovery.getSnapshot(), { status: 'idle' });
  recovery.close();
});

test('restoring a listed manual backup preserves stable IDs and copies unknown fields', async () => {
  const auth = session({ status: 'account', accountId: 'account-a' });
  const snapshot = {
    _backupId: 'manual-1',
    _backupUserId: 'account-a',
    subjectId: 'history',
    mode: 'manual',
    topic: 'Revision',
    cards: [{ id: 'card-1', front: 'Question', back: 'Answer', setting: { order: 1 } }]
  };
  const raw = JSON.stringify(snapshot);
  const recovery = createDraftRecovery(auth, {
    storage: { length: 1, key: () => 'fc-draft-backup:manual-1', getItem: () => raw }
  });
  await recovery.reviewAccount('history');
  recovery.restore('another-backup');
  assert.equal(recovery.getSnapshot().status, 'review');
  recovery.restore(snapshot._backupId);
  const state = recovery.getSnapshot();
  assert.equal(state.status, 'editor');
  assert.deepEqual(state.draft, snapshot);
  state.draft.cards[0].setting.order = 2;
  recovery.back();
  assert.deepEqual(recovery.getSnapshot().drafts[0].snapshot, snapshot);

  auth.change({ status: 'guest' });
  await recovery.reviewAccount('history');
  assert.equal(recovery.getSnapshot().status, 'idle');
  await recovery.reviewUnowned('history');
  assert.deepEqual(recovery.getSnapshot(), { status: 'review', drafts: [], partial: true, unowned: true });
  recovery.close();
});
