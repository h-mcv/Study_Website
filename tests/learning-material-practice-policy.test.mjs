import assert from 'node:assert/strict';
import test from 'node:test';
import {materialPracticePolicy,materialTransferBonus} from '../preview/src/features/learning/material-practice-policy.ts';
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

test('prefer a different covered question after independently repairing a weakness without disclosing cues',()=>{
 const source={id:'m',subjectId:'p',kind:'school-exam'};
 const freshSource={id:'n',subjectId:'p',kind:'worksheet'};
 const old={...q,materialId:'m',prompt:'Calculate the acceleration of a car',reference:'1',sectionIds:['motion','forces']};
 const candidate={...q,id:'new',materialId:'n',prompt:'Find the acceleration of a trolley',reference:'2',teacherMarks:null,sectionIds:['forces','motion']};
 const weak=row('2026-12-01',4),good=row('2026-12-02',9);
 const bonus=(c=candidate,rows=[weak,good],questions=[old,candidate],m=freshSource)=>materialTransferBonus(c,m,questions,[source,freshSource],rows,'2026-12-03');
 assert.equal(bonus(),12);
 assert.equal(bonus(candidate,[weak]),0);
 assert.equal(bonus(candidate,[weak,{...good,assistance:'cue'}]),0);
 assert.equal(bonus(candidate,[weak,{...good,assistance:undefined}]),0);
 assert.equal(bonus({...candidate,sectionIds:['motion']}),0);
 assert.equal(bonus({...candidate,prompt:'  CALCULATE the acceleration of a car '}),0);
 assert.equal(bonus(candidate,[weak,good,{...good,questionId:'new'}]),0);
 assert.equal(bonus(candidate,[weak,good],[candidate]),0);
 assert.equal(bonus({...candidate,teacherMarks:8}),0);
 assert.equal(bonus(candidate,[weak,good],[old,candidate],{...freshSource,subjectId:'maths'}),0);
 assert.equal(bonus({...candidate,materialId:'m',reference:'1'},[weak,good],[old,candidate],source),0);
});

test('a disputed first mark cannot lengthen spacing or promote a later same-day retry',()=>{
 const disputed=row('2026-12-01',10,{disputed:true});
 const later=row('2026-12-01',10,{at:disputed.at+1000,sessionId:'later'});
 assert.equal(policy([disputed,later],'2026-12-02').intervalDays,1);
 assert.equal(policy([disputed,later],'2026-12-02').eligible,true);
 const good=row('2026-12-08',9);
 assert.equal(policy([good,row('2026-12-09',10,{disputed:true})],'2026-12-10').intervalDays,1);
});
test('transfer bonuses require recent accepted repair evidence and current section scope',()=>{
 const source={id:'m',subjectId:'p',kind:'school-exam'},fresh={id:'n',subjectId:'p',kind:'worksheet'};
 const old={...q,materialId:'m',prompt:'First problem',reference:'1',sectionIds:['motion']};
 const candidate={...q,id:'new',materialId:'n',prompt:'Different problem',reference:'2',teacherMarks:null,sectionIds:['motion']};
 const weak=row('2026-12-01',3),good=row('2026-12-03',9);
 const bonus=(rows,date='2026-12-04')=>materialTransferBonus(candidate,fresh,[old,candidate],[source,fresh],rows,date);
 assert.equal(bonus([weak,good]),12);
 assert.equal(bonus([weak,{...good,disputed:true}]),0);
 assert.equal(bonus([weak,{...good,scopeKey:'["other"]'}]),0);
 assert.equal(bonus([weak,good],'2027-02-01'),0);
 assert.equal(bonus([weak,good,row('2026-12-04',10,{disputed:true})],'2026-12-05'),0);
 assert.equal(bonus([weak,good,row('2026-12-04',10,{assistance:'cue'})],'2026-12-05'),0);
});

test('a later unassisted retry after coached or disputed first practice cannot inherit an old long interval',()=>{
 const old=row('2026-12-01',10);
 const coached=row('2026-12-08',9,{assistance:'cue'});
 const retry=row('2026-12-08',10,{at:coached.at+1000,sessionId:'later'});
 assert.equal(policy([old,coached,retry],'2026-12-09').intervalDays,1);
 assert.equal(policy([old,{...coached,assistance:'none',disputed:true},retry],'2026-12-09').intervalDays,1);
 const clean={...coached,assistance:'none'};
 assert.equal(policy([old,clean,retry],'2026-12-09').intervalDays,1);
 assert.equal(policy([old,clean],'2026-12-09').intervalDays,14);
});

test('unattempted reviewed objective and rubric tasks compete with strong written repeats without displacing weak urgent practice',()=>{
 const written={...q,teacherMarks:null},source={kind:'worksheet'};
 const strong=materialPracticePolicy(written,source,[row('2026-12-01',9)],'2026-12-08');
 const weak=materialPracticePolicy(written,source,[row('2026-12-07',2)],'2026-12-08');
 for(const format of [{objectiveTask:{kind:'cloze'}},{rubric:{modality:'speaking'}}]){
  const first=materialPracticePolicy({...written,...format},source,[],'2026-12-08');
  assert.equal(first.eligible,true);
  assert.ok(first.priority>strong.priority);
  assert.ok(first.priority<weak.priority);
  assert.equal(first.intervalDays,null);
 }
});
