import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';

const today='2026-12-13';
const original={
 id:'class-maths',name:'Maths class',type:'class',subjectId:'maths',color:'#335CFF',date:'',
 slots:[{id:'one',start:'09:00',end:'10:00',days:[0],unknownSlotValue:true}],unknownEventValue:'keep'
};
const snapshot={
 settings:{},
 subjects:[{id:'maths',name:'Mathematics',examSubject:true,color:'#335CFF',unknownSubjectValue:'keep'}],
 events:[original],
 futureDomain:{mustKeep:true}
};
const changes={
 id:'class-maths',title:'Maths class',type:'class',subjectId:'maths',color:'#E93D82',examSubject:false,
 date:'',slots:[{id:'one',start:'09:15',end:'10:00',days:[0]}],notes:'',location:'Room 4',inSchool:false,supervised:false
};

test('timetable class colours and exam-subject edits update the same event, slot and linked subject atomically',()=>{
 const result=applyPlannerCommand(snapshot,{kind:'save-event-series',event:changes},today);
 assert.ok('snapshot' in result,JSON.stringify(result));
 assert.equal(result.snapshot.events[0].id,original.id);
 assert.equal(result.snapshot.events[0].subjectId,'maths');
 assert.equal(result.snapshot.events[0].color,'#E93D82');
 assert.equal(result.snapshot.events[0].unknownEventValue,'keep');
 assert.deepEqual(result.snapshot.events[0].slots[0],{...original.slots[0],start:'09:15'});
 assert.deepEqual(result.snapshot.subjects,[{...snapshot.subjects[0],color:'#E93D82',examSubject:false}]);
 assert.deepEqual(result.snapshot.futureDomain,snapshot.futureDomain);
 assert.equal(snapshot.events[0].color,'#335CFF');
 assert.equal(snapshot.subjects[0].examSubject,true);
});

test('invalid timetable metadata and conflicting edits leave both event and subject unchanged',()=>{
 const conflicting={
  ...snapshot,
  events:[original,{...original,id:'other',type:'activity',slots:[{id:'other-slot',start:'10:15',end:'11:00',days:[0]}]}],
 };
 const prior=structuredClone(conflicting);
 for(const event of [
  {...changes,color:'rgba(1,2,3,1)'},
  {...changes,type:'activity'},
  {...changes,examSubject:'false'},
  {...changes,slots:[{...changes.slots[0],end:'10:30'}]},
 ]){
  assert.ok('error' in applyPlannerCommand(conflicting,{kind:'save-event-series',event},today));
  assert.deepEqual(conflicting,prior);
 }
});
