import assert from 'node:assert/strict';
import test from 'node:test';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
const today='2026-12-09';
const fixture=()=>({settings:{},subjects:[{id:'m',name:'Maths',active:true},{id:'p',name:'Physics',active:true}],events:[{id:'e',name:'Supervised study',type:'study',studyKind:'supervised',date:today,slots:[{id:'s',start:'16:15',end:'17:30',days:[]}]}],studyPlans:{'2026-12-08':{extra:true,blocks:[{blockEventId:'old',blockSlotId:'old-slot',start:900,end:945,items:[{id:'history',subjectId:'m',label:'Algebra',minutes:45,logged:true,loggedLabel:'Algebra'}]}]}},coins:2});
const add={kind:'add-study-item',date:today,eventId:'e',slotId:'s',subjectId:'m',label:'Review: Calculus',minutes:45};
test('manual study edits respect actual scheduled duration and keep historical logs',()=>{
 const snapshot=fixture(),first=applyPlannerCommand(snapshot,add,today);
 assert.ok(first.snapshot,first.error);assert.deepEqual(first.snapshot.studyPlans['2026-12-08'],snapshot.studyPlans['2026-12-08']);
 assert.equal(readPlannerData(first.snapshot).studyDays[1].blocks[0].items[0].minutes,45);
 assert.ok(applyPlannerCommand(first.snapshot,{...add,minutes:31},today).error);
 assert.ok(applyPlannerCommand(first.snapshot,{...add,slotId:'wrong'},today).error);
 assert.ok(applyPlannerCommand(snapshot,{...add,date:'2026-12-08'},today).error);
 const second=applyPlannerCommand(first.snapshot,{...add,subjectId:'p',label:'Mechanics',minutes:30},today);
 assert.ok(second.snapshot,second.error);const items=second.snapshot.studyPlans[today].blocks[0].items;
 const removed=applyPlannerCommand(second.snapshot,{kind:'remove-study-item',date:today,eventId:'e',slotId:'s',itemId:items[1].id},today);
 assert.ok(removed.snapshot,removed.error);assert.deepEqual(removed.snapshot.studyPlans[today].blocks[0].items,[items[0]]);
});
test('logging creates original review evidence and awards original coins exactly once',()=>{
 const snapshot=applyPlannerCommand(fixture(),add,today).snapshot;
 const item=snapshot.studyPlans[today].blocks[0].items[0];
 const command={kind:'log-study-item',date:today,eventId:'e',slotId:'s',itemId:item.id,actualLabel:'Differentiation'};
 const saved=applyPlannerCommand(snapshot,command,today);assert.ok(saved.snapshot,saved.error);
 assert.equal(saved.snapshot.coins,10);assert.equal(saved.snapshot.subjects[0].lastReview,today);
 assert.equal(saved.snapshot.topics[0].label,'Differentiation');assert.equal(saved.snapshot.topics[0].nextReview,'2026-12-12');
 assert.equal(saved.snapshot.studyPlans[today].blocks[0].items[0].logged,true);
 assert.ok(applyPlannerCommand(saved.snapshot,command,today).error);
 assert.ok(applyPlannerCommand(saved.snapshot,{kind:'remove-study-item',date:today,eventId:'e',slotId:'s',itemId:item.id},today).error);
 assert.equal(snapshot.coins,2);assert.equal(snapshot.studyPlans[today].blocks[0].items[0].logged,false);
 assert.ok(applyPlannerCommand(snapshot,{...command,date:'2026-12-10'},today).error);
});
test('historical logging never regresses a later topic review or modifies unrelated topics',()=>{
 const snapshot=applyPlannerCommand(fixture(),add,today).snapshot;
 snapshot.classTopics=[{id:'ct',subjectId:'m',label:'Calculus',lastStudied:'2026-12-10',rating:'good'},{id:'x',subjectId:'p',label:'Mechanics'}];
 snapshot.studyPlans[today].blocks[0].items[0].classTopicId='ct';
 const item=snapshot.studyPlans[today].blocks[0].items[0];
 const saved=applyPlannerCommand(snapshot,{kind:'log-study-item',date:today,eventId:'e',slotId:'s',itemId:item.id,actualLabel:'Calculus'},today);
 assert.ok(saved.snapshot,saved.error);assert.deepEqual(saved.snapshot.classTopics,snapshot.classTopics);assert.equal(saved.snapshot.topics,undefined);
});

