import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';
import { scheduleFlashcardReview } from '../preview/src/features/flashcards/review-scheduling.ts';
import { recordFlashcardReview } from '../preview/src/features/flashcards/review-outcome.ts';

function between(source, start, end) {
  const first = source.indexOf('function ' + start + '(');
  const last = source.indexOf('function ' + end + '(', first);
  assert.ok(first >= 0 && last > first, 'Legacy scheduling functions must be available');
  return source.slice(first, source.lastIndexOf('\n', last));
}

for (const file of ['index.html', 'mobile/index.html']) {
  test(file + ' review scheduling matches from first attempt through mastery, retries and lapses', async () => {
    const source = await readFile(new URL('../' + file, import.meta.url), 'utf8');
    let now = Date.UTC(2025, 0, 1);
    const first = {
      id: 'existing-question',
      type: 'diagram_describe',
      difficulty: 'analysis',
      sourceRefs: [{ deckId: 'legacy-deck', cardId: 'existing-card' }],
      historicField: { keep: true }
    };
    const baseline = structuredClone(first);
    const history = { reviewHistory: [] };
    const context = createContext({
      Date: { now: () => now },
      adaptiveFindQuestion: () => baseline,
      adaptiveLearningState: () => history,
      adaptiveResolveSourceRefs: () => [],
      adaptivePersistSession() {},
      schedulePublicStatsSync() {},
      uid: () => 'fixture-entry',
      window: {}
    });
    runInContext(between(source, 'adaptiveQuestionDimension', 'adaptiveIsMastered') + '\n'
      + between(source, 'adaptiveIsMastered', 'adaptiveDueQuestions') + '\n'
      + between(source, 'adaptiveRecordOutcome', 'gradeAdaptiveShortAnswer'), context);

    let migrated = first;
    let migratedHistory = [];
    for (const [reviewSessionId, score, elapsed] of [
      ['session-1', 0.85, 0],
      ['session-1', 1, 200],
      ['session-2', 0.97, 86_400_000],
      ['session-3', 0.922, 86_400_000],
      ['session-4', 0.91, 86_400_000],
      ['session-5', '0.5', 86_400_000],
      ['session-5', 0.999, 300],
      ['session-6', -3, 86_400_000],
      ['session-7', 'invalid', 86_400_000],
      ...Array.from({ length: 10 }, (_, index) => ['cap-' + index, 2, 86_400_000])
    ]) {
      now += elapsed;
      const feedback = 'Synthetic feedback '.repeat(60);
      const missing = ['', 'detail', 3, ...Array.from({ length: 12 }, (_, index) => 'detail-' + index)];
      const session = { id: 'kept-id', reviewSessionId, scopeLabel: 'Diagram practice', scopeKind: 'deck' };
      const legacySession = { ...session };
      context.adaptiveRecordOutcome(legacySession, baseline, score, feedback, missing);
      const previous = structuredClone(migrated);
      const updated = scheduleFlashcardReview(migrated, { reviewSessionId, score, now, feedback, missing });
      assert.deepEqual(updated, JSON.parse(JSON.stringify(baseline)), reviewSessionId);
      assert.deepEqual(migrated, previous, 'The scheduling input remains intact');
      const outcome = recordFlashcardReview(migrated, session, migratedHistory, {
        entryId: 'fixture-entry', score, now, feedback, missing
      });
      assert.deepEqual(outcome.question, updated);
      assert.deepEqual(outcome.session, JSON.parse(JSON.stringify(legacySession)));
      assert.deepEqual(outcome.history, JSON.parse(JSON.stringify(history.reviewHistory)));
      assert.deepEqual(session, { id: 'kept-id', reviewSessionId, scopeLabel: 'Diagram practice', scopeKind: 'deck' });
      migrated = updated;
      migratedHistory = outcome.history;
    }

    assert.equal(migrated.intervalDays, 180);
    assert.equal(migrated.mastered, true);
    assert.equal(migrated.id, 'existing-question');
    assert.strictEqual(migrated.sourceRefs, first.sourceRefs);
  });
}

test('recording a review caps history without changing retained entries or session answers', () => {
  const history = Array.from({ length: 2500 }, (_, index) => ({ id: 'legacy-' + index, unknown: { value: index } }));
  const question = { id: 'review-question', sourceRefs: [{ deckId: 'legacy-deck', cardId: 'legacy-card' }] };
  const session = { id: 'saved-session', pendingAnswer: 'Recovered answer', totalAnswered: 2 };
  const result = recordFlashcardReview(question, session, history, { score: 0.4, now: 500, entryId: 'next-entry' });
  assert.equal(history.length, 2500);
  assert.equal(result.history.length, 2500);
  assert.equal(history[0].id, 'legacy-0');
  assert.strictEqual(result.history[0], history[1]);
  assert.deepEqual(result.history.at(-1), {
    id: 'next-entry', questionId: 'review-question', sessionId: 'saved-session', at: 500, score: 0.4,
    correct: false, type: 'short', dimension: 'recall', scopeKind: 'all', scopeLabel: 'Flashcards',
    sourceRefs: question.sourceRefs, missing: []
  });
  assert.equal(result.session.totalAnswered, 3);
  assert.equal(result.session.pendingAnswer, 'Recovered answer');
  assert.equal(session.totalAnswered, 2);
});
