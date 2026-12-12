import test from 'node:test';
import assert from 'node:assert/strict';
import {examPoints} from '../preview/src/features/assessments/exam-points-model.ts';
const subjects=[{id:'m',name:'Mathematics',taxonomyId:'maths'},{id:'a',name:'Applied Mathematics',taxonomyId:'applied-maths'},...Array.from({length:5},(_,i)=>({id:'s'+i,name:'Subject '+i}))];
function fixture(){return {settings:{},subjects,exams:[{id:'e',kind:'mock',assessmentType:'exam',sittings:subjects.map((s,i)=>({subjectId:s.id,result:{markingType:'lc',level:'H',band:i===6?8:1}}))}]};}
test('exam points use best six and only one explicitly classified Mathematics bonus',()=>{
 const snapshot=fixture(),result=examPoints(snapshot,'e');
 assert.equal(result.status,'ready');assert.equal(result.total,625);assert.equal(result.rows[0].bonus,true);assert.equal(result.rows[1].bonus,false);assert.equal(result.rows[6].counted,false);
 snapshot.exams[0].sittings[0].result.band=7;
 assert.equal(examPoints(snapshot,'e').rows[0].bonus,false);
});
test('unfinished, ambiguous and non-LC exams do not show fabricated totals',()=>{
 const snapshot=fixture();delete snapshot.exams[0].sittings[1].result;
 assert.equal(examPoints(snapshot,'e').status,'pending');assert.equal(examPoints(snapshot,'e').total,null);
 snapshot.exams[0].sittings[1].result={markingType:'letter',letter:'A'};
 assert.equal(examPoints(snapshot,'e').status,'review');assert.equal(examPoints(snapshot,'e').total,null);
 snapshot.exams[0].kind='jc';assert.equal(examPoints(snapshot,'e'),null);
});