test('automatic generation fills existing blocks with interleaved due topics and tasks without replacing logged work',()=>{
 const snapshot=fixture();
 snapshot.subjects[0].target=300;snapshot.subjects[1].target=180;
 snapshot.classTopics=[{id:'m-due',subjectId:'m',label:'Calculus',status:'done',rating:'bad',lastStudied:'2026-12-01'},{id:'m-recent',subjectId:'m',label:'Functions',status:'done',rating:'good',lastStudied:today},{id:'p-learning',subjectId:'p',label:'Mechanics',status:'learning'}];
 snapshot.tasks=[{id:'hw',subjectId:'m',title:'Homework due',type:'homework',due:today,minutes:30,done:false}];
 const generated=applyPlannerCommand(snapshot,{kind:'generate-study-plan',date:today},today);
 assert.ok(generated.snapshot,generated.error);
 const items=generated.snapshot.studyPlans[today].blocks[0].items;
 assert.deepEqual(items.map(i=>i.subjectId),['m','p']);assert.equal(items[0].taskId,'hw');
 assert.equal(items[1].classTopicId,'p-learning');assert.equal(items.reduce((n,i)=>n+i.minutes,0),75);
 assert.deepEqual(generated.snapshot.studyPlans['2026-12-08'],snapshot.studyPlans['2026-12-08']);
 assert.ok(applyPlannerCommand(generated.snapshot,{kind:'generate-study-plan',date:today},today).error);
});
test('custom planning reads the exact legacy weekday/event/slot template and manual mode blocks automatic planning',()=>{
 const snapshot=fixture();
 snapshot.settings={studyPlanningMode:'custom',customStudyTimetable:{slots:{'2|e|s':[{subjectId:'p',minutes:30},{subjectId:'m',minutes:45}]}}};
 const generated=applyPlannerCommand(snapshot,{kind:'generate-study-plan',date:today},today);
 assert.ok(generated.snapshot,generated.error);
 assert.deepEqual(generated.snapshot.studyPlans[today].blocks[0].items.map(i=>[i.subjectId,i.minutes]),[['p',30],['m',45]]);
 const manual=applyPlannerCommand(snapshot,{kind:'set-planning-mode',mode:'none'},today);
 assert.equal(manual.snapshot.settings.studyEngineDisabled,true);
 assert.deepEqual(manual.snapshot.settings.customStudyTimetable,snapshot.settings.customStudyTimetable);
 assert.ok(applyPlannerCommand(manual.snapshot,{kind:'generate-study-plan',date:today},today).error);
});

test('weekly template edits validate recurring block capacity and preserve other allocations and saved logs',()=>{
 const snapshot=fixture();snapshot.events[0].date='';snapshot.events[0].slots[0].days=[2];
 snapshot.settings={studyPlanningMode:'custom',customStudyTimetable:{other:true,slots:{'1|older|slot':[{subjectId:'m',minutes:15}]}}};
 const command={kind:'save-custom-template',key:'2|e|s',entries:[{subjectId:'p',minutes:30},{subjectId:'m',minutes:45}]};
 const saved=applyPlannerCommand(snapshot,command,today);assert.ok(saved.snapshot,saved.error);
 assert.deepEqual(saved.snapshot.settings.customStudyTimetable.slots['1|older|slot'],snapshot.settings.customStudyTimetable.slots['1|older|slot']);
 assert.equal(saved.snapshot.settings.customStudyTimetable.other,true);
 assert.deepEqual(saved.snapshot.studyPlans,snapshot.studyPlans);
 assert.deepEqual(readPlannerData(saved.snapshot).customTemplate[0].entries,command.entries);
 assert.ok(applyPlannerCommand(snapshot,{...command,entries:[{subjectId:'p',minutes:76}]},today).error);
 assert.ok(applyPlannerCommand(snapshot,{...command,entries:[{subjectId:'m',minutes:10},{subjectId:'m',minutes:15}]},today).error);
 assert.ok(applyPlannerCommand(snapshot,{...command,key:'3|e|s'},today).error);
 const generated=applyPlannerCommand(saved.snapshot,{kind:'generate-study-plan',date:today},today);
 assert.ok(generated.snapshot,generated.error);
 assert.deepEqual(generated.snapshot.studyPlans[today].blocks[0].items.map(i=>[i.subjectId,i.minutes]),[['p',30],['m',45]]);
});


