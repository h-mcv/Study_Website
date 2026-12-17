import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createStudyAiJson } from '../preview/src/data/study-ai-json.ts';
import { createReviewCheckpoint } from '../preview/src/features/flashcards/review-checkpoint.ts';
import { createShortAnswerReview } from '../preview/src/features/flashcards/short-answer-review.ts';

const fixture = await readFile(new URL('./fixtures/legacy-review-state.json', import.meta.url), 'utf8');
const envelope = text => ({ candidates: [{ content: { parts: [{ text }] } }] });
const success = { score: 0.9, feedback: 'Correct', missing: [] };
const successReply = { data: envelope(JSON.stringify(success)), error: null };
const revision = '2025-01-03T00:00:00.123400Z';

function setup(respond = async () => successReply) {
  const accountId = 'fixture-account';
  const snapshot = JSON.parse(fixture);
  const question = snapshot.flashcardDecks[0].aiQuiz.questions[1];
  question.answer = 'Four';
  question.rubric = ['Recognise four as the sum.'];
  const initial = { status: 'account', accountId, cloud: { status: 'ready', ownerId: accountId, revision, snapshot } };
  let state = initial;
  const listeners = new Set();
  const requests = [];
  const writes = [];
  const session = {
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
  const request = createStudyAiJson({
    async invoke(name, options) {
      requests.push({ name, options });
      return respond();
    }
  }, session);
  const checkpoints = createReviewCheckpoint({
    async rpc(name, payload) {
      writes.push({ name, payload });
      return { data: '2025-01-03T00:00:00.123401Z', error: null };
    }
  }, session, { getItem: () => null });
  return {
    initial, session, requests, writes, checkpoints, request,
    grade: createShortAnswerReview(request, checkpoints), listeners
  };
}

test('isolated marking sends only the question, rubric and answer and requires a separate save', async () => {
  const client = setup(async () => ({
    data: envelope('```json\n' + JSON.stringify({ ...success, tool: { action: 'save' } }) + '\n```'), error: null
  }));
  const { checkpoint } = client.checkpoints.prepare('legacy-session');
  const result = await client.grade(checkpoint);
  assert.deepEqual(result, { status: 'ready', value: success });
  assert.equal(client.requests.length, 1);
  const [{ name, options }] = client.requests;
  assert.equal(name, 'ai-chat');
  assert.deepEqual(JSON.parse(options.body.contents[0].parts[0].text), {
    type: 'short',
    question: 'What is two plus two?',
    modelAnswer: 'Four',
    rubric: ['Recognise four as the sum.'],
    studentAnswer: 'The answer is four.'
  });
  assert.equal(Object.hasOwn(options.body, 'tools'), false);
  assert.equal(client.writes.length, 0);
  assert.equal((await client.checkpoints.save(checkpoint, result.value)).status, 'saved');
  assert.equal(client.writes.length, 1);
  assert.equal(client.listeners.size, 0);
});

test('malformed provider output and service errors never become grades or trigger more requests', async () => {
  for (const [response, expected] of [
    [{ data: envelope('{"score":"90","feedback":"Correct","missing":[]}'), error: null }, 'invalid-response'],
    [{ data: envelope('{"score":3,"feedback":"Correct","missing":[]}'), error: null }, 'invalid-response'],
    [{ data: envelope('<script>anything</script>'), error: null }, 'invalid-response'],
    [{ data: { candidates: [{ content: { parts: [{ functionCall: { name: 'save' } }] } }] }, error: null }, 'invalid-response'],
    [{ data: null, error: { context: { status: 429 }, message: 'raw provider detail' } }, 'rate-limited'],
    [{ data: { status: 503, error: 'raw provider detail' }, error: null }, 'unavailable']
  ]) {
    const client = setup(async () => response);
    const { checkpoint } = client.checkpoints.prepare('legacy-session');
    assert.deepEqual(await client.grade(checkpoint), { status: expected });
    assert.equal(client.requests.length, 1);
    assert.equal(client.writes.length, 0);
  }
});

test('sign-out cancels pending responses and a stale checkpoint cannot send another account’s answer', async () => {
  let finish;
  const client = setup(() => new Promise(resolve => { finish = resolve; }));
  const { checkpoint } = client.checkpoints.prepare('legacy-session');
  const pending = client.grade(checkpoint);
  client.session.change({ status: 'guest' });
  assert.deepEqual(await pending, { status: 'cancelled' });
  client.session.change({ ...client.initial, accountId: 'other-account' });
  assert.deepEqual(await client.grade(checkpoint), { status: 'blocked' });
  finish(successReply);
  assert.equal(client.requests.length, 1);
  assert.equal(client.listeners.size, 0);
  assert.equal(client.writes.length, 0);
});

test('oversized input, unsupported formats and aborted calls never dispatch', async () => {
  const client = setup();
  const control = new AbortController();
  control.abort();
  assert.deepEqual(await client.request({ system: 'Mark', text: 'answer' }, value => value, control.signal),
    { status: 'cancelled' });
  assert.deepEqual(await client.request({ system: 'Mark', text: 'x'.repeat(24_001) }, value => value),
    { status: 'invalid-request' });
  client.initial.cloud.snapshot.flashcardDecks[0].aiQuiz.questions[1].type = 'diagram_draw';
  const { checkpoint } = client.checkpoints.prepare('legacy-session');
  assert.deepEqual(await client.grade(checkpoint), { status: 'invalid-request' });
  assert.equal(client.requests.length, 0);
});

test('reasoning parts do not corrupt the final JSON response',async()=>{
 const client=setup(async()=>({data:{candidates:[{content:{parts:[{thought:true,text:'Internal draft, not JSON'},{text:JSON.stringify(success)}]}}]},error:null}));
 const {checkpoint}=client.checkpoints.prepare('legacy-session');
 assert.deepEqual(await client.grade(checkpoint),{status:'ready',value:success});
});
