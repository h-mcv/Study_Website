import assert from 'node:assert/strict';
import test from 'node:test';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
const today='2026-12-09';
const base=()=>({settings:{schoolId:'st-andrews-college',yearGroup:'5th',periodAssignments:{}},subjects:[{id:'m',name:'Maths',active:true,color:'#123456'},{id:'p',name:'Physics',active:true}],events:[]});
const assign=(s,day,periodId,subjectId)=>applyPlannerCommand(s,{kind:'set-school-period',day,periodId,subjectId},today);
test('school period assignment merges doubles and repeats, preserves class ID and unrelated metadata',()=>{
 let s=base();const a=assign(s,0,'p1','m');assert.ok(a.snapshot,a.error);s=a.snapshot;
 const id=s.events[0].id,slot=s.events[0].slots[0].id;s.events[0].teacher='Teacher';s.events[0].future={keep:true};
 s=assign(s,1,'p1','m').snapshot;assert.equal(s.events[0].slots[0].id,slot);assert.deepEqual(s.events[0].slots[0].days,[0,1]);
 s=assign(s,0,'p2','m').snapshot;assert.equal(s.events[0].id,id);assert.equal(s.events[0].teacher,'Teacher');assert.deepEqual(s.events[0].future,{keep:true});
 assert.deepEqual(s.events[0].slots.map(x=>[x.start,x.end,x.days]),[['08:55','10:15',[0]],['08:55','09:35',[1]]]);
 s=assign(s,0,'p2','p').snapshot;assert.equal(s.events.find(e=>e.subjectId==='m').id,id);assert.equal(s.events.find(e=>e.subjectId==='p').slots[0].start,'09:35');
 assert.equal(readPlannerData(s).schoolPeriods.periods[2].length,8);
 assert.ok(assign(s,2,'p7','m').error);assert.ok(assign(s,0,'break','m').error);
 const erased=assign(s,0,'p2',null).snapshot;assert.equal(erased.events.length,1);assert.equal(erased.settings.periodAssignments[0].p2,undefined);
 assert.ok(assign({...s,events:[...s.events,{id:'busy',name:'Busy',type:'activity',slots:[{id:'bs',days:[0],start:'10:15',end:'10:55'}]}]},0,'p3','m').error);
});
test('school timetable rejects malformed assignments and orphaning upcoming class reminders',()=>{
 const initial=assign(base(),0,'p1','m').snapshot;
 const event=initial.events[0];
 const withReminder={...initial,reminders:[{id:'r',eventId:event.id,targetDate:'2026-12-14',dismissed:false}]};
 assert.ok(assign(withReminder,0,'p1',null).error);
 assert.ok(assign({...initial,settings:{...initial.settings,periodAssignments:{2:{p9:'m'}}}},0,'p1',null).error);
 assert.ok(assign({...initial,settings:{...initial.settings,periodAssignments:undefined}},0,'p1',null).error);
});
