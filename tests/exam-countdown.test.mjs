import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countdown, nextPersonalExam, revisionMilestones } from '../preview/src/features/planner/exam-countdown.ts';
import { dateKey } from '../study-prep/model.js';
const empty = {events:[],tasks:[],holidays:[],subjects:[],term:null,exams:[]};

test('calendar days use Ireland dates and do not lose an hour over DST',()=>{
  assert.equal(dateKey(new Date('2027-06-01T23:30:00Z')),'2027-06-02');
  assert.equal(countdown('2027-03-29','2027-03-27').days,2);
  assert.deepEqual(countdown('2027-06-09','2027-06-01'),{days:8,weeks:1,extraDays:1,status:'upcoming'});
  assert.equal(countdown('2027-06-01','2027-06-01').status,'today');
  assert.equal(countdown('2027-05-31','2027-06-01').status,'past');
  assert.throws(()=>countdown('2027-02-29','2027-06-01'));
  assert.throws(()=>countdown('2027-06-01',''));
});
test('personal countdown chooses future sitting before period on the same day',()=>{
  const data={...empty,exams:[{id:'p',name:'Mocks',start:'2027-06-09',end:'2027-06-20',sittings:[
    {id:'a',subject:'Maths',date:'2027-06-09',start:570,end:690,notes:''},
    {id:'b',subject:'Physics',date:'2027-06-10',start:570,end:690,notes:''}
  ]}]};
  assert.equal(nextPersonalExam(data,'2027-06-01').title,'Maths · Mocks');
  assert.equal(nextPersonalExam(data,'2027-06-10').title,'Physics · Mocks');
  assert.equal(nextPersonalExam(data,'2027-06-11'),null);
  assert.equal(nextPersonalExam(empty,'2027-06-01'),null);
  assert.equal(nextPersonalExam({...empty,exams:[{id:'p',name:'Mocks',start:'2027-06-09',end:null,sittings:[]}]},'2027-06-01').kind,'period');
});
test('optional milestones never recommend dates in the past',()=>{
  const result=revisionMilestones('2027-06-20','2027-06-01');
  assert.deepEqual(result.map(x=>x.date),['2027-06-06','2027-06-13']);
  assert.deepEqual(revisionMilestones('2027-06-05','2027-06-01'),[]);
});
