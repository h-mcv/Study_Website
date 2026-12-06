import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readLegacyReviewSessions } from '../preview/src/features/flashcards/legacy-review-sessions.ts';

const fixture = await readFile(new URL('./fixtures/legacy-review-state.json', import.meta.url), 'utf8');

test('restores the original question position, retry queue, answer and IDs', () => {
  const source = JSON.parse(fixture);
  const result = readLegacyReviewSessions(source);
  assert.equal(result.status, 'ready');
  const [restored, damaged] = result.entries;
  assert.equal(restored.status, 'ready');
  assert.equal(restored.id, 'legacy-session');
  assert.equal(restored.reviewSessionId, 'legacy-review');
  assert.deepEqual(restored.queue.map(question => question.id), ['question-first', 'question-current']);
  assert.deepEqual(restored.retryQueue.map(question => question.id), ['question-first']);
  assert.equal(restored.index, 1);
  assert.equal(restored.current.id, 'question-current');
  assert.equal(restored.pendingAnswer, 'The answer is four.');
  assert.deepEqual(restored.raw.historicalField, { keep: true });

  assert.equal(damaged.status, 'recovery-needed');
  assert.equal(damaged.reason, 'unavailable-question');
  assert.equal(damaged.raw.pendingAnswer, 'Keep with the removed question.');
  assert.deepEqual(source, JSON.parse(fixture));
});

test('mismatched and duplicated question references cannot receive the saved answer', () => {
  for (const change of [
    snapshot => { snapshot.flashcardDecks[0].cards.push({ id: 'legacy-card' }); },
    snapshot => { snapshot.flashcardDecks[0].aiQuiz.questions.push({ id: 'question-current' }); },
    snapshot => { snapshot.flashcardDecks[0].aiQuiz.questions[1].sourceRefs[0].cardId = 'removed-card'; },
    snapshot => { snapshot.flashcardLearning.savedSessions[0].retryQueueIds = ['missing-retry']; }
  ]) {
    const snapshot = JSON.parse(fixture);
    change(snapshot);
    const [entry] = readLegacyReviewSessions(snapshot).entries;
    assert.equal(entry.status, 'recovery-needed');
    assert.equal(entry.reason, 'unavailable-question');
    assert.equal(entry.raw.pendingAnswer, 'The answer is four.');
  }
});

test('missing deck, shifted position and mismatched diagram state are flagged for recovery', () => {
  const cases = [
    [{ scopeDeckIds: ['missing-deck'] }, 'missing-deck'],
    [{ index: 2 }, 'invalid-position'],
    [{ diagramAnswerBoard: { shapes: [] }, diagramAnswerBoardQuestionId: 'question-first' }, 'unlinked-answer'],
    [{ queueIds: [], retryQueueIds: [], index: 0 }, 'unlinked-answer']
  ];
  for (const [change, reason] of cases) {
    const snapshot = JSON.parse(fixture);
    const original = Object.assign(snapshot.flashcardLearning.savedSessions[0], change);
    assert.deepEqual(readLegacyReviewSessions(snapshot).entries[0], {
      status: 'recovery-needed', reason, label: original.scopeLabel, raw: original
    });
  }
});

test('unfinished generation is separate from corruption and active versions take precedence', () => {
  const snapshot = JSON.parse(fixture);
  const { flashcardLearning } = snapshot;
  const [stale] = flashcardLearning.savedSessions;
  flashcardLearning.savedSessions.push(stale);
  assert.equal(readLegacyReviewSessions(snapshot).entries[0].reason, 'duplicate-session');
  flashcardLearning.activeSession = {
    id: stale.id, scopeDeckIds: ['legacy-deck'], queueIds: [], index: 0, pendingAnswer: ''
  };
  const result = readLegacyReviewSessions(snapshot);
  assert.equal(result.entries.length, 2);
  assert.equal(result.entries[0].status, 'awaiting-questions');
  assert.equal(result.entries[0].id, stale.id);
  assert.deepEqual(readLegacyReviewSessions({ settings: {} }), { status: 'missing' });
  assert.equal(readLegacyReviewSessions({ settings: {}, flashcardLearning: [] }).status, 'invalid');
  flashcardLearning.savedSessions = { unexpected: stale };
  const recovered = readLegacyReviewSessions(snapshot);
  assert.equal(recovered.entries[0].status, 'awaiting-questions');
  assert.equal(recovered.entries[1].reason, 'invalid-session');
  assert.equal(recovered.entries[1].raw, flashcardLearning.savedSessions);
});