test('bulk custom template fills only empty recurring sessions, rotates active exam subjects and clears only in-scope entries',()=>{
 const snapshot=fixture();snapshot.events[0].date='';snapshot.events[0].slots[0].days=[0,1,2];
 snapshot.subjects.push({id:'inactive',name:'Inactive',active:false},{id:'other',name:'Other',examSubject:false});
 snapshot.settings={customStudyTimetable:{extra:true,slots:{'0|e|s':[{subjectId:'m',minutes:15,extra:true}],'9|old|slot':[{subjectId:'p',minutes:15}]}}};
 const filled=applyPlannerCommand(snapshot,{kind:'update-custom-template',action:'fill-empty'},today);
 assert.ok(filled.snapshot,filled.error);
 const slots=filled.snapshot.settings.customStudyTimetable.slots;
 assert.deepEqual(slots['0|e|s'],snapshot.settings.customStudyTimetable.slots['0|e|s']);
 assert.deepEqual(slots['1|e|s'],[{subjectId:'m',minutes:35},{subjectId:'p',minutes:35}]);
 assert.deepEqual(slots['2|e|s'],slots['1|e|s']);
 assert.deepEqual(slots['9|old|slot'],snapshot.settings.customStudyTimetable.slots['9|old|slot']);
 assert.deepEqual(filled.snapshot.studyPlans,snapshot.studyPlans);
 assert.equal(filled.snapshot.settings.customStudyTimetable.extra,true);
 const cleared=applyPlannerCommand(filled.snapshot,{kind:'update-custom-template',action:'clear'},today);
 assert.ok(cleared.snapshot,cleared.error);
 assert.deepEqual(cleared.snapshot.settings.customStudyTimetable.slots,{'9|old|slot':slots['9|old|slot']});
 assert.deepEqual(cleared.snapshot.studyPlans,snapshot.studyPlans);
 const broken=structuredClone(snapshot);broken.settings.customStudyTimetable.slots['1|e|s']={damaged:true};
 assert.ok(applyPlannerCommand(broken,{kind:'update-custom-template',action:'fill-empty'},today).error);
 assert.ok(applyPlannerCommand(broken,{kind:'update-custom-template',action:'clear'},today).error);
});

