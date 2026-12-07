import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { readStudyDecks } from '../preview/src/features/flashcards/backup-decks.ts';
import { scoreList, scoreTimeline } from '../preview/src/features/flashcards/card-test-scoring.ts';
import { readPlannerData } from '../preview/src/features/planner/backup-planner.ts';
import { weeklyTimetable } from '../preview/src/features/planner/planner-calendar.ts';

test('legacy section references stay distinct and ambiguous or missing placements do not hide text cards', () => {
  const snapshot = { settings: {}, flashcardDeckTombstones: { deleted: 1 }, flashcardDecks: [
    { id: 'deleted', cards: [{ id: 'removed', front: 'Hidden', back: 'Deleted' }] },
    { id: 'kept', sections: [
      { id: 'ambiguous', name: 'First' }, { id: 'ambiguous', name: 'Second' },
      { id: 'second', name: 'Kept', subs: [{ id: 'sub', name: 'Nested' }] }
    ], cards: [
      { id: 'a', secId: 'ambiguous', front: 'One', back: 'Answer' },
      { id: 'b', secId: 'second', subId: 'missing', type: 'graph', data: {}, front: 'Two', back: 'Saved description' },
      { id: 'c', secId: 'second', subId: 'sub', type: 'list', data: { items: ['Answer'] }, front: 'Three' }
    ] }
  ] };
  const original = structuredClone(snapshot);
  const library = readStudyDecks(snapshot);
  assert.equal(library.skipped, 1);
  assert.deepEqual(library.decks[0].cards.map(card => [card.id, card.sectionId, card.subId, card.answer.kind]), [
    ['a', null, null, 'term'], ['b', 'second', null, 'fallback'], ['c', 'second', 'sub', 'list']
  ]);
  assert.deepEqual(snapshot, original);
});

test('preview list tests match the legacy scoring for order, typos and repeated items', async () => {
  const cases = [
    { items: ['Water', 'The cell wall', 'Hydrogen'], answers: ['Hydrogn', 'water', 'cell wall'], ordered: false },
    { items: ['Water', 'Oxygen'], answers: ['Oxygen', 'Water'], ordered: true },
    { items: ['Water', 'Water'], answers: ['Water', ''], ordered: false },
    { items: ['Water', 'Oxygen'], answers: ['   ', 'oxygen.'], ordered: true }
  ];
  for (const page of ['../index.html', '../mobile/index.html']) {
    const source = await readFile(new URL(page, import.meta.url), 'utf8');
    const start = source.indexOf('function fcNorm(s)');
    const end = source.indexOf('// ---- Flashcards: keep-order', start);
    assert.ok(start >= 0 && end > start);
    const legacy = runInNewContext(source.slice(start, end) + '\nfcCheckList');
    for (const { items, answers, ordered } of cases) {
      assert.equal(scoreList(items, answers, ordered),
        legacy({ data: { items, ordered } }, answers).ok.filter(Boolean).length);
    }
  }
  assert.equal(scoreTimeline([0, 2, 1]), 1);
});

test('weekly timetable carries overnight slots through Sunday and excludes dated events', () => {
  const snapshot = { settings: {}, events: [
    { id: 'weekly', name: 'Study hall', type: 'study', studyKind: 'supervised',
      slots: [{ days: [0, 0], start: '17:00', end: '18:00' }] },
    { id: 'rest', name: 'Rest', type: 'sleep', slots: [{ days: [6], start: '23:00', end: '07:00' }] },
    { id: 'once', name: 'Field trip', date: '2026-12-07', slots: [{ days: [0], start: '12:00', end: '13:00' }] },
    { id: 'exam', name: 'Exam revision', examPeriodId: 'exam-a', slots: [{ days: [0], start: '14:00', end: '15:00' }] },
    { id: 'broken', name: 'Unreadable', slots: [{ days: [0], start: '30:71', end: '12:00' }] }
  ] };
  const week = weeklyTimetable(readPlannerData(snapshot));
  assert.deepEqual(week[0].map(({ title, start, end, kind }) => [title, start, end, kind]), [
    ['Rest', 0, 420, 'Sleep'], ['Study hall', 1020, 1080, 'Supervised study']
  ]);
  assert.deepEqual(week[6].map(({ start, end }) => [start, end]), [[1380, 1440]]);
  assert.ok(week.slice(1, 6).every(day => day.length === 0));
});

test('projected task list retains valid due dates, original IDs and completion state', () => {
  const snapshot = { settings: {}, subjects: [{ id: 'm', name: 'Maths' }], tasks: [
    { id: 'late', title: 'Undated project', due: '2026-02-31', type: 'project', done: true },
    { id: 'soon', title: 'Algebra', due: '2026-12-09', minutes: 25, subjectId: 'm' },
    { id: 'duplicate', title: 'Ambiguous' }, { id: 'duplicate', title: 'Also ambiguous' }
  ] };
  assert.deepEqual(readPlannerData(snapshot).tasks.map(({ id, due, subject, done }) => [id, due, subject, done]), [
    ['soon', '2026-12-09', 'Maths', false], ['late', null, '', true]
  ]);
});
