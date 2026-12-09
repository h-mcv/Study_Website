import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readReviewSummary} from '../preview/src/features/flashcards/review-summary.ts';
const now=1700000000000;
const refs=[{deckId:'a',cardId:'c'}];
const q=(id,patch={})=>({id,question:'Question '+id,sourceRefs:refs,...patch});
const h=(id,questionId,sessionId,patch={})=>({id,questionId,sessionId,sourceRefs:refs,at:now-1,score:.5,...patch});
const deck={id:'a',topic:'Algebra',cards:[{id:'c',front:'Question',back:'Answer'},{id:'d',front:'Other',back:'Answer'}],aiQuiz:{questions:[q('due',{dueAt:now}),q('later',{dueAt:now+1}),q('unknown')]}};
test('saved schedules distinguish due, future, absent, and unique linked cards',()=>{
 const snapshot={settings:{},flashcardDecks:[deck]};
 const copy=structuredClone(snapshot);
 const result=readReviewSummary(snapshot,now);
 assert.equal(result.status,'ready');
 assert.deepEqual(result.decks.map(d=>[d.due,d.scheduledLater,d.noSavedDate,d.linkedCards,d.dueCards]),[[1,1,1,1,1]]);
 assert.equal(result.historyStatus,'missing');
 assert.deepEqual(snapshot,copy);
});
test('review history deduplicates session/question pairs and excludes ambiguous or stale links',()=>{
 const history=[h('1','due','s'),h('2','due','s'),h('3','due','t'),h('4','later','s'),h('5','unknown','s',{sourceRefs:[{deckId:'a',cardId:'d'}]}),h('6','due','s',{at:now+1}),h('7','due','s'),h('7','later','s')];
 const snapshot={settings:{},flashcardDecks:[deck],flashcardLearning:{reviewHistory:history}};
 const result=readReviewSummary(snapshot,now);
 assert.equal(result.historyStatus,'ready');
 assert.equal(result.decks[0].recordedPairs,3);
 assert.equal(result.decks[0].reviewedCards,1);
 assert.equal(result.ignoredHistory,4);
 assert.equal(result.decks[0].lastReview,now-1);
});
test('malformed, deleted and duplicate questions cannot create due claims',()=>{
 const snapshot={settings:{},flashcardDecks:[{...deck,aiQuiz:{questions:[q('dup',{dueAt:1}),q('dup',{dueAt:2}),q('broken',{dueAt:1,sourceRefs:[{deckId:'a',cardId:'missing'}]}),q('invalid',{dueAt:NaN})]}}],flashcardLearning:{reviewHistory:{}}};
 const result=readReviewSummary(snapshot,now);
 assert.equal(result.decks[0].due,0);assert.equal(result.decks[0].noSavedDate,1);assert.equal(result.ignoredQuestions,3);
 assert.equal(result.historyStatus,'unavailable');
 assert.equal(readReviewSummary({...snapshot,flashcardDeckTombstones:{a:true}},now).decks.length,0);
 assert.equal(readReviewSummary({settings:{}},now).status,'missing');
 assert.throws(()=>readReviewSummary(snapshot,NaN));
});

test('backup planner projects review evidence without copying private flashcards into local storage',async()=>{
 const {createSnapshotPlannerRepository,createLocalPlannerRepository}=await import('../preview/src/features/planner/planner-repository.ts');
 const snapshot={settings:{},subjects:[],flashcardDecks:[deck]};
 const backup=await createSnapshotPlannerRepository(snapshot).load();
 assert.equal(backup.review.status,'ready');
 assert.ok(backup.review.decks[0].due>=1);
 let stored;
 const local=createLocalPlannerRepository({read:async()=>stored,compareAndSwap:async(expected,next)=>{assert.equal(expected,null);stored=next;return 'saved';}});
 const copied=await local.initializeFromBackup(snapshot);
 assert.equal(copied.status,'saved');
 assert.equal(Object.hasOwn(stored.snapshot,'flashcardDecks'),false);
 assert.equal((await local.load()).review,undefined);
});
