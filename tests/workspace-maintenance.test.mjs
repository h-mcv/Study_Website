import test from 'node:test';
import assert from 'node:assert/strict';
import {addSampleWeek,plannerResetReview,resetPlannerSchedule} from '../preview/src/features/account/workspace-maintenance.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {calendarSegments} from '../preview/src/features/planner/planner-calendar.ts';
const day='2026-12-07';
const fixture=()=>({settings:{firstName:'Example',onboarded:true,studyPreferences:{intensity:'high'},periodAssignments:{}},subjects:[{id:'existing-maths',name:'Mathematics',taxonomyId:'maths',active:true}],events:[],tasks:[],flashcardDecks:[{id:'keep',subjectId:'existing-maths',cards:[{id:'card',front:'a',back:'b'}]}],coins:23,unknownDomain:{retain:true}});
test('sample week preserves actual account and deck details, uses existing subjects and is not repeatable',()=>{
 const original=fixture(),before=structuredClone(original);let n=0;
 const result=addSampleWeek(original,'lc',day,()=> 'sample-'+(++n));
 assert.ok(result.snapshot);const next=result.snapshot;
 assert.deepEqual(original,before);assert.equal(next.subjects.length,9);
 assert.equal(next.events.length,18);assert.equal(next.tasks.length,8);assert.equal(next.classTopics.length,7);
 assert.deepEqual(next.subjects[0],original.subjects[0]);
 assert.ok(next.events.some(event=>event.subjectId==='existing-maths'));
 assert.deepEqual(next.flashcardDecks,original.flashcardDecks);
 assert.deepEqual(next.unknownDomain,original.unknownDomain);
 assert.equal(next.coins,23);assert.equal(next.settings.firstName,'Example');
 assert.equal(next.settings.dob,undefined);assert.equal(next.exams,undefined);
 assert.ok(addSampleWeek(next,'lc',day).error);
 const planner=readPlannerData(next);
 for(let offset=0;offset<7;offset++){const date='2026-12-'+String(7+offset).padStart(2,'0');const segments=calendarSegments(planner,date).sort((a,b)=>a.start-b.start);for(let i=1;i<segments.length;i++)assert.ok(segments[i-1].end<=segments[i].start,date+' overlaps '+segments[i].title);}
});
test('JC sample uses JC subjects, refuses existing, unreadable and managed planner data',()=>{
 const result=addSampleWeek(fixture(),'jc',day);
 assert.ok(result.snapshot);assert.ok(result.snapshot.subjects.some(subject=>subject.name==='Science'));assert.ok(!result.snapshot.subjects.some(subject=>subject.name==='Physics'));
 for(const patch of [{events:[{}]},{tasks:null},{exams:[{}]},{studyPlans:{date:{blocks:[]}}},{classTopics:[{}]},{subjects:[{id:'bad'}]}])assert.ok(addSampleWeek({...fixture(),...patch},'lc',day).error);
 assert.ok(addSampleWeek({...fixture(),settings:{periodAssignments:{a:'x'}}},'lc',day).error);
 assert.ok(addSampleWeek({...fixture(),settings:{termStart:'2025-01-01',termEnd:'2025-06-01'}},'lc',day).error);
});
test('planner reset affects only reviewed schedule data and refuses linked records',()=>{
 const original=addSampleWeek(fixture(),'lc',day).snapshot;
 assert.equal(plannerResetReview(original).status,'ready');
 const reset=resetPlannerSchedule(original).snapshot;
 for(const key of ['events','tasks','holidays','reminders'])assert.deepEqual(reset[key],[]);
 for(const key of ['settings','subjects','flashcardDecks','classTopics','coins','unknownDomain'])assert.deepEqual(reset[key],original[key]);
 assert.equal(plannerResetReview(reset).status,'empty');
 for(const patch of [{tasks:null},{exams:[{id:'x'}]},{examTasks:[{}]},{studySessionLog:[{}]},{studyPlans:{today:{blocks:[]}}},{examPrep:{attempts:[]}},{events:[{id:'e',periodBased:true}]}]){
  assert.equal(plannerResetReview({...original,...patch}).status,'blocked');
  assert.ok(resetPlannerSchedule({...original,...patch}).error);
 }
});
