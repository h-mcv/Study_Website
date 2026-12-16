import test from 'node:test';
import assert from 'node:assert/strict';
import {applyHistoricalResults} from '../preview/src/features/assessments/historical-results.ts';
import {applyResultCommand,readAssessments} from '../preview/src/features/assessments/assessment-model.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {examPoints} from '../preview/src/features/assessments/exam-points-model.ts';
const base={settings:{},subjects:[{id:'m',name:'Mathematics',taxonomyId:'maths'},{id:'p',name:'Physics'}],exams:[]};
test('past results batch is atomic, percent-only, not a calendar event, and editable',()=>{
 const input={subjectId:'m',rows:[{kind:'test',schoolYear:2024,yearGroup:'3rd',percent:71.5,name:'Algebra'},{kind:'exam',schoolYear:2025,yearGroup:'TY',percent:0,name:''}]};
 const result=applyHistoricalResults(base,input,'2026-12-16');assert.ok('snapshot' in result,JSON.stringify(result));assert.equal(base.exams.length,0);
 const snapshot=result.snapshot;assert.equal(snapshot.exams.length,2);assert.equal(readPlannerData(snapshot).exams.length,0);assert.ok(readAssessments(snapshot,'2026-12-16').assessments.every(a=>a.group==='Past results'));
 assert.equal(snapshot.exams[0].sittings[0].result.markingType,'percent');assert.equal(snapshot.exams[0].sittings[0].result.percent,71.5);
 const edited=applyResultCommand(snapshot,{examId:snapshot.exams[0].id,subjectId:'m',result:{markingType:'percent',percent:75,notes:''}},'2026-12-16');assert.ok('snapshot' in edited);assert.equal(edited.snapshot.exams[0].sittings[0].result.percent,75);
 assert.ok('error' in applyHistoricalResults(base,{...input,rows:[...input.rows,{...input.rows[0],percent:101}]},'2026-12-16'));assert.equal(base.exams.length,0);
});
test('completed school exam estimates use actual LC grades and maths bonus',()=>{
 const snapshot={...base,exams:[{id:'e',kind:'christmas',sittings:[{subjectId:'m',result:{markingType:'lc',level:'H',band:2}},{subjectId:'p',result:{markingType:'lc',level:'H',band:3}}]}]};
 assert.equal(examPoints(snapshot,'e'),null);assert.equal(examPoints(snapshot,'e',true).total,190);
 const noGrade={...snapshot,exams:[{...snapshot.exams[0],sittings:[{subjectId:'m',result:{markingType:'percent',percent:82}}]}]};assert.equal(examPoints(noGrade,'e',true).total,null);
});
