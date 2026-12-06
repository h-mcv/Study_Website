import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import { readLegacyCloudStudyState } from '../preview/src/data/legacy-cloud-state.ts';

const fixture = JSON.parse(await fs.readFile(new URL('./fixtures/legacy-flashcard-state.json', import.meta.url), 'utf8'));
const account = 'fixture-account';
const row = { user_id: account, updated_at: '2025-01-01T00:00:00.123456+00:00', state: fixture };

const read = (data, error = null) => readLegacyCloudStudyState({
  async readStudyState(owner) {
    assert.equal(owner, account);
    return { data, error };
  }
}, account, new AbortController().signal);

test('valid legacy cloud state retains exact revision and deck contents', async () => {
  assert.deepEqual(await read(row), {
    status: 'ready', ownerId: account, revision: row.updated_at, snapshot: fixture
  });
});

test('missing, corrupt and unreadable cloud rows have distinct outcomes', async () => {
  assert.deepEqual(await read(null), { status: 'absent' });
  assert.deepEqual(await read(null, new Error('Temporary failure')), { status: 'unavailable' });
  for (const data of [
    undefined,
    { ...row, user_id: 'different-account' },
    { ...row, state: {} },
    { ...row, updated_at: 'invalid' }
  ]) {
    assert.deepEqual(await read(data), { status: 'invalid' });
  }
  assert.deepEqual(await readLegacyCloudStudyState({
    async readStudyState() { throw new Error('Temporary rejection'); }
  }, account, new AbortController().signal), { status: 'unavailable' });
});

test('a late response from an invalidated auth session cannot expose its snapshot', async () => {
  const request = new AbortController();
  const result = await readLegacyCloudStudyState({
    async readStudyState(_owner, signal) {
      assert.equal(signal, request.signal);
      request.abort();
      return { data: row, error: null };
    }
  }, account, request.signal);
  assert.deepEqual(result, { status: 'cancelled' });

  assert.deepEqual(await readLegacyCloudStudyState({
    async readStudyState() { assert.fail('Unexpected request after cancellation'); }
  }, account, request.signal), { status: 'cancelled' });
});
