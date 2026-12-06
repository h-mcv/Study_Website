import assert from 'node:assert/strict';
import test from 'node:test';
import { createDraftRecovery } from '../preview/src/features/flashcards/draft-recovery.ts';
import { inspectLegacyDraft } from '../preview/src/features/flashcards/legacy-draft-inspection.ts';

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

test('structured draft inspection preserves raw media while previewing only validated inline raster images', () => {
  const png = 'data:image/png;base64,' + btoa('\x89PNG\r\n\x1a\n');
  const snapshot = {
    mode: 'infoimage', topic: 'Graph practice', notesText: 'Saved private notes',
    cards: [{ id: 'existing', type: 'graph', front: 'Saved graph', board: { shapes: [{ id: 'curve' }] } }],
    reviewCards: [{ id: 'candidate', front: 'Review text', back: 'Answer' }],
    images: [
      { name: 'Raster', dataUrl: png, originalMetadata: 'keep' },
      { name: 'External', dataUrl: 'https://other.example.test/image.png' },
      { name: 'Vector', dataUrl: 'data:image/svg+xml;base64,' + btoa('<svg/>') },
      { name: 'Mislabeled', dataUrl: 'data:image/png;base64,' + btoa('<svg/>') },
      { name: 'Corrupt', dataUrl: 'data:image/png;base64,===A' },
      { name: 'Oversized', dataUrl: 'data:image/png;base64,' + 'A'.repeat(4_000_000) }
    ]
  };
  const backup = { id: 'saved-backup', savedAt: 5, snapshot };
  const before = structuredClone(backup);
  const inspection = inspectLegacyDraft(backup);
  assert.equal(inspection.id, 'saved-backup');
  assert.equal(inspection.notes, 'Saved private notes');
  assert.equal(inspection.cards[0].parts, 1);
  assert.equal(inspection.reviewedCards[0].front, 'Review text');
  assert.deepEqual(inspection.images.map(image => image.url), [png, null, null, null, null, null]);
  assert.deepEqual(backup, before);
  assert.equal(inspectLegacyDraft({ ...backup, snapshot: { mode: 'unknown', images: snapshot.images } }), null);
});
