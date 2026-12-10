import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAccountStudyWriter } from '../preview/src/data/account-study-writer.ts';
import { createAccountPlannerRepository } from '../preview/src/features/planner/planner-repository.ts';
import { applyFlashcardCommand } from '../preview/src/features/flashcards/flashcard-commands.ts';
import { applyStoredStudyCommand } from '../preview/src/features/flashcards/stored-study-commands.ts';
import { readLegacyReviewSessions } from '../preview/src/features/flashcards/legacy-review-sessions.ts';

const first = '2027-01-03T11:00:00.123400+00:00';
const next = '2027-01-03T11:00:00.123401+00:00';
const raw = { settings: {}, flashcardDecks: [], unknown: { keep: true } };
const createAccount = (revision = first) => ({
  status: 'account', accountId: 'staging-a', cloud: { status: 'ready', ownerId: 'staging-a', revision, snapshot: raw }
});

function fixture(dispatch) {
  let state = createAccount();
  let writes = 0;
  const storage = new Map();
  const session = {
    subscribe: () => () => {},
    getSnapshot: () => state,
    refreshAccount: () => true,
    acceptConfirmedWrite(baseline, snapshot, revision) {
      if (state !== baseline) return false;
      state = { ...baseline, cloud: { ...baseline.cloud, status: 'ready', ownerId: baseline.accountId, snapshot, revision } };
      return true;
    }
  };
  const writer = createAccountStudyWriter({ rpc(...args) { writes++; return dispatch(...args); } },
    session, { getItem: key => storage.get(key) ?? null });
  return { writer, session, storage, writes: () => writes, change: value => { state = value; } };
}

test('planner and flashcard commands share a single consumed revision and publish only a confirmed save', async () => {
  let complete;
  let call;
  const env = fixture((name, input) => {
    call = { name, input };
    return new Promise(resolve => { complete = resolve; });
  });
  const planner = createAccountPlannerRepository(env.session, env.writer);
  const started = planner.commit(first, { kind: 'save-subject', title: 'Maths' });
  assert.equal((await env.writer.commit(first, snapshot => ({ snapshot }))).status, 'reload');
  complete({ data: next, error: null });
  assert.equal((await started).status, 'saved');
  assert.equal(call.name, 'save_study_state');
  assert.equal(call.input.p_expected_updated_at, first);
  assert.deepEqual(call.input.p_state.unknown, raw.unknown);
  assert.equal((await planner.load()).data.subjects[0].name, 'Maths');
  assert.equal((await env.writer.commit(first, snapshot => ({ snapshot }))).status, 'conflict');
  assert.equal(env.writes(), 1);
});

test('dirty local state, ambiguous receipts and identity changes never dispatch twice or publish another account’s data', async () => {
  let complete;
  const env = fixture(() => new Promise(resolve => { complete = resolve; }));
  for (const [key, value] of Object.entries({
    'simple-study-v1': JSON.stringify(raw), 'simple-study-v1:userId': 'staging-a',
    'simple-study-v1:updatedAt': String(Date.parse(first)), 'simple-study-v1:cloudRevision': first,
    'simple-study-v1:dirty': '1'
  })) env.storage.set(key, value);
  const change = snapshot => ({ snapshot: { ...snapshot, test: true } });
  assert.equal((await env.writer.commit(first, change)).status, 'rejected');
  assert.equal(env.writes(), 0);
  env.storage.clear();
  const unclear = env.writer.commit(first, change);
  complete({ data: null, error: { message: 'Receipt lost' } });
  assert.equal((await unclear).status, 'unconfirmed');
  assert.equal((await env.writer.commit(first, change)).status, 'reload');
  assert.equal(env.session.getSnapshot().cloud.snapshot.test, undefined);
  env.change(createAccount(next));
  const pending = env.writer.commit(next, change);
  env.change({ status: 'guest' });
  complete({ data: '2027-01-03T11:00:00.123402+00:00', error: null });
  assert.equal((await pending).status, 'superseded');
  assert.equal(env.session.getSnapshot().status, 'guest');
});

