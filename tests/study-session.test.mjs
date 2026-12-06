import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import { createStudySession } from '../preview/src/data/study-session.ts';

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
  owner = null, initial = null, restore, verify, fetchRow = async id => ({ data: row(id), error: null })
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
  } });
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
  assert.deepEqual(result.session.getSnapshot().guestReview, JSON.parse(fixture));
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
