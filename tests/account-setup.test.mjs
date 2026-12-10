import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSetupSubjects,setupSubjects,finishAccountOnboarding,applyAccountSchool} from '../preview/src/features/account/account-setup.ts';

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

import { applyAccountProfile, graduationYear, reviewSchoolYear, advanceSchoolYear } from '../preview/src/features/account/account-profile.ts';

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

const onboarding = {firstName:'Student',lastName:'Example',dob:'',yearGroup:'5th',
  schoolId:'st-andrews-college',termStart:'2026-09-01',termEnd:'2027-06-01',subjects:['Maths','Physics']};
const academicDate=new Date(2026,11,9);

test('guided onboarding writes original school and term fields and optional subjects atomically',()=>{
  const source={settings:{theme:'dark',unknown:true},subjects:[],events:[],tasks:[{id:'saved'}],other:42};
  const result=finishAccountOnboarding(source,onboarding,academicDate);
  assert.ok(result.snapshot);
  assert.equal(result.snapshot.settings.onboarded,true);
  assert.equal(result.snapshot.settings.schoolId,'st-andrews-college');
  assert.equal(result.snapshot.settings.schoolName,"St Andrew's College");
  assert.equal(result.snapshot.settings.needsScheduleSync,true);
  assert.equal(result.snapshot.settings.graduationYear,2028);
  assert.equal(result.snapshot.settings.termStart,onboarding.termStart);
  assert.equal(result.snapshot.settings.termEnd,onboarding.termEnd);
  assert.deepEqual(result.snapshot.settings.periodAssignments,{});
  assert.deepEqual(result.snapshot.subjects.map(subject=>subject.name),['Maths','Physics']);
  assert.deepEqual(result.snapshot.events,source.events);
  assert.deepEqual(result.snapshot.tasks,source.tasks);
  assert.equal(result.snapshot.other,42);
  assert.equal(result.snapshot.settings.theme,'dark');
  assert.equal(result.snapshot.settings.unknown,true);
  assert.equal(source.settings.onboarded,undefined);
  assert.equal(source.subjects.length,0);
  assert.ok(finishAccountOnboarding(result.snapshot,onboarding,academicDate).error);
});

test('guided onboarding preserves existing school assignments, subjects, classes and graduation year',()=>{
  const source={settings:{schoolId:'st-andrews-college',yearGroup:'5th',graduationYear:2030,
    periodAssignments:{0:{p1:'maths'}},needsScheduleSync:true},
    subjects:[{id:'maths',name:'Maths'}],events:[{id:'lesson',periodBased:true}],unknown:['retained']};
  const result=finishAccountOnboarding(source,{...onboarding,subjects:[]},academicDate);
  assert.ok(result.snapshot);
  assert.deepEqual(result.snapshot.subjects,source.subjects);
  assert.deepEqual(result.snapshot.events,source.events);
  assert.deepEqual(result.snapshot.settings.periodAssignments,source.settings.periodAssignments);
  assert.equal(result.snapshot.settings.graduationYear,2030);
  assert.equal(result.snapshot.settings.needsScheduleSync,true);
  assert.deepEqual(result.snapshot.unknown,source.unknown);
  assert.ok(finishAccountOnboarding(source,onboarding,academicDate).error);
  assert.ok(finishAccountOnboarding(source,{...onboarding,schoolId:'other',subjects:[]},academicDate).error);
});

test('guided onboarding rejects invalid input and cannot discard orphaned or malformed data',()=>{
  const source={settings:{},subjects:[]};
  for(const patch of [{firstName:''},{yearGroup:'9th'},{dob:'2030-01-01'},{schoolId:'unknown'},
    {termStart:''},{termEnd:'2026-08-31'},{subjects:['Maths','maths']}])
    assert.ok(finishAccountOnboarding(source,{...onboarding,...patch},academicDate).error);
  assert.ok(finishAccountOnboarding({settings:{periodAssignments:{0:{p1:'old'}}}},onboarding,academicDate).error);
  assert.ok(finishAccountOnboarding({settings:{periodAssignments:42}},onboarding,academicDate).error);
  assert.ok(finishAccountOnboarding({settings:{},subjects:42},onboarding,academicDate).error);
  const other=finishAccountOnboarding(source,{...onboarding,schoolId:'other',subjects:[]},academicDate);
  assert.equal(other.snapshot.settings.schoolName,'');
  assert.equal(other.snapshot.settings.onboarded,true);
  assert.deepEqual(other.snapshot.subjects,[]);
});

