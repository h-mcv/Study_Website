import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSupabaseStudyReads } from '../preview/src/data/supabase-study-reader.ts';

const row = userId => ({ user_id: userId, updated_at: '2025-01-02T00:00:00Z', state: { settings: {} } });

function testClient(readRow) {
  return {
    from(table) {
      assert.equal(table, 'study_state');
      return {
        select(columns) {
          assert.equal(columns, 'user_id, updated_at, state');
          return {
            eq(column, accountId) {
              assert.equal(column, 'user_id');
              return {
                abortSignal(signal) {
                  return {
                    maybeSingle: () => readRow(accountId, signal)
                  };
                }
              };
            }
          };
        }
      };
    }
  };
}

test('the Supabase read transport projects only the legacy row fields and filters by owner', async () => {
  const reads = createSupabaseStudyReads(testClient(async (accountId, signal) => {
    assert.equal(accountId, 'fixture-a');
    assert.equal(signal.aborted, false);
    return { data: row('fixture-a'), error: null };
  }));
  assert.deepEqual(await reads.read('fixture-a'), {
    status: 'ready', ownerId: 'fixture-a', revision: '2025-01-02T00:00:00Z', snapshot: { settings: {} }
  });
});

test('a later account read cancels an earlier request even if the transport resolves it anyway', async () => {
  let finishFirst;
  let firstSignal;
  const reads = createSupabaseStudyReads(testClient(async (accountId, signal) => {
    if (accountId === 'fixture-a') {
      firstSignal = signal;
      return new Promise(resolve => { finishFirst = resolve; });
    }
    return { data: row(accountId), error: null };
  }));

  const first = reads.read('fixture-a');
  const second = await reads.read('fixture-b');
  assert.equal(firstSignal.aborted, true);
  assert.equal(second.ownerId, 'fixture-b');

  finishFirst({ data: row('fixture-a'), error: null });
  assert.deepEqual(await first, { status: 'cancelled' });
});

test('sign-out cancellation fences an in-flight reply without starting another read', async () => {
  let finish;
  let requestSignal;
  let requestCount = 0;
  const reads = createSupabaseStudyReads(testClient(async (_accountId, signal) => {
    requestCount++;
    requestSignal = signal;
    return new Promise(resolve => { finish = resolve; });
  }));

  const pending = reads.read('fixture-a');
  reads.cancel();
  assert.equal(requestSignal.aborted, true);
  finish({ data: row('fixture-a'), error: null });
  assert.deepEqual(await pending, { status: 'cancelled' });
  assert.equal(requestCount, 1);
});