test('private deck text editing preserves IDs, other formats and metadata', () => {
  const snapshot = { settings: {}, tasks: [{ id: 'planner-task' }], flashcardDecks: [
    { id: 'deck', subjectId: '', isPrivate: true, topic: 'Old name', extra: { retain: true }, cards: [
      { id: 'text', front: 'Old prompt', back: 'Old answer', secId: 'same-section' },
      { id: 'structured', type: 'graph', front: 'Diagram', back: 'Graph', data: { board: { shapes: [] } } }
    ] },
    { id: 'public', subjectId: '', topic: 'Published deck', cards: [{ id: 'public-card', front: 'Public', back: 'Published' }] }
  ] };
  const patched = applyFlashcardCommand(snapshot, {
    kind: 'save-card', deckId: 'deck', cardId: 'text', front: 'New prompt', back: 'New answer'
  }).snapshot;
  assert.equal(patched.flashcardDecks[0].cards[0].id, 'text');
  assert.equal(patched.flashcardDecks[0].cards[0].secId, 'same-section');
  assert.deepEqual(patched.flashcardDecks[0].cards[1], snapshot.flashcardDecks[0].cards[1]);
  assert.deepEqual(patched.flashcardDecks[0].extra, { retain: true });
  assert.deepEqual(patched.tasks, snapshot.tasks);
  assert.equal(snapshot.flashcardDecks[0].cards[0].front, 'Old prompt');
  assert.ok(applyFlashcardCommand(snapshot, { kind: 'rename-deck', deckId: 'public', topic: 'Other' }).error);
  assert.ok(applyFlashcardCommand(snapshot, {
    kind: 'save-card', deckId: 'deck', cardId: 'structured', front: 'Prompt', back: 'Wrong format'
  }).error);
  assert.equal(applyFlashcardCommand(raw, {
    kind: 'create-deck', topic: 'New', front: 'Prompt', back: 'Answer', subjectId: ''
  }).snapshot.flashcardDecks[0].isPrivate, true);
});

test('saved practice checkpoints, grades and retries use original IDs and legacy review history', () => {
  const source = { settings: {}, flashcardDecks: [{ id: 'deck', topic: 'Arithmetic',
    cards: [{ id: 'card', front: 'Two plus two', back: 'Four' }] }],
    flashcardLearning: { version: 2, reviewHistory: [{ id: 'historic' }], preserve: true }
  };
  const sessionId = crypto.randomUUID();
  const start = { kind: 'start', sessionId, deckId: 'deck', cardIds: ['card'] };
  let snapshot = applyStoredStudyCommand(source, start).snapshot;
  let entry = readLegacyReviewSessions(snapshot).entries[0];
  const cursor = { sessionId, questionId: entry.current.id };
  const answer = { kind: 'text', value: 'Four' };
  const change = command => { snapshot = applyStoredStudyCommand(snapshot, { ...cursor, ...command }).snapshot; };
  change({ kind: 'checkpoint', answer });
  entry = readLegacyReviewSessions(snapshot).entries[0];
  assert.equal(entry.pendingAnswer, 'Four');
  assert.equal(entry.current.id, cursor.questionId);
  const removed = { ...snapshot, flashcardDeckTombstones: { deck: Date.now() } };
  assert.equal(readLegacyReviewSessions(removed).entries[0].status, 'recovery-needed');
  assert.ok(applyStoredStudyCommand(removed, { ...cursor, kind: 'grade', answer: { ...answer, selfScore: 1 } }).error);
  assert.ok(applyStoredStudyCommand(snapshot, { ...cursor, kind: 'advance' }).error);
  change({ kind: 'grade', answer: { ...answer, selfScore: 0 } });
  assert.ok(applyStoredStudyCommand(snapshot, { ...cursor, kind: 'grade', answer: { ...answer, selfScore: 1 } }).error);
  assert.equal(snapshot.flashcardLearning.reviewHistory.length, 2);
  assert.deepEqual(snapshot.flashcardLearning.reviewHistory[1].sourceRefs, [{ deckId: 'deck', cardId: 'card' }]);
  assert.equal(snapshot.flashcardDecks[0].aiQuiz.questions[0].lastScore, 0);
  change({ kind: 'advance' });
  assert.equal(readLegacyReviewSessions(snapshot).entries[0].raw.stage, 'retry');
  change({ kind: 'grade', answer: { ...answer, selfScore: 1 } });
  change({ kind: 'advance' });
  assert.equal(readLegacyReviewSessions(snapshot).entries.length, 0);
  assert.equal(snapshot.flashcardLearning.sessions[0].status, 'completed');
  assert.equal(snapshot.flashcardLearning.sessions[0].totalAnswered, 2);
  assert.equal(snapshot.flashcardLearning.preserve, true);
  assert.equal(snapshot.flashcardDecks[0].cards[0].id, 'card');
  const repeated = applyStoredStudyCommand(snapshot, { ...start, sessionId: crypto.randomUUID() }).snapshot;
  assert.equal(repeated.flashcardDecks[0].aiQuiz.questions.length, 1);
  assert.equal(readLegacyReviewSessions(repeated).entries[0].current.id, cursor.questionId);
});

