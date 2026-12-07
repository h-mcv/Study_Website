import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import { createStudySettingsWriter } from '../preview/src/data/study-settings-writer.ts';

const raw = await fs.readFile(new URL('./fixtures/legacy-flashcard-state.json', import.meta.url), 'utf8');
const stateKey = 'simple-study-v1';
const initialRevision = '2025-01-02T00:00:00.123400+00:00';
const nextRevision = '2025-01-02T00:00:00.123401+00:00';
const accountId = 'fixture-account';

function ready(revision = initialRevision) {
  return {
    status: 'account', accountId,
    cloud: { status: 'ready', ownerId: accountId, revision, snapshot: JSON.parse(raw) },
    local: { status: 'absent' }, guestReview: null
  };
}

function fixture({ state = ready(), entries = {}, rpc } = {}) {
  const calls = [];
  const storage = new Map(Object.entries(entries));
  const writer = createStudySettingsWriter({
    async rpc(name, input) {
      calls.push({ name, input });
      return rpc ? rpc(input) : { data: nextRevision, error: null };
    }
  }, { getSnapshot: () => state }, { getItem: key => storage.get(key) ?? null });
  return { ...writer, calls, storage, change: next => { state = next; } };
}

test('the guarded writer changes only sidebar mode and forwards the exact server revision', async () => {
  const original = ready();
  const result = fixture({ state: original });
  assert.deepEqual(await result.setSidebarMode('collapsed'), { status: 'saved', revision: nextRevision });
  const expected = JSON.parse(raw);
  expected.settings.sidebarMode = 'collapsed';
  assert.deepEqual(result.calls, [{
    name: 'save_study_state',
    input: { p_user_id: accountId, p_expected_updated_at: initialRevision, p_state: expected }
  }]);
  assert.deepEqual(original.cloud.snapshot, JSON.parse(raw));
  assert.equal(result.storage.size, 0);
});

test('unverified sessions, absent, malformed or wrong-owner cloud rows never write', async () => {
  const result = fixture({ state: { status: 'restoring' } });
  assert.deepEqual(await result.setSidebarMode('hover'), { status: 'blocked', reason: 'session' });
  assert.deepEqual(await result.setSidebarMode('unexpected'), { status: 'invalid-setting' });
  for (const cloud of [
    { status: 'absent' }, { status: 'invalid' }, { status: 'unavailable' },
    { ...ready().cloud, ownerId: 'other-account' }
  ]) {
    result.change({ ...ready(), cloud });
    assert.deepEqual(await result.setSidebarMode('hover'), { status: 'blocked', reason: 'cloud' });
  }
  assert.deepEqual(result.calls, []);
});

test('the writer rechecks current local work at dispatch time and protects unsynced or unowned snapshots', async () => {
  const result = fixture();
  for (const entries of [
    { [stateKey]: raw },
    { [stateKey]: raw, [stateKey + ':userId']: 'other-account' },
    { [stateKey]: raw, [stateKey + ':userId']: accountId, [stateKey + ':dirty']: 'uncertain' }
  ]) {
    result.storage.clear();
    for (const [key, value] of Object.entries(entries)) result.storage.set(key, value);
    assert.deepEqual(await result.setSidebarMode('expanded'), { status: 'blocked', reason: 'local' });
  }
  result.storage.set(stateKey + ':cloudRevision', initialRevision);
  result.storage.set(stateKey + ':updatedAt', String(Date.parse(initialRevision)));
  result.storage.set(stateKey + ':dirty', '1');
  assert.deepEqual(await result.setSidebarMode('expanded'), { status: 'blocked', reason: 'local' });
  result.storage.delete(stateKey + ':dirty');
  result.storage.delete(stateKey);
  assert.deepEqual(await result.setSidebarMode('expanded'), { status: 'blocked', reason: 'local' });
  result.storage.set(stateKey, JSON.stringify({ ...JSON.parse(raw), unsyncedWork: true }));
  assert.deepEqual(await result.setSidebarMode('expanded'), { status: 'blocked', reason: 'local' });
  assert.deepEqual(result.calls, []);
  result.storage.set(stateKey, raw);
  assert.deepEqual(await result.setSidebarMode('expanded'), { status: 'saved', revision: nextRevision });
  assert.equal(result.calls.length, 1);
  assert.equal(result.storage.get(stateKey), raw);
});

test('duplicate submissions and ambiguous failures require a new verified baseline', async () => {
  let finish;
  const result = fixture({ rpc: () => new Promise(resolve => { finish = resolve; }) });
  const pending = result.setSidebarMode('expanded');
  assert.deepEqual(await result.setSidebarMode('expanded'), { status: 'blocked', reason: 'reload' });
  finish({ data: null, error: 'Connection lost' });
  assert.deepEqual(await pending, { status: 'unconfirmed' });
  assert.deepEqual(await result.setSidebarMode('expanded'), { status: 'blocked', reason: 'reload' });
  const refreshed = ready(nextRevision);
  refreshed.cloud.snapshot.settings.sidebarMode = 'expanded';
  result.change(refreshed);
  assert.deepEqual(await result.setSidebarMode('expanded'), { status: 'unchanged' });
  assert.equal(result.calls.length, 1);
});

test('a revision conflict is surfaced and the writer does not rebase or retry on its own', async () => {
  const result = fixture({ rpc: async () => ({ data: null, error: null }) });
  assert.deepEqual(await result.setSidebarMode('hover'), { status: 'conflict' });
  assert.deepEqual(await result.setSidebarMode('collapsed'), { status: 'blocked', reason: 'reload' });
  assert.equal(result.calls.length, 1);
});

test('a delayed write receipt cannot publish a success for a changed session', async () => {
  let finish;
  const result = fixture({ rpc: () => new Promise(resolve => { finish = resolve; }) });
  const pending = result.setSidebarMode('expanded');
  result.change({ status: 'account-loading' });
  finish({ data: nextRevision, error: null });
  assert.deepEqual(await pending, { status: 'superseded' });
  assert.equal(result.calls.length, 1);
});
