import assert from 'node:assert/strict';
import test from 'node:test';
import {studyStreak,workloadSummary,weekBreakdown} from '../preview/src/features/planner/planner-summary.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
const today='2026-12-09';
const block=(date,logged)=>({blocks:[{blockEventId:'e',blockSlotId:'s',start:900,end:945,items:[{id:date,subjectId:'m',label:'Maths',minutes:45,logged,loggedLabel:logged?'Maths':''}]}]});
test('streak matches the legacy current/yesterday rule, retains recorded best and ignores future logs',()=>{
 const snapshot={settings:{},longestStudyStreak:7,studyPlans:{'2026-12-06':block('a',true),'2026-12-07':block('b',true),'2026-12-08':block('c',true),[today]:block('d',false),'2026-12-10':block('e',true)}};
 assert.deepEqual(studyStreak(readPlannerData(snapshot),today),{current:3,best:7});
 assert.deepEqual(studyStreak(readPlannerData({...snapshot,studyPlans:{...snapshot.studyPlans,[today]:block('d',true)}}),today),{current:4,best:7});
 assert.equal(studyStreak(readPlannerData({...snapshot,studyPlans:{[today]:{blocks:null}}}),today),null);
});
test('weekly breakdown includes travel, exam and supervised time and does not double subtract overlapping intervals',()=>{
 const snapshot={settings:{},events:[
  {id:'a',name:'Study',type:'study',studyKind:'supervised',date:today,slots:[{id:'a',start:'09:00',end:'10:00',days:[]}]},
  {id:'b',name:'Travel',type:'travel',date:today,slots:[{id:'b',start:'09:30',end:'10:30',days:[]}]}
 ],exams:[{id:'exam',name:'Exam',sittings:[{id:'s',date:today,time:'11:00',end:'12:00'}]}]};
 const result=weekBreakdown(readPlannerData(snapshot),today);
 assert.equal(result.totals.supervised,60);assert.equal(result.totals.travel,60);assert.equal(result.totals.exam,60);
 assert.equal(result.overlap,30);assert.equal(result.free,10080-150);
});
test('workload summary exposes missing estimates without interpreting them as completed work',()=>{
 const data=readPlannerData({settings:{},tasks:[{id:'a',title:'Late task',due:'2026-12-08',minutes:30},{id:'b',title:'No estimate',due:'2026-12-10'}]});
 assert.deepEqual(workloadSummary(data,today),{kind:'overbooked',minutes:-30,unestimated:1});
});