test('empty account initialization uses insert-only revision and never replaces an existing or dirty copy', async () => {
  let call;
  const env = fixture((name,input)=>{call={name,input};return Promise.resolve({data:next,error:null});});
  assert.equal((await env.writer.initialize()).status,'unavailable');
  const absent={status:'account',accountId:'staging-a',cloud:{status:'absent'}};
  env.change(absent);
  env.storage.set('simple-study-v1',JSON.stringify(raw));
  assert.equal((await env.writer.initialize()).status,'rejected');
  assert.equal(env.writes(),0);
  env.storage.clear();
  assert.equal((await env.writer.initialize()).status,'saved');
  assert.equal(call.input.p_expected_updated_at,null);
  assert.equal(call.input.p_user_id,'staging-a');
  assert.deepEqual(call.input.p_state.flashcardDecks,[]);
  assert.equal((await env.writer.initialize()).status,'unavailable');
  assert.equal(env.writes(),1);
});

test('empty account initialization does not retry an uncertain insertion', async()=>{
  const env=fixture(async()=>({data:null,error:{message:'Lost receipt'}}));
  env.change({status:'account',accountId:'staging-a',cloud:{status:'absent'}});
  assert.equal((await env.writer.initialize()).status,'unconfirmed');
  assert.equal((await env.writer.initialize()).status,'reload');
  assert.equal(env.writes(),1);
});

test('rejected and thrown mutations cannot corrupt the verified account snapshot', async () => {
  const env = fixture(() => { throw new Error('must not dispatch'); });
  const original = env.session.getSnapshot().cloud.snapshot;
  const before = structuredClone(original);
  for (const change of [
    snapshot => { snapshot.settings.theme = 'dark'; return { error: 'Rejected' }; },
    snapshot => { snapshot.unknown.keep = false; throw new Error('Failed'); },
    snapshot => { snapshot.settings = null; return { snapshot }; }
  ]) {
    assert.equal((await env.writer.commit(first, change)).status, 'rejected');
    assert.deepEqual(original, before);
    assert.equal(env.writes(), 0);
  }
});

test('a command retaining its draft cannot mutate the dispatched or verified state', async () => {
  let complete, draft, submitted;
  const env = fixture((name, input) => {
    submitted = input.p_state;
    return new Promise(resolve => { complete = resolve; });
  });
  const pending = env.writer.commit(first, snapshot => {
    draft = snapshot;
    snapshot.settings.theme = 'dark';
    return { snapshot };
  });
  draft.settings.theme = 'light';
  assert.equal(submitted.settings.theme, 'dark');
  assert.equal(env.session.getSnapshot().cloud.snapshot.settings.theme, undefined);
  complete({ data: next, error: null });
  assert.equal((await pending).status, 'saved');
  assert.equal(env.session.getSnapshot().cloud.snapshot.settings.theme, 'dark');
});

test('an uncertain in-place edit leaves the previous verified data unchanged', async () => {
  const env = fixture(async () => ({ data: null, error: 'Lost receipt' }));
  const outcome = await env.writer.commit(first, snapshot => {
    snapshot.unknown.keep = false;
    return { snapshot };
  });
  assert.equal(outcome.status, 'unconfirmed');
  assert.equal(env.session.getSnapshot().cloud.snapshot.unknown.keep, true);
  assert.equal((await env.writer.commit(first, snapshot => ({ snapshot }))).status, 'reload');
});

test('initialization requires review of an existing account-keyed recovery backup', async () => {
  const env = fixture(() => { throw new Error('must not dispatch'); });
  env.change({ status: 'account', accountId: 'staging-a', cloud: { status: 'absent' } });
  for (const data of [JSON.stringify(raw), 'malformed backup']) {
    env.storage.set('simple-study-v1:recovery:staging-a', data);
    assert.equal((await env.writer.initialize()).status, 'rejected');
    assert.equal(env.writes(), 0);
  }
});

test('an unavailable asynchronous baseline proof fails closed', async () => {
  const env = fixture(() => { throw new Error('must not dispatch'); });
  const writer = createAccountStudyWriter(
    { rpc() { throw new Error('must not dispatch'); } },
    env.session, { getItem: () => null }, { verify: async () => { throw new Error('Proof unavailable'); } }
  );
  assert.equal((await writer.commit(first, snapshot => ({ snapshot }))).status, 'rejected');
});
