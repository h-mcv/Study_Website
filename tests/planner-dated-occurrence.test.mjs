import assert from 'node:assert/strict';
import test from 'node:test';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {calendarSegments} from '../preview/src/features/planner/planner-calendar.ts';
const today='2026-12-09',date='2026-12-10',destination='2026-12-11';
const base=()=>({settings:{},events:[{id:'study',name:'Study',type:'study',studyKind:'self',date:'',skipDates:[],slots:[{id:'time',days:[3],start:'16:00',end:'17:00'}],unknownField:'keep'}]});
const move={kind:'move-study-occurrence',eventId:'study',slotId:'time',sourceDate:date,date:destination,start:'18:00',end:'19:00'};
const apply=(s,c)=>applyPlannerCommand(s,c,today);
test('dated move and undo preserve recurring identity and other weeks',()=>{
 const s=base(),result=apply(s,move);assert.ok(result.snapshot,result.error);
 const moved=result.snapshot,rep=moved.events[1];
 assert.deepEqual(moved.events[0],{...s.events[0],skipDates:[date]});
 assert.equal(rep.replacesEventId,'study');assert.equal(rep.replacesDate,date);assert.equal(rep.unknownField,'keep');
 assert.equal(calendarSegments(readPlannerData(moved),date).length,0);
 assert.equal(calendarSegments(readPlannerData(moved),destination)[0].eventId,rep.id);
 assert.equal(calendarSegments(readPlannerData(moved),'2026-12-17')[0].eventId,'study');
 assert.ok(apply(moved,move).error);assert.ok(apply(moved,{kind:'delete-event',id:'study'}).error);
 assert.ok(apply(moved,{kind:'skip-event',id:'study',date,skipped:false}).error);
 assert.deepEqual(apply(moved,{kind:'restore-study-occurrence',replacementId:rep.id}).snapshot,s);
});
test('move refuses supervised, multiple slots, existing saved work, holidays, conflicts and past dates',()=>{
 const s=base();assert.ok(apply({...s,events:[{...s.events[0],studyKind:'supervised'}]},move).error);
 assert.ok(apply({...s,events:[{...s.events[0],slots:[...s.events[0].slots,{id:'time2',days:[3],start:'18:00',end:'19:00'}]}]},move).error);
 assert.ok(apply({...s,studyPlans:{[date]:{blocks:[{blockEventId:'study',items:[{id:'saved'}]}]}}},move).error);
 assert.ok(apply({...s,holidays:[{id:'h',name:'Away',kind:'holiday',start:destination,end:destination}]},move).error);
 assert.ok(apply({...s,events:[...s.events,{id:'busy',name:'Busy',type:'activity',date:destination,slots:[{id:'b',days:[],start:'18:30',end:'19:30'}]}]},move).error);
 assert.ok(apply(s,{...move,date:'2026-12-08'}).error);
});

test('historical replacement does not permanently lock later recurring times',()=>{
 const s=base(),moved=apply(s,move).snapshot;
 const old=moved.events[0],slot=old.slots[0];
 const result=applyPlannerCommand(moved,{kind:'save-event-slot',eventId:old.id,slot:{id:slot.id,days:[3],start:'17:00',end:'18:00'}},'2026-12-12');
 assert.ok(result.snapshot,result.error);
 assert.deepEqual(result.snapshot.events[1],moved.events[1]);
});

test('the delete-time question names every day that goes and says when it is the whole entry', async () => {
 const {deleteTimeQuestion}=await import('../preview/src/features/planner/planner-model.ts');
 assert.equal(deleteTimeQuestion('Maths','09:00 – 10:00',[2,0],false),'Delete the 09:00 – 10:00 time for Maths (Monday, Wednesday)? It is the only time, so this removes the whole entry.');
 assert.equal(deleteTimeQuestion('Maths','09:00 – 10:00',[4],true),'Delete the 09:00 – 10:00 time for Maths (Friday)?');
});
