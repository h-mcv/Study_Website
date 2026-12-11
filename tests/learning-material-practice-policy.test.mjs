import assert from 'node:assert/strict';
import test from 'node:test';
import {materialPracticePolicy} from '../preview/src/features/learning/material-practice-policy.ts';
const material={kind:'school-exam'};
const q={id:'q',reviewedAt:0,teacherMarks:4,maxMarks:10};
const row=(date,score,extras={})=>({id:date+JSON.stringify(extras),questionId:'q',sessionId:date,at:new Date(date+'T12:00:00').getTime(),firstInSession:true,assistance:'none',feedback:{earned:score,max:10},...extras});
const policy=(rows,date)=>materialPracticePolicy(q,material,rows,date);
test('repeat intervals follow the latest spaced independent estimate, not the original school grade',()=>{
 assert.equal(policy([],'2026-12-01').eligible,true);
 assert.equal(policy([row('2026-12-01',4)],'2026-12-01').eligible,false);
 assert.equal(policy([row('2026-12-01',4)],'2026-12-02').eligible,true);
 assert.equal(policy([row('2026-12-01',6)],'2026-12-02').eligible,false);
 assert.equal(policy([row('2026-12-01',6)],'2026-12-03').eligible,true);
 const good=row('2026-12-01',9);
 assert.equal(policy([good],'2026-12-07').eligible,false);
 assert.equal(policy([good],'2026-12-08').eligible,true);
 assert.equal(policy([good,row('2026-12-08',9)],'2026-12-22').intervalDays,14);
 assert.equal(policy([good,row('2026-12-08',9),row('2026-12-22',10)],'2027-01-19').intervalDays,28);
 assert.ok(policy([good],'2026-12-08').priority<policy([],'2026-12-08').priority);
});
test('assisted practice and same-day repeats do not extend independent spacing',()=>{
 const bad=row('2026-12-01',2);
 const sameDay=row('2026-12-01',10,{at:bad.at+1000,sessionId:'second'});
 assert.equal(policy([bad,sameDay],'2026-12-02').intervalDays,1);
 const coached=row('2026-12-02',10,{assistance:'cue'});
 assert.equal(policy([bad,coached],'2026-12-02').eligible,false);
 assert.equal(policy([bad,coached],'2026-12-03').eligible,true);
 const later=row('2026-12-02',10,{at:coached.at+1000,sessionId:'later'});
 assert.equal(policy([bad,coached,later],'2026-12-03').intervalDays,1);
 assert.equal(policy([row('2026-12-05',10)],'2026-12-03').eligible,false);
});

test('historical unknown assistance is not independent evidence and never extends spacing',()=>{
 const good=row('2026-12-01',10);
 const unknown=row('2026-12-08',10,{assistance:undefined});
 assert.equal(policy([good,unknown],'2026-12-09').intervalDays,1);
 assert.equal(policy([unknown],'2026-12-09').intervalDays,1);
 assert.equal(policy([unknown],'2026-12-08').eligible,false);
 assert.equal(policy([unknown,row('2026-12-08',10,{at:unknown.at+1000,sessionId:'second'})],'2026-12-09').intervalDays,1);
});
