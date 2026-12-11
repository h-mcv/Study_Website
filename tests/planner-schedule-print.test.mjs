import assert from 'node:assert/strict';
import test from 'node:test';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {schedulePrint} from '../preview/src/features/planner/schedule-print.ts';
const monday='2027-01-04';
const fixture=()=>({settings:{},subjects:[{id:'m',name:'Maths'}],events:[
 {id:'m',name:'Maths class',type:'class',subjectId:'m',skipDates:[monday],slots:[{id:'m1',days:[0,1],start:'09:00',end:'10:00'}]},
 {id:'s',name:'Study',type:'study',studyKind:'supervised',slots:[{id:'s1',days:[0],start:'16:00',end:'17:00'}]},
 {id:'a',name:'One-off activity',type:'activity',date:monday,slots:[{id:'a1',days:[],start:'12:00',end:'13:00'}]},
 ],holidays:[{id:'h',name:'Closed',kind:'dayoff',start:'2027-01-05',end:'2027-01-05'}],
 exams:[{id:'e',name:'Test',sittings:[{id:'es',subjectId:'m',subjectName:'Maths',date:monday,time:'11:00',end:'11:30'}]}],
 studyPlans:{[monday]:{blocks:[{blockEventId:'s',blockSlotId:'s1',start:960,end:1020,items:[{id:'i',subjectId:'m',label:'Algebra',minutes:30,logged:true,loggedLabel:'Algebra questions'},{id:'j',subjectId:'m',label:'Geometry',minutes:30,logged:false,loggedLabel:''}]}]}}});
test('weekly pattern excludes dated events, skip dates and saved study details; dated print includes actual schedule and logged labels',()=>{
 const snapshot=fixture(),before=structuredClone(snapshot),data=readPlannerData(snapshot);
 const regular=schedulePrint(data,monday,'pattern'),dated=schedulePrint(data,'2027-01-06','dated');
 assert.equal(regular.days.length,7);assert.equal(dated.monday,monday);
 assert.deepEqual(regular.days[0].entries.map(e=>e.title),['Maths class','Study']);
 assert.deepEqual(regular.days[1].entries.map(e=>e.title),['Maths class']);
 assert.deepEqual(dated.days[0].entries.map(e=>e.title),['Maths exam','One-off activity','Study']);
 assert.deepEqual(dated.days[0].entries.at(-1).items.map(i=>[i.label,i.logged]),[['Algebra questions',true],['Geometry',false]]);
 assert.deepEqual(dated.days[1].entries,[]);assert.match(dated.days[1].holiday,/Closed/);
 assert.deepEqual(snapshot,before);
});
test('print does not attach stale or unreadable study activities to changed timetable times',()=>{
 const s=fixture();s.events[1].slots[0].end='16:30';
 const changed=schedulePrint(readPlannerData(s),monday,'dated').days[0].entries.at(-1);
 assert.deepEqual(changed.items,[]);assert.match(changed.note,/do not match/);
 s.studyPlans[monday].blocks=null;
 const invalid=schedulePrint(readPlannerData(s),monday,'dated').days[0].entries.at(-1);
 assert.match(invalid.note,/recovery/);
});
