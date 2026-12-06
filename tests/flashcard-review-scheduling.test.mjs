import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';
import { scheduleFlashcardReview } from '../preview/src/features/flashcards/review-scheduling.ts';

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
      sourceRefs: [{ deckId: 'legacy-deck', cardId: 'existing-card' }],
      historicField: { keep: true }
    };
    const baseline = structuredClone(first);
    const history = { reviewHistory: [] };
    const context = createContext({
      Date: { now: () => now },
      adaptiveFindQuestion: () => baseline,
      adaptiveLearningState: () => history,
      adaptiveQuestionDimension: () => 'recall',
      adaptiveResolveSourceRefs: () => [],
      adaptivePersistSession() {},
      schedulePublicStatsSync() {},
      uid: () => 'fixture-entry',
      window: {}
    });
    runInContext(between(source, 'adaptiveIsMastered', 'adaptiveDueQuestions') + '\n'
      + between(source, 'adaptiveRecordOutcome', 'gradeAdaptiveShortAnswer'), context);

    let migrated = first;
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
      const legacySession = { id: 'kept-id', reviewSessionId };
      context.adaptiveRecordOutcome(legacySession, baseline, score, feedback, missing);
      const previous = structuredClone(migrated);
      const updated = scheduleFlashcardReview(migrated, { reviewSessionId, score, now, feedback, missing });
      assert.deepEqual(updated, JSON.parse(JSON.stringify(baseline)), reviewSessionId);
      assert.deepEqual(migrated, previous, 'The scheduling input remains intact');
      migrated = updated;
    }

    assert.equal(migrated.intervalDays, 180);
    assert.equal(migrated.mastered, true);
    assert.equal(migrated.id, 'existing-question');
    assert.strictEqual(migrated.sourceRefs, first.sourceRefs);
  });
}
