import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSetupSubjects,setupSubjects} from '../preview/src/features/account/account-setup.ts';

test('initial setup creates independent subjects and preserves existing study records',()=>{
 const source={settings:{theme:'dark'},subjects:[],tasks:[{id:'old'}],extra:{preserve:true}};
 const result=setupSubjects(source,[' Maths ','English']);
 assert.deepEqual(result.snapshot.subjects.map(s=>s.name),['Maths','English']);
 assert.equal(new Set(result.snapshot.subjects.map(s=>s.id)).size,2);
 assert.equal(result.snapshot.settings.onboarded,true);
 assert.equal(result.snapshot.settings.theme,'dark');
 assert.deepEqual(result.snapshot.tasks,source.tasks);
 assert.deepEqual(result.snapshot.extra,source.extra);
 assert.deepEqual(source.subjects,[]);
 assert.ok(setupSubjects(result.snapshot,['Physics']).error);
 assert.ok(setupSubjects(source,['Maths','maths']).error);
 assert.ok(setupSubjects({...source,subjects:[{id:'existing'}]},['Physics']).error);
 assert.ok(setupSubjects({...source,subjects:{}},['Physics']).error);
});

test('setup accepts separate lines on Windows and mobile browsers',()=>{assert.deepEqual(parseSetupSubjects(' Maths \r\n\nEnglish\n Physics '),['Maths','English','Physics']);});

import { applyAccountProfile, graduationYear } from '../preview/src/features/account/account-profile.ts';

test('legacy profile preserves unknown data and uses the July academic year boundary', () => {
  const snapshot = { settings: { firstName: 'Old', yearGroup: '5th', graduationYear: 2028,
    theme: 'dark', studyPreferences: { temporaryBoostUntil: '2027-01-01', intensity: 'light', unknown: 42 } },
    subjects: [{ id: 'existing' }], events: [{ id: 'existing-event' }], unknown: true };
  const date = new Date(2026, 11, 9);
  const updated = applyAccountProfile(snapshot, { firstName: ' New ', dob: '2009-08-01',
    yearGroup: '5th', termStart: '2026-09-01', termEnd: '2027-06-01',
    studyPreferences: { intensity: 'intense', notes: 'Keep Sunday free' } }, date).snapshot;
  assert.equal(updated.settings.firstName, 'New');
  assert.equal(updated.settings.graduationYear, 2028);
  assert.deepEqual(updated.settings.studyPreferences, { temporaryBoostUntil: '2027-01-01', intensity: 'intense', unknown: 42, notes: 'Keep Sunday free' });
  assert.equal(updated.settings.theme, 'dark');
  assert.deepEqual(updated.events, snapshot.events);
  assert.deepEqual(updated.subjects, snapshot.subjects);
  assert.equal(snapshot.settings.firstName, 'Old');
  assert.equal(graduationYear('6th', new Date(2026, 5, 30)), 2026);
  assert.equal(graduationYear('6th', new Date(2026, 6, 1)), 2027);
  assert.equal(applyAccountProfile(updated, { yearGroup: '6th' }, date).snapshot.settings.graduationYear, 2027);
});

test('profile updates reject invalid dates, names, preferences and malformed nested legacy settings', () => {
  const source = { settings: { firstName: 'Student', termStart: '2026-09-01', termEnd: '2027-06-01' } };
  const now = new Date(2026,11,9);
  for (const patch of [
    { firstName: '  ' }, { dob: '2027-01-01' }, { dob: '2026-02-30' },
    { termEnd: '2026-08-30' }, { yearGroup: '7th' },
    { studyPreferences: { intensity: 'extreme' } }
  ]) assert.ok(applyAccountProfile(source, patch, now).error);
  assert.ok(applyAccountProfile({ settings: { studyPreferences: 'broken' } }, { studyPreferences: { intensity: 'light' } }, now).error);
  assert.equal(applyAccountProfile(source, { studyPreferences: { intensity: '' } }, now).snapshot.settings.studyPreferences.intensity, '');
  assert.equal(source.settings.firstName, 'Student');
});
