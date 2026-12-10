import assert from 'node:assert/strict';
import test from 'node:test';
import {createStudyMode,advanceStudyMode,canTakeBreak,studyModeTime} from '../preview/src/features/planner/study-mode.ts';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
const today='2026-12-09';
test('guided mode separates task, decision and break time, and ends exactly at its deadline',()=>{
 let s=createStudyMode('session',0,10);
 s=advanceStudyMode(s,'tick',60000);assert.equal(studyModeTime(s).taskElapsed,60000);
 s=advanceStudyMode(s,'finish-task',120000);assert.equal(s.taskMs,120000);assert.equal(s.completedTasks,1);
 s=advanceStudyMode(s,'take-break',180000);assert.equal(s.phase,'break');
 s=advanceStudyMode(s,'next-task',240000);assert.equal(s.breakMs,60000);assert.equal(s.taskMs,120000);
 s=advanceStudyMode(s,'tick',900000);assert.equal(s.phase,'review');assert.equal(s.observedAt,600000);assert.equal(s.taskMs,480000);
 assert.equal(advanceStudyMode(s,'finish-task',1000000),s);
});
test('scheduled guided mode skips logged activities, stops at last planned task, and open mode supports early finish',()=>{
 const items=[{id:'a',logged:true},{id:'b',logged:false}];
 let s=createStudyMode('session',0,45,items,true);assert.deepEqual(s.plannedItems,[items[1]]);
 s=advanceStudyMode(s,'finish-task',300000);assert.equal(canTakeBreak(s),false);
 assert.equal(advanceStudyMode(s,'take-break',310000).phase,'deciding');
 s=advanceStudyMode(s,'finish',320000);assert.equal(s.phase,'review');assert.equal(s.taskMs,300000);
 const open=advanceStudyMode(createStudyMode('other',10,null),'finish',60010);
 assert.equal(open.taskMs,60000);assert.equal(open.completedTasks,0);
});
const fixture=()=>({settings:{},coins:2,subjects:[{id:'m',name:'Maths',active:true}],tasks:[{id:'hw',title:'Algebra',type:'homework',subjectId:'m',done:false,future:true}],classTopics:[{id:'topic',label:'Calculus',subjectId:'m',status:'done',future:true},{id:'paused',label:'Other',subjectId:'m',status:'paused'}],events:[{id:'class',name:'Maths class',type:'class',subjectId:'m',date:today,slots:[{id:'slot',days:[],start:'15:00',end:'16:00'}]}],studyPlans:{[today]:{blocks:[{blockEventId:'study',blockSlotId:'s',start:900,end:960,items:[{id:'done',subjectId:'m',label:'Logged',classTopicId:'topic',minutes:15,logged:true,loggedLabel:'Logged'},{id:'suggested',subjectId:'m',label:'Due topic',classTopicId:'topic',minutes:15,logged:false,loggedLabel:''},{id:'manual',subjectId:'m',label:'Manual',minutes:15,logged:false,loggedLabel:''}]}]}},studySessionLog:[{id:'old',date:'2026-12-08',future:true}]});
const command={kind:'save-study-session',sessionId:'session',date:today,taskMs:45*60000,rating:'good',taskIds:['hw'],topicIds:['topic']};
test('reviewed session log atomically awards coins once, marks only explicit work, and preserves original metadata',()=>{
 const state=fixture(),saved=applyPlannerCommand(state,command,today);
 assert.ok(saved.snapshot,saved.error);
 assert.equal(saved.snapshot.coins,10);assert.equal(saved.snapshot.tasks[0].done,true);assert.equal(saved.snapshot.tasks[0].future,true);
 assert.equal(saved.snapshot.reminders[0].taskId,'hw');assert.equal(saved.snapshot.classTopics[0].lastStudied,today);assert.equal(saved.snapshot.classTopics[0].future,true);
 assert.deepEqual(saved.snapshot.classTopics[1],state.classTopics[1]);assert.deepEqual(saved.snapshot.studyPlans[today].blocks[0].items.map(i=>i.id),['done','manual']);
 assert.deepEqual(saved.snapshot.studySessionLog,[state.studySessionLog[0],{id:'session',date:today,overallRating:'good',itemCount:2,isSupervised:false,durationMinutes:45}]);
 assert.equal(state.tasks[0].done,false);assert.equal(state.coins,2);assert.ok(applyPlannerCommand(saved.snapshot,command,today).error);
 assert.deepEqual(readPlannerData(state).reviewTopics,[{id:'topic',subjectId:'m',label:'Calculus'}]);
});
test('invalid or stale session selections reject the entire mutation without marking a task or earning coins',()=>{
 const state=fixture();
 for(const patch of [{topicIds:['paused']},{taskIds:['hw','hw']},{topicIds:['missing']},{date:'2026-12-08'},{taskMs:-1}]){
  assert.ok(applyPlannerCommand(state,{...command,...patch},today).error);
  assert.equal(state.tasks[0].done,false);assert.equal(state.coins,2);
 }
 assert.ok(applyPlannerCommand({...state,studySessionLog:{}},command,today).error);
 assert.ok(applyPlannerCommand({...state,studyPlans:{[today]:{blocks:[{items:'broken'}]}}},command,today).error);
});
