import assert from 'node:assert/strict';
import test from 'node:test';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {calendarSegments} from '../preview/src/features/planner/planner-calendar.ts';
import {timetableBoundaries,timetableGroups,timetableLanes,timetableStyles,timetableDetailId} from '../preview/src/features/planner/timetable-layout.ts';
const today='2026-12-09';
const snapshot={settings:{other:'keep'},events:[
 {id:'m',name:'Maths',type:'class',subjectId:'m',date:today,color:'#123456',slots:[{id:'m1',start:'09:15',end:'10:15',days:[]}]},
 {id:'p',name:'Physics',type:'class',subjectId:'p',date:today,slots:[{id:'p1',start:'09:45',end:'11:00',days:[]}]},
 {id:'s',name:'Study',type:'study',subjectId:'m',date:today,slots:[{id:'s1',start:'11:00',end:'11:30',days:[]}]},
]};
test('visual timetable preserves ten legacy styles and safely validates appearance updates',()=>{
 assert.equal(timetableStyles.length,10);
 for(const {id} of timetableStyles){
  const result=applyPlannerCommand(snapshot,{kind:'save-timetable-appearance',style:id,accent:'#654321'},today);
  assert.ok(result.snapshot,result.error);
  assert.deepEqual(result.snapshot.settings,{other:'keep',timetableStyle:id,timetableAccentColor:'#654321'});
  assert.equal(readPlannerData(result.snapshot).timetableStyle,id);
 }
 assert.ok(applyPlannerCommand(snapshot,{kind:'save-timetable-appearance',style:'invalid',accent:'#123456'}).error);
 assert.ok(applyPlannerCommand(snapshot,{kind:'save-timetable-appearance',style:'boxes',accent:'url(bad)'}).error);
 assert.equal(readPlannerData(snapshot).events[0].color,'#123456');
});
test('timetable boundaries, interval lanes and subject groups preserve exact occurrence identity',()=>{
 const day={key:today,label:'Wednesday',date:today,slots:calendarSegments(readPlannerData(snapshot),today)};
 assert.deepEqual(timetableBoundaries([day],true),[555,585,615,660,690]);
 assert.deepEqual(timetableBoundaries([day],false),[540,600,660,720]);
 const lanes=timetableLanes(day.slots);assert.equal(lanes.lanes,2);assert.deepEqual(lanes.placements.map(p=>p.lane),[0,1,0]);
 assert.equal(timetableGroups([day]).find(g=>g.name==='Maths').items.length,2);
 assert.equal(new Set(day.slots.map(slot=>timetableDetailId(day,slot))).size,3);
});
