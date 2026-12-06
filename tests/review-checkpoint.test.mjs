import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createReviewCheckpoint } from '../preview/src/features/flashcards/review-checkpoint.ts';

const fixture = await readFile(new URL('./fixtures/legacy-review-state.json', import.meta.url), 'utf8');
const revision = '2025-01-03T00:00:00.123400Z';
const nextRevision = '2025-01-03T00:00:00.123401Z';
const accountId = 'fixture-account';
const sessionId = 'legacy-session';
const grade = { score: 0.95, feedback: 'Correct', missing: [] };

function baseline(snapshot = JSON.parse(fixture), stamp = revision) {
  return { status: 'account', accountId, cloud: { status: 'ready', ownerId: accountId, revision: stamp, snapshot } };
}

function harness(initial = baseline(), respond = async () => ({ data: nextRevision, error: null })) {
  let state = initial;
  const calls = [];
  const storage = new Map();
  const writer = createReviewCheckpoint({
    async rpc(name, input) {
      calls.push(input);
      assert.equal(name, 'save_study_state');
      return respond(input);
    }
  }, { getSnapshot: () => state }, { getItem: key => storage.get(key) ?? null });
  return { ...writer, calls, storage, change: next => { state = next; } };
}

test('checkpoint saves only the existing question, review session, summary and history', async () => {
  const input = JSON.parse(fixture);
  input.flashcardLearning.sessions = [
    { id: sessionId, totalAnswered: 2, original: true }, { id: 'other', original: true }
  ];
  input.flashcardLearning.savedSessions[0].totalAnswered = 2;
  const original = JSON.parse(JSON.stringify(input));
  const client = harness(baseline(input));
  const ready = client.prepare(sessionId);
  assert.equal(ready.status, 'ready');
  assert.equal(ready.checkpoint.pendingAnswer, 'The answer is four.');
  assert.equal(ready.checkpoint.question.id, 'question-current');
  assert.deepEqual(await client.save(ready.checkpoint, grade), { status: 'saved', revision: nextRevision });
  const [{ p_user_id, p_expected_updated_at, p_state }] = client.calls;
  assert.equal(p_user_id, accountId);
  assert.equal(p_expected_updated_at, revision);
  assert.deepEqual(p_state.settings, original.settings);
  const [unrelated, reviewed] = p_state.flashcardDecks[0].aiQuiz.questions;
  assert.deepEqual(unrelated, original.flashcardDecks[0].aiQuiz.questions[0]);
  assert.equal(reviewed.lastSessionId, 'legacy-review');
  assert.deepEqual(reviewed.sourceRefs, original.flashcardDecks[0].aiQuiz.questions[1].sourceRefs);
  const [saved, untouched] = p_state.flashcardLearning.savedSessions;
  assert.equal(saved.pendingAnswer, 'The answer is four.');
  assert.deepEqual(saved.queueIds, original.flashcardLearning.savedSessions[0].queueIds);
  assert.equal(saved.currentResult.score, grade.score);
  assert.equal(saved.totalAnswered, 3);
  assert.deepEqual(untouched, original.flashcardLearning.savedSessions[1]);
  assert.equal(p_state.flashcardLearning.sessions[0].totalAnswered, 3);
  assert.equal(p_state.flashcardLearning.sessions[0].original, true);
  assert.deepEqual(p_state.flashcardLearning.sessions[1], original.flashcardLearning.sessions[1]);
  const history = p_state.flashcardLearning.reviewHistory;
  assert.deepEqual(history[0], original.flashcardLearning.reviewHistory[0]);
  assert.equal(history[1].id, ready.checkpoint.entryId);
  assert.equal(history[1].questionId, 'question-current');
  assert.equal(history[1].sessionId, sessionId);
  assert.deepEqual(input, original);
  assert.equal(client.storage.size, 0);
});

test('rejects foreign, dirty, broken, fabricated, malformed and stale checkpoints before dispatch', async () => {
  const original = baseline();
  const client = harness(original);
  const { checkpoint } = client.prepare(sessionId);
  assert.deepEqual(await client.save({ ...checkpoint }, grade), { status: 'blocked', reason: 'cursor' });
  assert.deepEqual(await client.save(checkpoint, { ...grade, score: Infinity }), { status: 'blocked', reason: 'grade' });
  client.storage.set('simple-study-v1', fixture);
  client.storage.set('simple-study-v1:userId', accountId);
  client.storage.set('simple-study-v1:dirty', '1');
  assert.deepEqual(await client.save(checkpoint, grade), { status: 'blocked', reason: 'local' });
  client.storage.clear();
  original.cloud.snapshot.flashcardLearning.savedSessions[0].index = 0;
  assert.deepEqual(await client.save(checkpoint, grade), { status: 'blocked', reason: 'cursor' });
  assert.deepEqual(client.prepare('missing-question-session'), { status: 'blocked', reason: 'cursor' });
  client.change({ ...original, accountId: 'other-account' });
  assert.deepEqual(client.prepare(sessionId), { status: 'blocked', reason: 'cloud' });
  assert.deepEqual(await client.save(checkpoint, grade), { status: 'superseded' });
  assert.equal(client.calls.length, 0);
});

test('competing checkpoints cannot overwrite or regrade a saved response', async () => {
  let server = { snapshot: JSON.parse(fixture), stamp: revision };
  const respond = async input => {
    if (server.stamp !== input.p_expected_updated_at) return { data: null, error: null };
    server = { snapshot: input.p_state, stamp: nextRevision };
    return { data: nextRevision, error: null };
  };
  const left = harness(baseline(), respond);
  const right = harness(baseline(), respond);
  const first = left.prepare(sessionId).checkpoint;
  const competing = right.prepare(sessionId).checkpoint;
  assert.equal((await left.save(first, grade)).status, 'saved');
  assert.deepEqual(await right.save(competing, { ...grade, score: 0.1 }), { status: 'conflict' });
  assert.deepEqual(await right.save(competing, grade), { status: 'blocked', reason: 'reload' });
  right.change(baseline(server.snapshot, server.stamp));
  assert.deepEqual(right.prepare(sessionId), { status: 'blocked', reason: 'cursor' });
  assert.equal(server.snapshot.flashcardLearning.reviewHistory.at(-1).id, first.entryId);
  assert.equal(server.snapshot.flashcardLearning.reviewHistory.length, 2);
});

test('late receipt after an account boundary cannot acknowledge or retry a save', async () => {
  let finish;
  const client = harness(baseline(), () => new Promise(resolve => { finish = resolve; }));
  const checkpoint = client.prepare(sessionId).checkpoint;
  const pending = client.save(checkpoint, grade);
  assert.deepEqual(await client.save(checkpoint, grade), { status: 'blocked', reason: 'reload' });
  client.change({ status: 'guest' });
  finish({ data: nextRevision, error: null });
  assert.deepEqual(await pending, { status: 'superseded' });
  assert.deepEqual(await client.save(checkpoint, grade), { status: 'superseded' });
  assert.equal(client.calls.length, 1);
});
