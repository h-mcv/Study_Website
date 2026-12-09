import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import { createStudySession } from '../preview/src/data/study-session.ts';
import { createStudyGuestImport } from '../preview/src/data/study-guest-import.ts';

const fixture = await fs.readFile(new URL('./fixtures/legacy-flashcard-state.json', import.meta.url), 'utf8');
const stateKey = 'simple-study-v1';
const ownerKey = stateKey + ':userId';
const row = user_id => ({ user_id, updated_at: '2025-01-02T00:00:00Z', state: JSON.parse(fixture) });
const turn = () => new Promise(resolve => setImmediate(resolve));

function deferred() {
  let resolve;
  const pending = new Promise(finish => { resolve = finish; });
  return { pending, resolve };
}

function fixtureSession({
  owner = null, initial = null, restore, verify, fetchRow = async id => ({ data: row(id), error: null }),
  connectivity, recoveryId
} = {}) {
  let emit;
  let liveId = initial;
  let unsubscribed = 0;
  let verifications = 0;
  const storageReads = [];
  const queries = [];
  const cache = new Map([[stateKey, fixture]]);
  if (owner !== null) cache.set(ownerKey, owner);
  const auth = {
    getSession: restore ?? (async () => ({ data: { session: liveId ? { user: { id: liveId } } : null }, error: null })),
    getUser: verify ?? (async () => {
      verifications++;
      return { data: { user: liveId ? { id: liveId } : null }, error: null };
    }),
    onAuthStateChange(callback) {
      emit = callback;
      return { data: { subscription: { unsubscribe() { unsubscribed++; } } } };
    }
  };
  const client = {
    auth,
    from(table) {
      assert.equal(table, 'study_state');
      return {
        select(columns) {
          assert.equal(columns, 'user_id, updated_at, state');
          return {
            eq(column, id) {
              assert.equal(column, 'user_id');
              return {
                abortSignal(signal) {
                  return {
                    maybeSingle() {
                      queries.push({ id, signal });
                      return fetchRow(id, signal);
                    }
                  };
                }
              };
            }
          };
        }
      };
    }
  };
  const session = createStudySession(client, { getItem(key) {
    storageReads.push(key);
    return cache.get(key) ?? null;
  } }, connectivity, recoveryId);
  const updates = [];
  session.subscribe(() => updates.push(session.getSnapshot()));
  return {
    session, storageReads, queries, updates, cache,
    unsubscribeCount: () => unsubscribed,
    verificationCount: () => verifications,
    event(name, id) {
      liveId = id;
      emit(name, id ? { user: { id } } : null);
    }
  };
}

function connection(initial) {
  let online = initial;
  const listeners = new Set();
  return {
    isOnline: () => online,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change(connected) {
      online = connected;
      for (const listener of listeners) listener();
    },
    count: () => listeners.size
  };
}

test('a cold offline tab waits for online identity verification before touching cached account data', async () => {
  const connectivity = connection(false);
  const verification = deferred();
  const { session, event, queries, storageReads } = fixtureSession({
    owner: 'fixture-a', initial: 'fixture-a', connectivity, verify: () => verification.pending
  });
  event('SIGNED_IN', 'fixture-a');
  await turn();
  assert.deepEqual(session.getSnapshot(), { status: 'offline' });
  assert.deepEqual(storageReads, []);
  assert.deepEqual(queries, []);
  connectivity.change(true);
  await turn();
  assert.deepEqual(session.getSnapshot(), { status: 'account-loading' });
  assert.deepEqual(storageReads, []);
  verification.resolve({ data: { user: { id: 'fixture-a' } }, error: null });
  await turn();
  assert.equal(session.getSnapshot().status, 'account');
  session.close();
  assert.equal(connectivity.count(), 0);
});

