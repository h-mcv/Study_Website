import assert from 'node:assert/strict';
import test from 'node:test';
import {createReviewEvidence,readReviewEvidence,validResponseMs} from '../preview/src/features/learning/evidence-contract.ts';
import {personalReviewMinutes} from '../preview/src/features/learning/review-workload.ts';
import {readObjectiveEvidence} from '../preview/src/features/learning/evidence-projection.ts';
import {readReviewSummary} from '../preview/src/features/flashcards/review-summary.ts';
import {DAY} from '../preview/src/features/learning/engine.ts';
const now=1_800_000_000_000;
const question=id=>({id,question:'Question '+id,answer:'Answer '+id,objective:'Objective '+id,type:'definition',dimension:'recall',sourceRefs:[{deckId:'d',cardId:'c'}],dueAt:now-1});
test('duration evidence is optional, bounded and compatible with earlier records',()=>{
 const q=question('q');
 assert.equal(createReviewEvidence(q,'matching',true,'s',90000).responseMs,90000);
 for(const invalid of [-1,0,Infinity,NaN,1_800_001,1.5]){
  assert.equal(validResponseMs(invalid),false);
  assert.equal(createReviewEvidence(q,'matching',true,'s',invalid).responseMs,undefined);
 }
 const old=createReviewEvidence(q,'matching',true,'s');
 assert.deepEqual(readReviewEvidence(old),old);
 assert.equal(readReviewEvidence({...old,responseMs:NaN}).responseMs,undefined);
});
test('duration estimates require enough distinct, classified questions and preserve the original schedule',()=>{
 const questions=['a','b','c'].map(question);
 const events=Array.from({length:6},(_,i)=>{
  const q=questions[i%3],id='r'+i;
  return {id,questionId:q.id,sessionId:id,at:now-(30-i*4)*DAY,score:1,type:q.type,dimension:q.dimension,sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,'matching',true,id,180000)};
 });
 const snapshot={settings:{},subjects:[{id:'p',name:'Physics'}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',cards:[{id:'c',front:'Concept',back:'Answer'}],aiQuiz:{questions}}],flashcardLearning:{reviewHistory:events}};
 const before=structuredClone(snapshot),projection=readObjectiveEvidence(snapshot,now);
 assert.equal(projection.status,'ready');assert.equal(projection.observations.length,6);
 assert.ok(personalReviewMinutes(projection).get('recall')>1);
 assert.ok(readReviewSummary(snapshot,now).decks[0].planning.dueMinutes>3);
 assert.deepEqual(snapshot,before);
 snapshot.flashcardLearning.reviewHistory=events.slice(0,4);
 assert.equal(personalReviewMinutes(readObjectiveEvidence(snapshot,now)).size,0);
 assert.equal(readReviewSummary(snapshot,now).decks[0].planning.dueMinutes,3);
});
