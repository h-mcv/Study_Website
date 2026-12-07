import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readStagingAuthConfig } from '../browser/staging-auth-config.mjs';

const staging = 'qsvttqhjbrxoqynwvqwt';
if (process.env.STUDY_STAGING_PROJECT_REF !== staging) throw new Error('This mutating check is restricted to StudyLC staging.');
const config = readStagingAuthConfig(process.env, new Set(['rlwfxvnwekkyfslxltus']));
for (const credentials of [config.first, config.second]) {
  if (!/^studylc-smoke-[ab]-[0-9a-f]{12}@example\.test$/.test(credentials.email)) {
    throw new Error('Use only the disposable StudyLC smoke-test accounts.');
  }
}

async function request(path, { method = 'GET', token, body, prefer } = {}) {
  const response = await fetch(config.origin + path, {
    method, redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: {
      apikey: config.key, ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(prefer ? { Prefer: prefer } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const result = await response.text();
  return { status: response.status, data: result ? JSON.parse(result) : null };
}

async function signIn(credentials) {
  const result = await request('/auth/v1/token?grant_type=password', { method: 'POST', body: credentials });
  assert.equal(result.status, 200, 'Fixture login failed');
  assert.equal(result.data.user.email, credentials.email);
  return { token: result.data.access_token, id: result.data.user.id };
}

const [a, b] = await Promise.all([signIn(config.first), signIn(config.second)]);
assert.notEqual(a.id, b.id);

async function readOwnState(owner) {
  const result = await request('/rest/v1/study_state?select=user_id,updated_at,state&user_id=eq.' + owner.id, owner);
  assert.equal(result.status, 200);
  assert.equal(result.data.length, 1);
  assert.equal(result.data[0].user_id, owner.id);
  assert.ok(result.data[0].state.tasks?.[0]?.id.startsWith('fixture-'));
  return result.data[0];
}

function save(actor, row, state, expected = row.updated_at) {
  return request('/rest/v1/rpc/save_study_state', {
    method: 'POST', token: actor?.token,
    body: { p_user_id: row.user_id, p_state: state, p_expected_updated_at: expected }
  });
}

const [originalA, originalB] = await Promise.all([readOwnState(a), readOwnState(b)]);
for (const [owner, other] of [[a, b], [b, a]]) {
  for (const table of ['study_state', 'study_state_history']) {
    const [own, foreign] = await Promise.all([
      request('/rest/v1/' + table + '?select=user_id&user_id=eq.' + owner.id, owner),
      request('/rest/v1/' + table + '?select=user_id&user_id=eq.' + other.id, owner)
    ]);
    assert.equal(own.status, 200);
    assert.ok(own.data.length >= 1);
    assert.equal(foreign.status, 200);
    assert.deepEqual(foreign.data, []);
  }
}

const changed = { ...originalA.state, settings: { ...originalA.state.settings, sidebarMode: 'collapsed' } };
assert.ok((await save(b, originalA, changed)).status >= 400, 'Foreign save was accepted');
assert.ok((await save(null, originalA, changed)).status >= 400, 'Anonymous save was accepted');
const winning = await save(a, originalA, changed);
assert.equal(winning.status, 200);
assert.ok(typeof winning.data === 'string' && winning.data !== originalA.updated_at);
try {
  const stale = await save(a, originalA, originalA.state);
  assert.deepEqual(stale, { status: 200, data: null });
  assert.deepEqual(await save(a, originalA, originalA.state, null), { status: 200, data: null });
  const latest = await readOwnState(a);
  assert.deepEqual(latest.state, changed);
  assert.equal(latest.updated_at, winning.data);
  assert.deepEqual(await readOwnState(b), originalB);
} finally {
  const restored = await save(a, originalA, originalA.state, winning.data);
  assert.equal(restored.status, 200);
  assert.ok(typeof restored.data === 'string', 'Fixture restore lost its revision');
}
console.log('Verified hosted compare-and-swap, anonymous and foreign write denial, and account-only state and history.');

const shareCode = randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase();
const shared = await request('/rest/v1/shared_flashcard_sets', {
  method: 'POST', token: a.token,
  body: { share_code: shareCode, topic: 'Synthetic shared deck', deck_snapshot: { cards: [{ front: 'One', back: 'Two' }] } }
});
assert.equal(shared.status, 201);
for (const [actor, count] of [[a, 1], [b, 0]]) {
  const listing = await request('/rest/v1/shared_flashcard_sets?select=owner_id,deck_snapshot&share_code=eq.' + shareCode, actor);
  assert.equal(listing.status, 200);
  assert.equal(listing.data.length, count);
}

const deck = {
  owner_id: a.id, deck_id: 'smoke-' + randomUUID(), owner_name: 'Synthetic student', subject_name: 'Maths', topic: 'Synthetic published deck',
  card_count: 1, snapshot: { cards: [{ id: 'legacy-id', front: 'One', back: 'Two' }] }, updated_at: new Date().toISOString()
};
const community = '/rest/v1/community_decks';
const upsert = (owner, body) => request(community + '?on_conflict=owner_id,deck_id', {
  method: 'POST', token: owner.token, prefer: 'resolution=merge-duplicates,return=representation', body
});
const created = await upsert(a, deck);
assert.equal(created.status, 201);
const copyId = created.data[0].id;
const updated = await upsert(a, { ...deck, topic: 'Synthetic updated published deck' });
assert.equal(updated.status, 200);
assert.equal(updated.data[0].id, copyId);
assert.ok((await upsert(b, deck)).status >= 400, 'Cross-owner publish was accepted');
const published = await request(community + '?select=id,snapshot&id=eq.' + copyId, b);
assert.deepEqual(published, { status: 200, data: [{ id: copyId, snapshot: deck.snapshot }] });
assert.ok((await request(community + '?select=id&id=eq.' + copyId)).status >= 400, 'Anonymous listing was accepted');
const foreignUpdate = await request(community + '?id=eq.' + copyId, {
  method: 'PATCH', token: b.token, prefer: 'return=representation', body: { topic: 'Unexpected update' }
});
assert.deepEqual(foreignUpdate, { status: 200, data: [] });
const foreignDelete = await request(community + '?id=eq.' + copyId, { method: 'DELETE', token: b.token, prefer: 'return=representation' });
assert.deepEqual(foreignDelete, { status: 200, data: [] });
const count = await request('/rest/v1/rpc/increment_community_copies', { method: 'POST', token: b.token, body: { p_id: copyId } });
assert.equal(count.status, 204);
const final = await request(community + '?select=topic,copies&id=eq.' + copyId, a);
assert.deepEqual(final, { status: 200, data: [{ topic: 'Synthetic updated published deck', copies: 1 }] });
assert.equal((await request(community + '?id=eq.' + copyId, { method: 'DELETE', token: a.token })).status, 204);
console.log('Verified legacy owner-only share recovery and Community publish, browse, copy count and owner-only mutation.');
