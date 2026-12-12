import assert from 'node:assert/strict';
import test from 'node:test';
import {initialPracticeDraft,decodePracticeDraft,readPracticeDraft,writePracticeDraft,clearPracticeDraft,practiceDraftKey} from '../preview/src/features/learning/practice-draft.ts';
import {studyCheckpointKey} from '../preview/src/features/learning/study-checkpoint.ts';
const identity={date:'2026-12-11',sessionId:'session-a',reviewId:'review-a',activityId:'material:q',scope:'["physics","material-1",123,"scope"]',kind:'material'};
const record=(draft,scope=identity)=>({version:1,identity:scope,draft});
test('recover only matching activity, reviewed scope, review identity, session and date',()=>{
 const draft={...initialPracticeDraft(),mode:'online',response:'Draft text',assistance:'cue'};
 assert.deepEqual(decodePracticeDraft(record(draft),identity),draft);
 for(const patch of [{date:'2026-12-12'},{sessionId:'session-b'},{reviewId:'review-b'},{activityId:'material:other'},{scope:'changed'},{kind:'chapter'}])assert.equal(decodePracticeDraft(record(draft),{...identity,...patch}),null);
 assert.equal(decodePracticeDraft(record({...draft,response:'a'.repeat(10001)}),identity),null);
 assert.equal(decodePracticeDraft(record({...draft,assistance:'revealed'}),identity),null);
 assert.equal(decodePracticeDraft(record({...draft,method:'recall'}),identity),null);
 assert.deepEqual(decodePracticeDraft(record({...draft,assistance:'revealed',submitted:true}),identity),{...draft,assistance:'revealed',submitted:true});
 assert.equal(decodePracticeDraft(record({...draft,assistance:'unknown'}),identity).assistance,'unknown');
});
test('chapter drafts require a valid practice method and do not infer self-check or mastery',()=>{
 const chapter={...identity,kind:'chapter',activityId:'section:s',scope:'chapter-s'};
 const draft={...initialPracticeDraft('recall'),mode:'online',response:'I remember this.',submitted:true,checked:true,marks:100};
 assert.deepEqual(decodePracticeDraft(record(draft,chapter),chapter),{mode:'online',response:'I remember this.',method:'recall',assistance:'none',submitted:true});
 assert.equal(decodePracticeDraft(record({...draft,method:'invalid'},chapter),chapter),null);
 assert.equal(decodePracticeDraft(record({...draft,assistance:'cue'},chapter),chapter),null);
});
test('one slot per account and brand, explicit cleanup, corrupt or inaccessible storage safe',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const a=practiceDraftKey(studyCheckpointKey('account-a','lc')),b=practiceDraftKey(studyCheckpointKey('account-b','lc')),c=practiceDraftKey(studyCheckpointKey('account-a','jc'));
 const draft={...initialPracticeDraft(),mode:'online',response:'Private answer',assistance:'cue'};
 assert.equal(writePracticeDraft(storage,a,identity,draft),true);
 assert.deepEqual(readPracticeDraft(storage,a,identity),draft);
 assert.equal(readPracticeDraft(storage,b,identity),null);
 assert.equal(readPracticeDraft(storage,c,identity),null);
 assert.equal(readPracticeDraft(storage,a,{...identity,reviewId:'different'}),null);
 clearPracticeDraft(storage,a);assert.equal(readPracticeDraft(storage,a,identity),null);
 map.set(a,'invalid json');assert.equal(readPracticeDraft(storage,a,identity),null);
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')},removeItem(){throw Error('blocked')}};
 assert.equal(writePracticeDraft(blocked,a,identity,draft),false);assert.equal(readPracticeDraft(blocked,a,identity),null);assert.doesNotThrow(()=>clearPracticeDraft(blocked,a));
});

test('material self-check preferences restore only after unassisted submission',()=>{
 const draft={...initialPracticeDraft(),submitted:true,materialCheck:'retry'};
 assert.deepEqual(decodePracticeDraft(record(draft),identity),draft);
 for(const patch of [{submitted:false},{assistance:'revealed'},{assistance:'cue'},{assistance:'unknown'},{materialCheck:'mastered'}])assert.equal(decodePracticeDraft(record({...draft,...patch}),identity),null);
 const chapter={...identity,kind:'chapter',activityId:'section:s'};
 assert.equal(decodePracticeDraft(record({...draft,method:'recall'},chapter),chapter),null);
});
