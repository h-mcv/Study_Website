import assert from 'node:assert/strict';
import {test} from 'node:test';
import {printablePlan} from '../preview/src/features/planner/printable-plan.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
const input={week:'2027-03-29',days:[0],start:960,end:1140,blockMinutes:25,breakMinutes:5,
 targets:[{id:'a',name:'Maths',minutes:100,priority:5},{id:'b',name:'Music',minutes:50,priority:3}],fixed:[]};
test('printable plan respects target, daily limits and rest gaps',()=>{
 const result=printablePlan(input);
 assert.equal(result.totalMinutes,150);
 assert.equal(result.schedule[0].name,'Maths');
 assert.equal(result.schedule[1].name,'Music');
 assert.ok(result.schedule.every((b,i)=>b.start>=960&&b.end<=1140&&(i===0||b.start>=result.schedule[i-1].end+5)));
 assert.ok(result.targets.every(t=>t.remaining===0));
 assert.throws(()=>printablePlan({...input,week:'2027-03-30'}));
 assert.throws(()=>printablePlan({...input,days:[]}));
 assert.throws(()=>printablePlan({...input,blockMinutes:0}));
});
test('existing calendar, exam and fixed activities remain occupied',()=>{
 const data=readPlannerData({settings:{},events:[{id:'a',name:'Class',type:'class',slots:[{start:'16:00',end:'16:30',days:[0]}]}],exams:[{id:'e',name:'Exam',sittings:[{id:'s',date:'2027-03-29',time:'17:00',end:'17:30'}]}]});
 const result=printablePlan({...input,fixed:[{day:0,start:1080,end:1110,name:'Travel'}]},data);
 assert.ok(result.schedule.length>0);
 assert.ok(result.schedule.every(b=>b.start>=990&&!(b.start<1050&&1020<b.end)&&!(b.start<1110&&1080<b.end)));
 assert.ok(result.targets.some(t=>t.remaining>0));
 assert.equal(result.totalMinutes+result.targets.reduce((n,t)=>n+t.remaining,0),150);
});
test('does not silently fill explicit fixed activities on holiday',()=>{
 const data=readPlannerData({settings:{},holidays:[{id:'h',name:'Holiday',start:input.week,end:input.week,kind:'holiday'}]});
 const result=printablePlan({...input,fixed:[{day:0,start:960,end:1140,name:'Away'}]},data);
 assert.equal(result.totalMinutes,0);
});
