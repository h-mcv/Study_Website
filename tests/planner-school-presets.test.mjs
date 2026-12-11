import assert from 'node:assert/strict';
import test from 'node:test';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
const today='2026-12-09';
const base=()=>({settings:{schoolId:'st-andrews-college',yearGroup:'5th',periodAssignments:{}},subjects:[],events:[]});
const preset=(s,presetId,days)=>applyPlannerCommand(s,{kind:'set-school-preset',presetId,days},today);
test('school preset day changes preserve original slot identity, year restrictions and supervised lock',()=>{
 const s=base();assert.ok(!readPlannerData(s).schoolPresets.some(p=>p.id==='late-study-3rd'));
 assert.ok(preset(s,'late-study-3rd',[0]).error);
 const added=preset(s,'evening-study',[0,4]);assert.ok(added.snapshot,added.error);
 const old=added.snapshot.events[0];assert.equal(old.skippable,false);assert.equal(old.studyKind,'supervised');
 old.future={keep:true};old.slots[0].other=true;
 const changed=preset(added.snapshot,'evening-study',[0,1,4]).snapshot.events[0];assert.equal(changed.id,old.id);assert.equal(changed.slots[0].id,old.slots[0].id);assert.deepEqual(changed.slots[0].days,[0,1]);
 assert.equal(changed.slots[0].other,true);assert.deepEqual(changed.future,{keep:true});
 assert.ok(applyPlannerCommand(added.snapshot,{kind:'skip-event',id:old.id,date:'2026-12-11',skipped:true},today).error);
 assert.ok(preset(added.snapshot,'evening-study',[2]).error);
 assert.deepEqual(preset(added.snapshot,'evening-study',[]).snapshot.events,[]);
});
test('preset mutation refuses conflicts, duplicate identities and malformed historical times',()=>{
 const s=base();s.events=[{id:'busy',name:'Busy',type:'activity',slots:[{id:'bs',days:[0],start:'16:00',end:'17:00'}]}];
 assert.ok(preset(s,'evening-study',[0]).error);
 const added=preset(base(),'evening-study',[0]).snapshot;
 assert.ok(preset({...added,events:[...added.events,{...added.events[0],id:'duplicate'}]},'evening-study',[0,1]).error);
 added.events[0].slots[0].start='16:00';
 assert.equal(readPlannerData(added).schoolPresets.find(p=>p.id==='evening-study').enabledDays,null);
 assert.ok(preset(added,'evening-study',[0,1]).error);
});


test('explicit Saturday supervised preset remains visible in calendar and not on a school day off',async()=>{
 const {calendarSegments}=await import('../preview/src/features/planner/planner-calendar.ts');
 const added=preset(base(),'saturday-study',[5]);assert.ok(added.snapshot,added.error);
 const saturday='2026-12-12';
 assert.equal(calendarSegments(readPlannerData(added.snapshot),saturday).length,1);
 assert.equal(calendarSegments(readPlannerData({...added.snapshot,holidays:[{id:'h',name:'Closed',kind:'dayoff',start:saturday,end:saturday}]}),saturday).length,0);
 assert.equal(calendarSegments(readPlannerData({...added.snapshot,holidays:[{id:'h',name:'Holiday',kind:'holiday',start:saturday,end:saturday}]}),saturday).length,0);
});
