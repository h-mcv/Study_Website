import assert from 'node:assert/strict';
import test from 'node:test';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {schoolSyncPreview,schoolSyncFingerprint} from '../preview/src/features/planner/school-schedule-sync.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
const today='2026-12-09';
const base=()=>({settings:{schoolId:'st-andrews-college',yearGroup:'5th',needsScheduleSync:true,periodAssignments:{}},subjects:[{id:'m',name:'Maths',active:true},{id:'p',name:'Physics',active:true}],events:[
 {id:'m1',type:'class',name:'Maths',subjectId:'m',date:'',inSchool:true,teacher:'Teacher',details:'Details',slots:[{id:'m1s',days:[0,1],start:'08:55',end:'10:15'}],extra:'keep'},
 {id:'p1',type:'class',name:'Physics',subjectId:'p',date:'',inSchool:true,slots:[{id:'p1s',days:[0],start:'11:00',end:'11:30'}]},
 {id:'s1',type:'study',name:'Evening Study',date:'',inSchool:true,studyKind:'supervised',skippable:false,slots:[{id:'s1s',days:[0,1],start:'16:15',end:'17:30'}]},
]});
test('reviewed whole-series school sync retains exact event and slot identities and leaves unmatched series intact',()=>{
 const s=base(),view=schoolSyncPreview(s);assert.deepEqual(view.matches.map(m=>m.eventId),['m1','s1']);assert.equal(view.unmatchedClasses,1);
 const result=applyPlannerCommand(s,{kind:'sync-school-schedule',fingerprint:schoolSyncFingerprint(view)},today);
 assert.ok(result.snapshot,result.error);
 const synced=result.snapshot;
 assert.deepEqual(synced.events,[{...s.events[0],periodBased:true},s.events[1],{...s.events[2],presetKey:'evening-study'}]);
 assert.deepEqual(synced.settings.periodAssignments,{0:{p1:'m',p2:'m'},1:{p1:'m',p2:'m'}});
 assert.equal(synced.settings.needsScheduleSync,false);
 assert.equal(readPlannerData(synced).schoolPresets.find(p=>p.id==='evening-study').enabledDays.length,2);
 assert.ok(applyPlannerCommand(s,{kind:'sync-school-schedule',fingerprint:'stale'},today).error);
 const details=applyPlannerCommand(synced,{kind:'save-managed-event-details',eventId:'m1',location:'New teacher',notes:'New note'},today);
 assert.ok(details.snapshot,details.error);assert.deepEqual(details.snapshot.events[0],{...synced.events[0],teacher:'New teacher',details:'New note'});
});
test('school sync refuses partial, multiple-series, break-straddling, locked-state-changing and conflicting adoption',()=>{
 const s=base();s.events[0].slots[0].days=[0,5];s.events[2].studyKind='self';s.events[2].skippable=true;
 assert.equal(schoolSyncPreview(s).matches.length,0);
 const split=base();split.events[0].slots=[{id:'a',days:[0],start:'08:55',end:'09:35'},{id:'b',days:[0],start:'09:35',end:'10:15'}];
 assert.ok(!schoolSyncPreview(split).matches.some(m=>m.eventId==='m1'));
 const clash=base();clash.settings.periodAssignments={0:{p1:'p'}};
 assert.ok(!schoolSyncPreview(clash).matches.some(m=>m.eventId==='m1'));
});