test('explicit regeneration replaces only unlogged items on the selected date and reconciles changed empty block times',()=>{
 const snapshot=fixture();
 const added=applyPlannerCommand(snapshot,add,today).snapshot;
 const item=added.studyPlans[today].blocks[0].items[0];
 const logged=applyPlannerCommand(added,{kind:'log-study-item',date:today,eventId:'e',slotId:'s',itemId:item.id,actualLabel:'Calculus'},today).snapshot;
 const second=applyPlannerCommand(logged,{...add,subjectId:'p',label:'Old draft',minutes:30},today).snapshot;
 second.studyPlans[today].blocks[0].future={keep:true};
 const regenerated=applyPlannerCommand(second,{kind:'regenerate-study-plan',date:today},today);
 assert.ok(regenerated.snapshot,regenerated.error);
 const block=regenerated.snapshot.studyPlans[today].blocks[0];
 assert.deepEqual(block.items[0],logged.studyPlans[today].blocks[0].items[0]);
 assert.equal(block.items[1].subjectId,'p');assert.notEqual(block.items[1].label,'Old draft');
 assert.deepEqual(block.future,{keep:true});
 assert.deepEqual(regenerated.snapshot.studyPlans['2026-12-08'],snapshot.studyPlans['2026-12-08']);
 assert.equal(regenerated.snapshot.coins,logged.coins);
 const moved=structuredClone(added);moved.events[0].slots[0].end='18:00';
 assert.ok(applyPlannerCommand(moved,{kind:'generate-study-plan',date:today},today).error);
 const fixed=applyPlannerCommand(moved,{kind:'regenerate-study-plan',date:today},today);
 assert.ok(fixed.snapshot,fixed.error);assert.equal(fixed.snapshot.studyPlans[today].blocks[0].end,1080);
 const movedLogged=structuredClone(logged);movedLogged.events[0].slots[0].end='18:00';
 assert.ok(applyPlannerCommand(movedLogged,{kind:'regenerate-study-plan',date:today},today).error);
 assert.ok(applyPlannerCommand(second,{kind:'regenerate-study-plan',date:'2026-12-08'},today).error);
});


test('edit unlogged study activity preserves identity, unknown fields and links and never exceeds block duration',()=>{
 const snapshot=applyPlannerCommand(fixture(),add,today).snapshot;
 const item=snapshot.studyPlans[today].blocks[0].items[0];
 item.future={keep:true};
 const command={kind:'edit-study-item',date:today,eventId:'e',slotId:'s',itemId:item.id,label:'Algebra',minutes:60};
 const edited=applyPlannerCommand(snapshot,command,today);
 assert.ok(edited.snapshot,edited.error);
 assert.deepEqual(edited.snapshot.studyPlans[today].blocks[0].items[0],{...item,label:'Algebra',minutes:60});
 assert.deepEqual(edited.snapshot.studyPlans['2026-12-08'],snapshot.studyPlans['2026-12-08']);
 assert.ok(applyPlannerCommand(snapshot,{...command,minutes:76},today).error);
 assert.equal(item.label,'Review: Calculus');
 item.classTopicId='linked';
 assert.ok(applyPlannerCommand(snapshot,command,today).error);
 assert.ok(applyPlannerCommand(snapshot,{...command,label:item.label},today).snapshot);
 item.logged=true;item.loggedLabel='Calculus';
 assert.ok(applyPlannerCommand(snapshot,{...command,label:item.label},today).error);
});

test('the weekly timetable saves all edited days atomically and leaves unread or unrelated entries intact',()=>{
 const snapshot=fixture();snapshot.events[0].date='';snapshot.events[0].slots[0].days=[1,2];
 const preserved=[{subjectId:'p',minutes:15,custom:'keep'}];
 snapshot.settings={customStudyTimetable:{extra:true,slots:{'9|older|slot':preserved}}};
 const day=(key,minutes)=>({key,entries:[{subjectId:'m',minutes}]});
 const command={kind:'save-custom-timetable',changes:[day('1|e|s',25),day('2|e|s',45)]};
 const applied=applyPlannerCommand(snapshot,command,today);
 assert.ok(applied.snapshot,applied.error);
 assert.deepEqual(applied.snapshot.settings.customStudyTimetable.slots,{
  '9|older|slot':preserved,'1|e|s':command.changes[0].entries,'2|e|s':command.changes[1].entries,
 });
 assert.deepEqual(applied.snapshot.studyPlans,snapshot.studyPlans);
 assert.ok(applyPlannerCommand(snapshot,{...command,changes:[day('1|e|s',25),day('2|e|s',80)]},today).error);
 assert.ok(applyPlannerCommand(snapshot,{...command,changes:[day('1|e|s',25),day('1|e|s',45)]},today).error);
 assert.deepEqual(snapshot.settings.customStudyTimetable.slots,{'9|older|slot':preserved});
});
