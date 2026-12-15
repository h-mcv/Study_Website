import assert from 'node:assert/strict';
import test from 'node:test';
import {applyDuplicateClassCleanup,duplicateClassGroups,duplicateReviewSignature} from '../preview/src/features/classes/duplicate-classes.ts';

const slot=(id,days,start='09:00',end='10:00')=>({id,days,start,end});
const classEvent=(id,slots,extra={})=>({id,type:'class',name:'Mathematics',subjectId:'maths',slots,...extra});

test('duplicate class review keeps earlier exact copies and preserves independent weekdays, slots and subjects',()=>{
 const snapshot={settings:{},subjects:[{id:'maths',name:'Mathematics'}],events:[
  classEvent('one',[slot('a',[0,1])]),
  classEvent('two',[{...slot('b',[0,2]),source:'photo'},slot('c',[3])],{metadata:{teacher:'Fixture'}}),
  classEvent('three',[slot('d',[0],'11:00','12:00')]),
  classEvent('four',[slot('e',[0])]),
  {...classEvent('different',[slot('f',[0])]),subjectId:'english'},
 ]};
 const groups=duplicateClassGroups(snapshot);
 assert.deepEqual(groups.map(group=>group.subjectName),['Mathematics']);
 assert.deepEqual(groups[0].instances.map(row=>[row.eventId,row.day,row.keep]),[
  ['one',0,true],['two',0,false],['four',0,false],['three',0,true],['one',1,true],['two',2,true],['two',3,true],
 ]);
 const command={signature:duplicateReviewSignature(groups),remove:groups[0].instances.filter(row=>!row.keep).map(row=>row.key)};
 const result=applyDuplicateClassCleanup(snapshot,command);
 assert.ok('snapshot' in result);
 assert.deepEqual(result.snapshot.events,[
  snapshot.events[0],{...snapshot.events[1],slots:[{...snapshot.events[1].slots[0],days:[2]},snapshot.events[1].slots[1]]},
  snapshot.events[2],snapshot.events[4],
 ]);
 assert.deepEqual(result.snapshot.subjects,snapshot.subjects);
 assert.deepEqual(snapshot.events[1].slots[0].days,[0,2]);
 assert.match(applyDuplicateClassCleanup(result.snapshot,command).error,/changed/);
});

test('linked or managed occurrences stay checked and cannot be removed by a submitted review',()=>{
 const snapshot={settings:{},subjects:[{id:'maths',name:'Mathematics'}],events:[
  classEvent('plain',[slot('a',[0])]),
  classEvent('managed',[slot('b',[0])],{periodBased:true}),
  classEvent('linked',[slot('c',[0])]),
 ],reminders:[{eventId:'linked',targetDate:'2026-12-14',text:'Bring work'}]};
 const groups=duplicateClassGroups(snapshot);
 const rows=groups[0].instances;
 assert.deepEqual(rows.map(row=>[row.eventId,row.protected,row.keep]),[['plain',false,false],['managed',true,true],['linked',true,true]]);
 const signature=duplicateReviewSignature(groups);
 assert.match(applyDuplicateClassCleanup(snapshot,{signature,remove:[rows[2].key]}).error,/available/);
 const changed={...snapshot,reminders:[...snapshot.reminders,{eventId:'plain',targetDate:'2026-12-14'}]};
 assert.match(applyDuplicateClassCleanup(changed,{signature,remove:[rows[0].key]}).error,/changed/);
});
