import test from 'node:test';
import assert from 'node:assert/strict';
import {buildQueue,orderQueue,summariseSubjects,nearDate} from '../preview/src/designs/home-model.ts';

const today='2026-12-30';
const task=(id,due,extra={})=>({id,title:id,subjectId:'maths',subject:'Maths',due,minutes:20,done:false,type:'homework',kind:'',notes:'',online:false,...extra});
const data=(extra={})=>({events:[],tasks:[],holidays:[],exams:[],subjects:[{id:'maths',name:'Maths'},{id:'irish',name:'Irish'}],term:null,...extra});

test('the queue puts late work before today, then the week ahead, and leaves out done and distant work',()=>{
 const queue=buildQueue(data({tasks:[task('week','2027-01-03'),task('today','2026-12-30'),task('late','2026-12-28'),task('done','2026-12-30',{done:true}),task('far','2027-02-01'),task('undated',null)]}),today);
 assert.deepEqual(queue.map(item=>item.task.id),['late','today','week']);
 assert.deepEqual(queue.map(item=>item.due),['overdue','today','soon']);
});

test('setting an item aside moves it to the back and picking one brings it forward',()=>{
 const queue=buildQueue(data({tasks:[task('a','2026-12-30'),task('b','2026-12-31'),task('c','2027-01-01')]}),today);
 assert.deepEqual(orderQueue(queue,['task:a'],null).map(item=>item.task.id),['b','c','a']);
 assert.deepEqual(orderQueue(queue,['task:a'],'task:c').map(item=>item.task.id),['c','b','a']);
 assert.equal(queue[0].task.id,'a','the original order is not changed');
});

test('subjects are ranked by what needs attention soonest',()=>{
 const summaries=summariseSubjects(data({
  tasks:[task('irish late','2026-12-29',{subjectId:'irish'}),task('maths week','2027-01-02')],
  exams:[{id:'mock',name:'Mocks',start:null,end:null,sittings:[{id:'s',subjectId:'maths',subject:'Maths',date:'2027-01-06',start:540,end:660,notes:''}]}]
 }),today,0);
 assert.deepEqual(summaries.map(item=>item.id),['irish','maths']);
 assert.equal(summaries[0].late,1);
 assert.deepEqual(summaries[1].nextExam,{date:'2027-01-06',name:'Mocks',days:7});
 assert.equal(summaries[1].nextClass,null,'no timetable means no next class, not a made-up one');
});

test('with nothing pressing, the subject due soonest comes first rather than the first by name',()=>{
 const summaries=summariseSubjects(data({tasks:[task('maths','2027-01-04'),task('irish','2027-01-01',{subjectId:'irish'})],subjects:[{id:'maths',name:'Applied Maths'},{id:'irish',name:'Irish'}]}),today,0);
 assert.deepEqual(summaries.map(item=>item.id),['irish','maths']);
});

test('near dates read the way a student would say them',()=>{
 assert.equal(nearDate(today,today),'Today');
 assert.equal(nearDate('2026-12-31',today),'Tomorrow');
 assert.equal(nearDate('2026-12-31',today,true),'tomorrow');
 assert.equal(nearDate('2027-01-02',today),'Sat');
 assert.equal(nearDate('2027-01-20',today),'20 Jan');
});
