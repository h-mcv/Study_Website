import assert from 'node:assert/strict';
import test from 'node:test';
import { createStudyHistory } from '../preview/src/data/study-history.ts';

const owner = 'account-a';
const savedAt = '2025-01-03T03:00:00Z';
const row = id => ({ id, user_id: owner, snapshotted_at: savedAt });
const setup = responder => {
  let state = { status: 'account', accountId: owner };
  const listeners = new Set();
  const requests = [];
  const client = {
    from(table) {
      return {
        select(columns) {
          const record = { table, columns, filters: [] };
          requests.push(record);
          const query = {
            eq(key, value) { record.filters.push(['eq', key, value]); return query; },
            lt(key, value) { record.filters.push(['lt', key, value]); return query; },
            order(key, options) { record.order = [key, options]; return query; },
            limit(size) { record.limit = size; return query; },
            abortSignal(signal) { record.signal = signal; return query; },
            async then(resolve, reject) { return Promise.resolve(responder(record)).then(resolve, reject); },
            async maybeSingle() { record.single = true; return responder(record); }
          };
          return query;
        }
      };
    }
  };
  const history = createStudyHistory(client, {
    getSnapshot: () => state,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
  });
  return {
    history, requests, listeners,
    change(next) {
      state = next;
      for (const listener of listeners) listener();
    }
  };
};

test('history lists metadata in bounded owner-scoped pages and fetches only the selected snapshot', async () => {
  const state = { settings: {}, flashcardDecks: [{ id: 'legacy' }] };
  const { history, requests } = setup(request => ({
    data: request.single ? { ...row(2), state }
      : request.filters.some(([operation]) => operation === 'lt') ? [row(1)]
      : Array.from({ length: 11 }, (_, index) => row(11 - index)),
    error: null
  }));
  const first = await history.list();
  assert.equal(first.status, 'ready');
  assert.equal(first.entries.length, 10);
  assert.equal(first.next.id, '2');
  assert.equal(requests[0].table, 'study_state_history');
  assert.equal(requests[0].columns, 'id, user_id, snapshotted_at');
  assert.deepEqual(requests[0].filters, [['eq', 'user_id', owner]]);
  assert.deepEqual(requests[0].order, ['id', { ascending: false }]);
  assert.equal(requests[0].limit, 11);
  const second = await history.list(first.next);
  assert.deepEqual(second.entries.map(entry => entry.id), ['1']);
  assert.equal(second.next, null);
  assert.deepEqual(requests[1].filters, [['eq', 'user_id', owner], ['lt', 'id', '2']]);
  assert.deepEqual(await history.inspect({ ...first.next }), { status: 'blocked' });
  const loaded = await history.inspect(first.next);
  assert.equal(loaded.status, 'ready');
  assert.deepEqual(requests[2].filters, [['eq', 'user_id', owner], ['eq', 'id', '2']]);
  assert.equal(requests[2].columns, 'id, user_id, snapshotted_at, state');
  assert.equal(loaded.backup.deckCount, 1);
  assert.deepEqual(JSON.parse(history.export(loaded.backup)), state);
});

test('foreign rows, duplicate IDs and invalid history payloads are explicit failures', async () => {
  for (const data of [[{ ...row(1), user_id: 'other' }], [row(1), row(1)], [{ ...row(1), id: 2 ** 54 }]]) {
    const { history } = setup(() => ({ data, error: null }));
    assert.deepEqual(await history.list(), { status: 'invalid' });
  }
  const { history } = setup(request => ({
    data: request.single ? { ...row(1), state: { settings: [] } } : [row(1)], error: null
  }));
  const [entry] = (await history.list()).entries;
  assert.deepEqual(await history.inspect(entry), { status: 'invalid' });
});

test('account changes cancel pending history and invalidate old download and page handles', async () => {
  let finish;
  let hold = false;
  const { history, change, requests, listeners } = setup(request => {
    if (hold) return new Promise(resolve => { finish = resolve; });
    return { data: request.single ? { ...row(1), state: { settings: {} } } : [row(1)], error: null };
  });
  const [entry] = (await history.list()).entries;
  const { backup } = await history.inspect(entry);
  hold = true;
  const pending = history.inspect(entry);
  change({ status: 'guest' });
  assert.equal(requests.at(-1).signal.aborted, true);
  finish({ data: { ...row(1), state: { settings: {} } }, error: null });
  assert.deepEqual(await pending, { status: 'cancelled' });
  assert.equal(history.export(backup), null);
  change({ status: 'account', accountId: owner });
  assert.deepEqual(await history.inspect(entry), { status: 'blocked' });
  assert.deepEqual(await history.list(entry), { status: 'blocked' });
  assert.equal(listeners.size, 0);
});
