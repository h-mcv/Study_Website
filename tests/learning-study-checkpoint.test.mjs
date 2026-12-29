import assert from 'node:assert/strict';
import test from 'node:test';
import {createStudyMode,advanceStudyMode,studyModeTime} from '../preview/src/features/planner/study-mode.ts';
import {decodeStudyCheckpoint,restoreStudyCheckpoint,studyCheckpointKey,readCheckpoint,writeCheckpoint,clearCheckpoint,checkpointActivityMatches} from '../preview/src/features/learning/study-checkpoint.ts';
const day='2026-12-10',wall=Date.parse(day+'T19:00:00Z');
function fixture(scheduled=false){
 const session=advanceStudyMode(createStudyMode('session',1000,60,[],scheduled,true),'tick',601000);
 return {version:1,date:day,session,wallSavedAt:wall,scheduledDeadline:scheduled?wall+50*60000:null,activityId:'deck:d',reviewId:'review-id',handled:['task:a'],sinceBreak:0,scope:'p',allowUntracked:false,taskIds:['a'],topicIds:[],rating:'',activityLog:[{title:'Homework',outcome:'finished'}]};
}
test('reload rebases the monotonic clock without counting absent time or losing review identity',()=>{
 const old=fixture(),restored=restoreStudyCheckpoint(old,day,300,wall+20*60000);
 assert.equal(restored.reviewId,'review-id');assert.deepEqual(restored.handled,['task:a']);
 assert.equal(studyModeTime(restored.session).taskElapsed,600000);
 assert.equal(studyModeTime(restored.session).sessionTime,50*60000);
 const tick=advanceStudyMode(restored.session,'finish-task',10300);
 assert.equal(tick.taskMs,610000);
});
test('scheduled recovery cannot extend the original study block',()=>{
 const old=fixture(true),restored=restoreStudyCheckpoint(old,day,10,wall+20*60000);
 assert.equal(studyModeTime(restored.session).sessionTime,30*60000);
 assert.equal(studyModeTime(restored.session).taskElapsed,600000);
 const expired=restoreStudyCheckpoint(old,day,10,wall+55*60000);
 assert.equal(expired.session.phase,'review');assert.equal(expired.session.taskMs,600000);
 assert.equal(restoreStudyCheckpoint(old,'2026-12-11',10,wall+86400000),null);
 assert.equal(restoreStudyCheckpoint(old,day,10,wall-1),null);
});
test('reject malformed or oversized checkpoints; owner and brand partition storage',()=>{
 const old=fixture();
 assert.equal(decodeStudyCheckpoint({...old,session:{...old.session,taskMs:900000}}),null);
 assert.equal(decodeStudyCheckpoint({...old,handled:['x','x']}),null);
 assert.equal(decodeStudyCheckpoint({...old,scheduledDeadline:wall}),null);
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const a=studyCheckpointKey('owner-a','lc'),b=studyCheckpointKey('owner-b','lc'),c=studyCheckpointKey('owner-a','jc');
 assert.notEqual(a,b);assert.notEqual(a,c);
 assert.equal(writeCheckpoint(storage,a,old),true);assert.deepEqual(readCheckpoint(storage,a),old);
 assert.equal(readCheckpoint(storage,b),null);assert.equal(readCheckpoint(storage,c),null);
 clearCheckpoint(storage,a);assert.equal(readCheckpoint(storage,a),null);
 assert.equal(studyCheckpointKey('owner','invalid'),null);
});

test('recovered material questions require the same reviewed version and exact section mapping',()=>{
 const old={...fixture(),activityId:'material:q',materialIdentity:{reviewedAt:wall,scopeKey:'["a","b"]'}};
 const a={id:'material:q',kind:'material-question',materialReviewedAt:wall,materialScopeKey:'["a","b"]'};
 assert.ok(decodeStudyCheckpoint(old));
 assert.equal(checkpointActivityMatches(old,a),true);
 assert.equal(checkpointActivityMatches(old,{...a,materialReviewedAt:wall+1}),false);
 assert.equal(checkpointActivityMatches(old,{...a,materialScopeKey:'["a"]'}),false);
 assert.equal(checkpointActivityMatches({...old,materialIdentity:undefined},a),false);
 assert.equal(checkpointActivityMatches(fixture(),{id:'deck:d',kind:'flashcard-review'}),true);
  // A student's own question with no chapter link has an empty scope, and only matches an empty one.
 const own={...old,materialIdentity:{reviewedAt:wall,scopeKey:'[]'}};
 assert.ok(decodeStudyCheckpoint(own));
 assert.equal(checkpointActivityMatches(own,{...a,materialScopeKey:'[]'}),true);
 assert.equal(checkpointActivityMatches(own,a),false);
 for(const scopeKey of ['["b","a"]','["a","a"]','bad','[null]'])assert.equal(decodeStudyCheckpoint({...old,materialIdentity:{reviewedAt:wall,scopeKey}}),null);
 assert.equal(decodeStudyCheckpoint({...old,activityId:'deck:d'}),null);
});