test('offline access retains only verified local work and drops it promptly on an auth change', async () => {
  const connectivity = connection(true);
  const { session, event, cache, storageReads, queries } = fixtureSession({
    owner: 'fixture-a', initial: 'fixture-a', connectivity
  });
  await turn();
  cache.set(stateKey + ':dirty', '1');
  connectivity.change(false);
  const offline = session.getSnapshot();
  assert.equal(offline.status, 'account-offline');
  assert.equal(offline.local.sync.dirty, true);
  assert.equal(Object.hasOwn(offline, 'cloud'), false);
  assert.equal(session.refreshAccount(), false);
  assert.equal(session.reviewGuestWork(), false);
  event('TOKEN_REFRESHED', 'fixture-a');
  assert.equal(session.getSnapshot(), offline);
  const reads = storageReads.length;
  event('SIGNED_IN', 'fixture-b');
  assert.deepEqual(session.getSnapshot(), { status: 'offline' });
  assert.equal(storageReads.length, reads);
  connectivity.change(true);
  await turn();
  assert.equal(session.getSnapshot().accountId, 'fixture-b');
  assert.equal(session.getSnapshot().local.status, 'other-account');
  assert.deepEqual(queries.map(query => query.id), ['fixture-a', 'fixture-b']);
  assert.equal(cache.get(stateKey), fixture);
  session.close();
});

test('going offline cancels cloud loading and a late reply cannot replace the reconnected baseline', async () => {
  const connectivity = connection(true);
  const stale = deferred();
  let reads = 0;
  const { session, queries } = fixtureSession({
    initial: 'fixture-a', connectivity,
    fetchRow: async id => ++reads === 1 ? stale.pending : { data: row(id), error: null }
  });
  await turn();
  assert.equal(session.getSnapshot().status, 'account-loading');
  connectivity.change(false);
  assert.equal(queries[0].signal.aborted, true);
  assert.equal(session.getSnapshot().status, 'offline');
  connectivity.change(true);
  await turn();
  const ready = session.getSnapshot();
  assert.equal(ready.status, 'account');
  stale.resolve({ data: null, error: null });
  await turn();
  assert.equal(session.getSnapshot(), ready);
  session.close();
});

test('an online auth failure requires verification again before revealing prior local work', async () => {
  let available = false;
  const { session, storageReads } = fixtureSession({
    owner: 'fixture-a', initial: 'fixture-a',
    verify: async () => available
      ? { data: { user: { id: 'fixture-a' } }, error: null }
      : { data: { user: null }, error: 'Auth endpoint unavailable' }
  });
  await turn();
  assert.equal(session.getSnapshot().status, 'auth-unavailable');
  assert.equal(storageReads.length, 0);
  available = true;
  assert.equal(session.retryAuth(), true);
  await turn();
  assert.equal(session.getSnapshot().local.status, 'ready');
  session.close();
});

function guestImportFixture(session, cache, rpcResult = async () => ({ data: '2025-01-03T00:00:00Z', error: null })) {
  const calls = [];
  const command = createStudyGuestImport({
    async rpc(name, input) {
      calls.push({ name, input });
      return rpcResult();
    }
  }, session, { getItem: key => cache.get(key) ?? null });
  return { ...command, calls };
}

test('import requires the current explicit review and submits exactly the guest snapshot once', async () => {
  const { session, cache } = fixtureSession({
    initial: 'fixture-a', fetchRow: async () => ({ data: null, error: null })
  });
  const command = guestImportFixture(session, cache);
  await turn();
  assert.deepEqual(await command.confirm(), { status: 'blocked', reason: 'review' });
  assert.equal(session.reviewGuestWork(), true);
  const firstReview = session.getSnapshot().guestReview;
  assert.equal(session.reviewGuestWork(), true);
  const currentReview = session.getSnapshot().guestReview;
  assert.deepEqual(await command.confirm(firstReview), { status: 'blocked', reason: 'review' });
  assert.equal(command.calls.length, 0);
  assert.deepEqual(await command.confirm(currentReview), { status: 'saved', revision: '2025-01-03T00:00:00Z' });
  assert.deepEqual(await command.confirm(currentReview), { status: 'blocked', reason: 'reload' });
  const expected = JSON.parse(fixture);
  expected.flashcardDecks.forEach(deck => { deck.isPrivate = true; });
  assert.deepEqual(command.calls, [{
    name: 'save_study_state',
    input: { p_user_id: 'fixture-a', p_state: expected, p_expected_updated_at: null }
  }]);
  assert.deepEqual([...cache.entries()], [[stateKey, fixture]]);
  session.close();
});

