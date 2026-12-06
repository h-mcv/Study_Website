import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readLegacyReviewResponse } from '../preview/src/features/flashcards/legacy-review-response.ts';

test('timeline restores the student permutation only for the matching question and choices', () => {
  const question = { id: 'timeline', type: 'timeline', taskData: { timelineItems: ['A', 'B', 'B'] } };
  const stored = { timelineQuestionId: question.id, timelineOrder: ['B', 'A', 'B'] };
  assert.deepEqual(readLegacyReviewResponse(question, stored, ''), { kind: 'timeline', items: ['B', 'A', 'B'] });
  assert.deepEqual(readLegacyReviewResponse(question, { ...stored, timelineQuestionId: 'earlier' }, ''),
    { kind: 'unavailable' });
  assert.deepEqual(readLegacyReviewResponse(question, { ...stored, timelineOrder: ['A', 'A', 'B'] }, ''),
    { kind: 'unavailable' });
  assert.deepEqual(stored.timelineOrder, ['B', 'A', 'B']);
});

test('structured recovery preserves positional blanks and avoids rebinding a drawing or choice', () => {
  const targets = [{ shapeId: 'a', label: 'model a' }, { shapeId: 'b', label: 'model b' }, { shapeId: 'c', label: 'model c' }];
  const labelQuestion = { id: 'label-id', type: 'diagram_label', taskData: { labelTargets: targets } };
  assert.deepEqual(readLegacyReviewResponse(labelQuestion, { diagramLabelAnswers: [null, 'student b'] }, ''),
    { kind: 'labels', values: ['', 'student b', ''] });

  const drawing = { id: 'drawing-id', type: 'diagram_complete' };
  const answer = { diagramAnswerBoardQuestionId: 'drawing-id', diagramAnswerBoard: { shapes: [{ id: 'curve' }] },
    diagramDescription: 'Saved explanation' };
  assert.deepEqual(readLegacyReviewResponse(drawing, answer, ''), {
    kind: 'drawing', elements: 1, description: 'Saved explanation', board: answer.diagramAnswerBoard
  });
  assert.deepEqual(readLegacyReviewResponse({ ...drawing, id: 'new-id' }, answer, ''), { kind: 'unavailable' });

  const choice = { id: 'mcq', type: 'mcq', choices: ['A', 'B'] };
  assert.deepEqual(readLegacyReviewResponse(choice, { currentResult: { selected: 'B' } }, ''), { kind: 'choice', selected: 'B' });
  assert.deepEqual(readLegacyReviewResponse(choice, { currentResult: { selected: 'C' } }, ''), { kind: 'unavailable' });
});
