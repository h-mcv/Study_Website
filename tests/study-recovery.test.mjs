import assert from 'node:assert/strict';
import test from 'node:test';
import { createStudyRecovery, sameStudyData, reviewStudyDeviceCopy } from '../preview/src/data/study-recovery.ts';

const accountId = 'account-a';
const revision = '2025-01-03T00:00:00.123400Z';
const concurrent = '2025-01-03T00:00:00.123401Z';
const browser = { settings: { theme: 'dark', nested: { first: 1, second: 2 } }, deckOrder: ['a', 'b'], deviceNote: 'Keep' };
const cloud = { settings: { nested: { second: 2, first: 1 }, theme: 'dark' }, deckOrder: ['b', 'a'], accountNote: 'Keep' };
const account = (snapshot = cloud, version = revision) => ({
  status: 'account', accountId, cloud: { status: 'ready', ownerId: accountId, revision: version, snapshot }
});
const local = (snapshot = browser, cloudRevision = revision) => ({
  status: 'ready', snapshot, sync: { ownerId: accountId, dirty: true, cloudRevision }
});

test('comparison ignores JSON object key order and preserves array order and missing-field distinctions', () => {
  assert.equal(sameStudyData(browser.settings, cloud.settings), true);
  assert.equal(sameStudyData(browser.deckOrder, cloud.deckOrder), false);
  assert.equal(sameStudyData({ value: null }, {}), false);
  assert.deepEqual(reviewStudyDeviceCopy(account(), local()), {
    status: 'same-revision',
    differences: [
      { domain: 'accountNote', kind: 'account-only' },
      { domain: 'deckOrder', kind: 'different' },
      { domain: 'deviceNote', kind: 'device-only' }
    ]
  });
  assert.equal(reviewStudyDeviceCopy(account(cloud, concurrent), local()).status, 'diverged');
  assert.equal(reviewStudyDeviceCopy(account(), local(browser, null)).status, 'diverged');
  assert.equal(reviewStudyDeviceCopy(account({ ...browser, settings: cloud.settings }, concurrent), local()).status, 'same-data');
});

test('comparison requires a verified owner and exposes the correct offline or unavailable state', () => {
  assert.equal(reviewStudyDeviceCopy({ status: 'guest' }, local()), null);
  assert.equal(reviewStudyDeviceCopy(account(), { ...local(), sync: { ...local().sync, ownerId: 'other' } }), null);
  const clean = { ...local(), sync: { ...local().sync, dirty: false } };
  assert.equal(reviewStudyDeviceCopy(account(), clean).status, 'same-revision');
  assert.equal(reviewStudyDeviceCopy(account(browser), clean), null);
  assert.equal(reviewStudyDeviceCopy(account(cloud, concurrent), clean), null);
  assert.equal(reviewStudyDeviceCopy({ status: 'account-offline', accountId }, local()).status, 'offline');
  assert.equal(reviewStudyDeviceCopy({ ...account(), cloud: { status: 'unavailable' } }, local()).status, 'cloud-unavailable');
});

test('export requires the current owned review and preserves the dirty device bytes and metadata', () => {
  const raw = JSON.stringify(browser);
  const storage = new Map([
    ['simple-study-v1', raw], ['simple-study-v1:userId', accountId],
    ['simple-study-v1:dirty', '1'], ['simple-study-v1:cloudRevision', revision]
  ]);
  let state = account();
  const recovery = createStudyRecovery({ getSnapshot: () => state }, { getItem: key => storage.get(key) ?? null });
  const review = recovery.review();
  const before = [...storage];
  assert.ok(review);
  assert.equal(recovery.export({ ...review }), null);
  assert.equal(recovery.export(review), raw);
  assert.deepEqual([...storage], before);
  storage.set('simple-study-v1', JSON.stringify({ ...browser, newerWork: true }));
  assert.equal(recovery.export(review), null);
  storage.set('simple-study-v1', raw);
  storage.delete('simple-study-v1:dirty');
  assert.equal(recovery.export(review), null);
  const unmarked = recovery.review();
  assert.ok(unmarked);
  assert.equal(recovery.export(unmarked), raw);
  storage.set('simple-study-v1:userId', 'account-b');
  assert.equal(recovery.export(unmarked), null);
  assert.equal(recovery.export(review), null);
  storage.set('simple-study-v1:userId', accountId);
  state = { status: 'guest' };
  assert.equal(recovery.export(review), null);
  assert.equal(recovery.review(), null);
});

test('the legacy recovery slot stays separate from the active cache and belongs to the verified account', () => {
  const raw = JSON.stringify({ settings: {}, flashcardDecks: [{ id: 'legacy' }] }, null, 2);
  const slots = new Map([
    ['simple-study-v1', JSON.stringify(browser)],
    ['simple-study-v1:recovery:account-a', raw],
    ['simple-study-v1:recovery:account-b', '{']
  ]);
  let state = { status: 'account-offline', accountId };
  const recovery = createStudyRecovery({ getSnapshot: () => state }, { getItem: key => slots.get(key) ?? null });
  const result = recovery.reviewSavedBackup();
  assert.equal(result.status, 'ready');
  assert.equal(result.backup.deckCount, 1);
  assert.equal(recovery.exportSavedBackup(result.backup), raw);
  slots.set('simple-study-v1:recovery:account-a', raw + ' ');
  assert.equal(recovery.exportSavedBackup(result.backup), null);
  state = { status: 'account-offline', accountId: 'account-b' };
  assert.deepEqual(recovery.reviewSavedBackup(), { status: 'invalid' });
  assert.equal(recovery.exportSavedBackup(result.backup), null);
  state = { status: 'guest' };
  assert.deepEqual(recovery.reviewSavedBackup(), { status: 'unavailable' });
  assert.equal(slots.get('simple-study-v1'), JSON.stringify(browser));
});