test('school choice queues planner review without changing the timetable or historical graduation year',()=>{
 const source={settings:{onboarded:true,yearGroup:'5th',graduationYear:2030,other:'keep'},
   events:[{id:'freeform',type:'class',slots:[{days:[0],start:'09:00',end:'09:40'}]}],exams:[{id:'past'}],subjects:[{id:'maths'}],unknown:42};
 const result=applyAccountSchool(source,'st-andrews-college',academicDate).snapshot;
 assert.equal(result.settings.schoolName,"St Andrew's College");
 assert.equal(result.settings.needsScheduleSync,true);
 assert.equal(result.settings.graduationYear,2030);
 assert.deepEqual(result.settings.periodAssignments,{});
 assert.deepEqual(result.events,source.events);
 assert.deepEqual(result.exams,source.exams);
 assert.deepEqual(result.subjects,source.subjects);
 assert.equal(result.unknown,42);
 assert.equal(source.settings.schoolId,undefined);
 const completed={...result,settings:{...result.settings,needsScheduleSync:false,periodAssignments:{0:{p1:'maths'}}}};
 assert.deepEqual(applyAccountSchool(completed,'st-andrews-college',academicDate).snapshot,completed);
 assert.ok(applyAccountSchool(completed,'other',academicDate).error);
});
test('school selection rejects managed or malformed records rather than losing school links',()=>{
 for(const patch of [
  {events:[{id:'managed',periodBased:true}]},
  {events:[{id:'preset',presetKey:'study'}]},
  {events:[null]},
  {events:'broken'},
  {settings:{periodAssignments:42}},
  {settings:{periodAssignments:{0:{p1:'maths'}}}},
  {settings:{schoolId:123}}
 ])assert.ok(applyAccountSchool({settings:{},...patch},'st-andrews-college',academicDate).error);
 const source={settings:{yearGroup:'5th'},events:[]};
 const selected=applyAccountSchool(source,'other',academicDate).snapshot;
 assert.equal(selected.settings.needsScheduleSync,false);
 assert.equal(selected.settings.graduationYear,2028);
 assert.ok(applyAccountSchool(source,'unknown',academicDate).error);
});

const endedYear={settings:{onboarded:true,yearGroup:'3rd',termStart:'2025-09-01',termEnd:'2026-06-01',graduationYear:2029,periodAssignments:{0:{p1:'maths'}}},
 exams:[{id:'exam',end:'2026-06-15',sittings:[{id:'sitting',date:'2026-06-17'}]}],
 events:[{id:'weekly',periodBased:true}],topics:[{id:'topic'}],studyPlans:{old:{complete:true}},subjects:[{id:'maths'}],unknown:42};
test('school year review waits for the exam tail and offers transition-year choices',()=>{
 assert.equal(reviewSchoolYear(endedYear,'2026-06-17'),null);
 assert.deepEqual(reviewSchoolYear(endedYear,'2026-06-18').choices,['4th','5th']);
 assert.equal(reviewSchoolYear(endedYear,'2026-06-18').effectiveEnd,'2026-06-17');
 assert.equal(reviewSchoolYear({...endedYear,exams:[{sittings:[{date:'bad'}]}]},'2026-07-01'),null);
 assert.equal(reviewSchoolYear({...endedYear,settings:{...endedYear.settings,termStart:''}},'2026-07-01'),null);
});
test('reviewed year advancement preserves all records and uses the next term academic year',()=>{
 const draft={yearGroup:'5th',termStart:'2026-09-01',termEnd:'2027-06-01'};
 const result=advanceSchoolYear(endedYear,draft,'2026-06-18');
 assert.deepEqual(result.snapshot,{...endedYear,settings:{...endedYear.settings,...draft,graduationYear:2028}});
 assert.equal(endedYear.settings.yearGroup,'3rd');
 assert.equal(reviewSchoolYear(result.snapshot,'2026-09-02'),null);
 const ty=advanceSchoolYear(endedYear,{...draft,yearGroup:'4th'},'2026-06-18');
 assert.equal(ty.snapshot.settings.graduationYear,2029);
 for(const patch of [{yearGroup:'6th'},{termStart:'2026-06-17'},{termEnd:'2026-08-01'},{termEnd:'2027-02-30'}])
  assert.ok(advanceSchoolYear(endedYear,{...draft,...patch},'2026-06-18').error);
 assert.ok(advanceSchoolYear(endedYear,draft,'2026-06-17').error);
});