test('a guest snapshot edited, retagged or removed after review is never submitted', async () => {
  const { session, cache } = fixtureSession({
    initial: 'fixture-a', fetchRow: async () => ({ data: null, error: null })
  });
  const command = guestImportFixture(session, cache);
  await turn();
  session.reviewGuestWork();
  const review = session.getSnapshot().guestReview;
  cache.set(stateKey, JSON.stringify({ ...JSON.parse(fixture), futureField: true }));
  assert.deepEqual(await command.confirm(review), { status: 'blocked', reason: 'source' });
  cache.set(stateKey, fixture);
  cache.set(ownerKey, 'fixture-b');
  assert.deepEqual(await command.confirm(review), { status: 'blocked', reason: 'source' });
  cache.delete(ownerKey);
  cache.delete(stateKey);
  assert.deepEqual(await command.confirm(review), { status: 'blocked', reason: 'source' });
  assert.equal(command.calls.length, 0);
  session.close();
});

test('guest import cannot replace an existing, invalid or unavailable cloud row', async () => {
  for (const fetchRow of [
    async id => ({ data: row(id), error: null }),
    async () => ({ data: {}, error: null }),
    async () => ({ data: null, error: 'Network failed' })
  ]) {
    const { session, cache } = fixtureSession({ initial: 'fixture-a', fetchRow });
    const command = guestImportFixture(session, cache);
    await turn();
    assert.equal(session.reviewGuestWork(), true);
    assert.deepEqual(await command.confirm(session.getSnapshot().guestReview), { status: 'blocked', reason: 'destination' });
    assert.equal(command.calls.length, 0);
    session.close();
  }
});

test('connection loss during guest import suppresses the delayed receipt and forces re-review', async () => {
  const connectivity = connection(true);
  const { session, cache } = fixtureSession({
    initial: 'fixture-a', connectivity, fetchRow: async () => ({ data: null, error: null })
  });
  const receipt = deferred();
  const command = guestImportFixture(session, cache, () => receipt.pending);
  await turn();
  session.reviewGuestWork();
  const review = session.getSnapshot().guestReview;
  const pending = command.confirm(review);
  connectivity.change(false);
  assert.deepEqual(await command.confirm(review), { status: 'blocked', reason: 'session' });
  receipt.resolve({ data: '2025-01-03T00:00:00Z', error: null });
  assert.deepEqual(await pending, { status: 'superseded' });
  connectivity.change(true);
  await turn();
  assert.deepEqual(await command.confirm(review), { status: 'blocked', reason: 'review' });
  assert.equal(command.calls.length, 1);
  assert.equal(cache.get(stateKey), fixture);
  session.close();
});

test('restoration verifies the account before any private read and exposes both sources separately', async () => {
  const validated = deferred();
  const { session, queries, storageReads, updates } = fixtureSession({
    owner: 'fixture-a', initial: 'fixture-a', verify: () => validated.pending
  });
  assert.equal(session.getSnapshot().status, 'restoring');
  await turn();
  assert.equal(session.getSnapshot().status, 'account-loading');
  assert.deepEqual(queries, []);
  assert.deepEqual(storageReads, []);
  validated.resolve({ data: { user: { id: 'fixture-a' } }, error: null });
  await turn();
  const snapshot = session.getSnapshot();
  assert.equal(snapshot.status, 'account');
  assert.equal(snapshot.accountId, 'fixture-a');
  assert.equal(snapshot.local.status, 'ready');
  assert.equal(snapshot.cloud.ownerId, 'fixture-a');
  assert.deepEqual(queries.map(query => query.id), ['fixture-a']);
  assert.deepEqual(updates.map(update => update.status), ['account-loading', 'account']);
  session.close();
});

