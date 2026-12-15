import assert from 'node:assert/strict';
import test from 'node:test';
import {decodeActivityMeasurements,readActivityTiming,readActivityRecency} from '../preview/src/features/learning/activity-history.ts';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {studyActivityCandidates} from '../preview/src/features/learning/study-activities.ts';
const date='2026-12-10',ms=60000;
const row=(id,kind='chapter-review',outcome='finished',observedMs=30*ms)=>({id,kind,subjectId:'p',plannedMinutes:20,observedMs,outcome});
test('guarded study log stores validated activity measurements without double-counting time',()=>{
 const s={settings:{},subjects:[{id:'p',name:'Physics',active:true}],coins:0};
 const command={kind:'save-study-session',sessionId:'s',date,taskMs:40*ms,rating:null,taskIds:[],topicIds:[],activities:[row('a')]};
 assert.equal(decodeActivityMeasurements([row('a'),row('a')],100*ms),null);
 assert.equal(decodeActivityMeasurements([row('a')],10*ms),null);
 assert.ok(applyPlannerCommand(s,{...command,activities:[row('a'),row('b')]},date).error);
 const r=applyPlannerCommand(s,command,date);
 assert.ok(r.snapshot,r.error);
 assert.deepEqual(r.snapshot.studySessionLog[0].learningActivitiesV1,command.activities);
 assert.equal(r.snapshot.studySessionLog[0].durationMinutes,40);
 assert.ok(applyPlannerCommand(r.snapshot,command,date).error);
 assert.equal(s.studySessionLog,undefined);
});
test('timing estimates use finished activities across sessions and leave homework and reviewed questions alone',()=>{
 const history=Array.from({length:3},(_,i)=>({id:'s'+i,durationMinutes:120,learningActivitiesV1:[row('a'+i),row('b'+i),row('h'+i,'homework'),row('skip'+i,'chapter-review','skipped')]}));
 const s={settings:{},studySessionLog:history,subjects:[{id:'p',name:'Physics',active:true}]};
 const timing=readActivityTiming(s);
 assert.equal(timing.length,1);assert.equal(timing[0].kind,'chapter-review');assert.equal(timing[0].samples,6);
 assert.ok(timing[0].factor>1&&timing[0].factor<=1.5);
 assert.deepEqual(readActivityTiming({...s,studySessionLog:history.slice(0,2)}),[]);
 let state=applyPlannerCommand(s,{kind:'add-learning-chapter',subjectId:'p',book:'Physics',edition:'2025',title:'Motion',sections:['Speed']},date).snapshot;
 const c=readPlannerData(state).learningCoverage.chapters[0];
 state=applyPlannerCommand(state,{kind:'set-learning-section',chapterId:c.id,sectionId:c.sections[0].id,status:'covered'},date).snapshot;
 const activity=studyActivityCandidates(readPlannerData(state),undefined,{date}).find(a=>a.kind==='chapter-review');
 assert.ok(activity.minutes>20);
});

test('recently completed section activity reduces repeat priority without inferring mastery or suppressing practice',()=>{
 let state={settings:{},subjects:[{id:'p',name:'Physics',active:true}]};
 state=applyPlannerCommand(state,{kind:'add-learning-chapter',subjectId:'p',book:'Physics',edition:'2025',title:'Motion',sections:['Speed','Velocity']},date).snapshot;
 const chapter=readPlannerData(state).learningCoverage.chapters[0];
 for(const section of chapter.sections)state=applyPlannerCommand(state,{kind:'set-learning-section',chapterId:chapter.id,sectionId:section.id,status:'covered'},date).snapshot;
 const first='section:'+chapter.sections[0].id,second='section:'+chapter.sections[1].id;
 const log={id:'s',date,durationMinutes:30,learningActivitiesV1:[row(first)]};
 state={...state,studySessionLog:[log]};
 const activities=(d=date,s=state)=>studyActivityCandidates(readPlannerData(s),undefined,{date:d}).filter(a=>a.kind==='chapter-review');
 const same=activities();
 assert.equal(same.find(a=>a.id===first).priority,40);
 assert.equal(same.find(a=>a.id===second).priority,55);
 assert.equal(activities('2026-12-11').find(a=>a.id===first).priority,47);
 assert.equal(activities('2026-12-13').find(a=>a.id===first).priority,55);
 assert.equal(activities('2026-12-09').find(a=>a.id===first).priority,55);
 assert.equal(readActivityRecency({...state,studySessionLog:[log,log]}).length,0);
 assert.equal(readActivityRecency({...state,studySessionLog:[{...log,date:'2026-02-31'}]}).length,0);
 assert.equal(readActivityRecency({...state,studySessionLog:[{...log,learningActivitiesV1:[row(first,'chapter-review','skipped')]}]}).length,0);
 assert.equal(readActivityRecency({...state,studySessionLog:[{...log,learningActivitiesV1:[row(first,'chapter-review','finished',1000)]}]}).length,0);
 assert.equal(readActivityRecency({...state,studySessionLog:[{...log,durationMinutes:1}]}).length,0);
});

test('optional method history is compatible with older sessions and excludes skipped or invalid methods',()=>{
 const first={...row('section:s'),practiceMethod:'problem'};
 assert.equal(decodeActivityMeasurements([first],30*ms)[0].practiceMethod,'problem');
 assert.equal(decodeActivityMeasurements([{...first,kind:'homework'}],30*ms),null);
 assert.equal(decodeActivityMeasurements([{...first,outcome:'skipped'}],30*ms),null);
 assert.equal(decodeActivityMeasurements([{...first,practiceMethod:'unknown'}],30*ms),null);
 const state={settings:{},studySessionLog:[
  {id:'1',date:'2026-12-09',durationMinutes:30,learningActivitiesV1:[first]},
  {id:'2',date:'2026-12-10',durationMinutes:30,learningActivitiesV1:[row('section:s')]}
 ]};
 assert.deepEqual(readActivityRecency(state),[{id:'section:s',subjectId:'p',kind:'chapter-review',date:'2026-12-10',practiceMethod:'problem',methodDate:'2026-12-09'}]);
});

test('deck maintenance recency records only finished valid activities, not mastery',()=>{
 const rows=[row('audit:d','flashcard-audit'),row('create:s','flashcard-create'),row('skip','flashcard-audit','skipped')];
 const snapshot={settings:{},studySessionLog:[{id:'one',date,durationMinutes:90,learningActivitiesV1:rows}]};
 assert.deepEqual(readActivityRecency(snapshot).map(r=>r.id),['audit:d','create:s']);
});


test('personal timing learns against a fixed baseline, not its own previous adjusted prediction',()=>{
 const rows=Array.from({length:6},(_,i)=>({id:'s'+i,durationMinutes:40,learningActivitiesV1:[{...row('a'+i),plannedMinutes:i<3?20:30,timingBaseMinutes:20,observedMs:30*ms}]}));
 const state={settings:{},studySessionLog:rows};
 const expected=1+(.5*6/16);
 assert.ok(Math.abs(readActivityTiming(state)[0].factor-expected)<1e-10);
 const constrained=rows.map((r,i)=>i<2?{...r,learningActivitiesV1:[{...r.learningActivitiesV1[0],timingLimited:true}]}:r);
 assert.deepEqual(readActivityTiming({...state,studySessionLog:constrained}),[]);
 assert.equal(decodeActivityMeasurements([{...row('a'),timingBaseMinutes:0}],60*ms),null);
 assert.equal(decodeActivityMeasurements([{...row('a'),timingLimited:false}],60*ms),null);
});