test('a failed restore is distinct from a guest and a mismatched user verification never reads data', async () => {
  const failed = fixtureSession({ restore: async () => {
    throw new Error('Auth offline');
  } });
  failed.event('INITIAL_SESSION', null);
  const mismatch = fixtureSession({
    initial: 'fixture-a', owner: 'fixture-a',
    verify: async () => ({ data: { user: { id: 'fixture-b' } }, error: null })
  });
  const guest = fixtureSession();
  await turn();
  for (const result of [failed, mismatch]) {
    assert.equal(result.session.getSnapshot().status, 'auth-unavailable');
    assert.deepEqual(result.storageReads, []);
    assert.deepEqual(result.queries, []);
    result.session.close();
  }
  assert.equal(guest.session.getSnapshot().status, 'guest');
  assert.equal(guest.session.getSnapshot().local.status, 'ready');
  guest.session.close();
});

test('an auth event invalidates a delayed restore, and a late cloud reply cannot replace another account', async () => {
  const restore = deferred();
  const firstCloud = deferred();
  const result = fixtureSession({
    owner: 'fixture-a', restore: () => restore.pending,
    fetchRow: async id => id === 'fixture-a' ? firstCloud.pending : { data: row(id), error: null }
  });
  result.event('SIGNED_IN', 'fixture-a');
  await turn();
  assert.equal(result.queries[0].id, 'fixture-a');
  result.event('SIGNED_IN', 'fixture-b');
  assert.deepEqual(result.session.getSnapshot(), { status: 'account-loading' });
  assert.equal(result.queries[0].signal.aborted, true);
  restore.resolve({ data: { session: { user: { id: 'fixture-a' } } }, error: null });
  firstCloud.resolve({ data: row('fixture-a'), error: null });
  await turn();
  const snapshot = result.session.getSnapshot();
  assert.equal(snapshot.accountId, 'fixture-b');
  assert.deepEqual(snapshot.local, { status: 'other-account' });
  assert.equal(snapshot.cloud.ownerId, 'fixture-b');
  assert.deepEqual(result.queries.map(query => query.id), ['fixture-a', 'fixture-b']);
  assert.ok(result.updates.every(update => update.status !== 'account' || update.accountId === 'fixture-b'));
  result.session.close();
});

test('sign-out immediately drops private state, and focus/refresh events do not repeat a settled same-user read', async () => {
  const result = fixtureSession({ owner: 'fixture-a', initial: 'fixture-a' });
  const ignored = [];
  const unsubscribe = result.session.subscribe(() => ignored.push('notification'));
  unsubscribe();
  await turn();
  assert.equal(result.session.getSnapshot().status, 'account');
  result.event('TOKEN_REFRESHED', 'fixture-a');
  result.event('SIGNED_IN', 'fixture-a');
  await turn();
  assert.equal(result.verificationCount(), 1);
  assert.equal(result.queries.length, 1);
  result.event('SIGNED_OUT', null);
  assert.deepEqual(result.session.getSnapshot(), { status: 'guest', local: { status: 'other-account' } });
  assert.deepEqual(ignored, []);
  result.session.close();
  result.session.close();
  assert.equal(result.unsubscribeCount(), 1);
});

test('unsigned guest work stays separate until review is requested and review never claims storage', async () => {
  const result = fixtureSession({
    initial: 'fixture-a',
    fetchRow: async () => ({ data: null, error: 'Offline' })
  });
  await turn();
  const before = result.session.getSnapshot();
  assert.deepEqual(before.local, { status: 'guest-import-required' });
  assert.deepEqual(before.cloud, { status: 'unavailable' });
  assert.equal(before.guestReview, null);
  assert.equal(result.session.reviewGuestWork(), true);
  assert.deepEqual(result.session.getSnapshot().guestReview.snapshot, JSON.parse(fixture));
  assert.deepEqual([...result.cache], [[stateKey, fixture]]);
  result.event('SIGNED_IN', 'fixture-b');
  assert.equal(result.session.reviewGuestWork(), false);
  await turn();
  assert.equal(result.session.getSnapshot().guestReview, null);
  result.session.close();
});

test('password recovery and disposal invalidate outstanding data reads', async () => {
  const cloud = deferred();
  const result = fixtureSession({ initial: 'fixture-a', fetchRow: () => cloud.pending });
  await turn();
  result.event('PASSWORD_RECOVERY', 'fixture-a');
  assert.deepEqual(result.session.getSnapshot(), { status: 'password-recovery' });
  assert.equal(result.queries[0].signal.aborted, true);
  result.event('TOKEN_REFRESHED', 'fixture-a');
  cloud.resolve({ data: row('fixture-a'), error: null });
  await turn();
  assert.deepEqual(result.session.getSnapshot(), { status: 'password-recovery' });
  assert.equal(result.queries.length, 1);
  result.session.close();
  result.event('SIGNED_IN', 'fixture-b');
  await turn();
  assert.deepEqual(result.session.getSnapshot(), { status: 'closed' });
  assert.equal(result.queries.length, 1);
});

test('explicit account refresh re-verifies identity and replaces a failed cloud read', async () => {
  let offline = true;
  const result = fixtureSession({
    initial: 'fixture-a',
    fetchRow: async id => offline ? { data: null, error: 'Offline' } : { data: row(id), error: null }
  });
  assert.equal(result.session.refreshAccount(), false);
  await turn();
  assert.deepEqual(result.session.getSnapshot().cloud, { status: 'unavailable' });
  offline = false;
  assert.equal(result.session.refreshAccount(), true);
  assert.deepEqual(result.session.getSnapshot(), { status: 'account-loading' });
  assert.equal(result.session.refreshAccount(), false);
  await turn();
  assert.equal(result.session.getSnapshot().cloud.status, 'ready');
  assert.equal(result.verificationCount(), 2);
  assert.equal(result.queries.length, 2);
  result.session.close();
});

test('confirmed initial account state becomes ready without allowing a stale account to accept it', async()=>{
  const {session,event}=fixtureSession({initial:'fixture-a',fetchRow:async()=>({data:null,error:null})});
  await turn();
  const baseline=session.getSnapshot();
  assert.equal(baseline.cloud.status,'absent');
  const data={settings:{},flashcardDecks:[]};
  const revision='2025-01-03T00:00:00Z';
  assert.equal(session.acceptConfirmedWrite(baseline,data,revision),true);
  assert.deepEqual(session.getSnapshot().cloud,{status:'ready',ownerId:'fixture-a',snapshot:data,revision});
  event('SIGNED_OUT',null);
  assert.equal(session.acceptConfirmedWrite(baseline,data,revision),false);
  session.close();
});

test('a restored recovery session does not read study records until a different verified account signs in',async()=>{
  const result=fixtureSession({initial:'fixture-a',recoveryId:'fixture-a'});
  await turn();
  assert.equal(result.session.getSnapshot().status,'password-recovery');
  assert.equal(result.session.recoveryIdentity(),'fixture-a');
  assert.equal(result.queries.length,0);
  result.event('TOKEN_REFRESHED','fixture-a');
  await turn();
  assert.equal(result.queries.length,0);
  result.event('SIGNED_OUT',null);
  assert.equal(result.session.recoveryIdentity(),null);
  result.event('SIGNED_IN','fixture-b');
  await turn();
  assert.equal(result.session.getSnapshot().accountId,'fixture-b');
  assert.deepEqual(result.queries.map(q=>q.id),['fixture-b']);
  result.session.close();
});
