import assert from 'node:assert/strict';
import test from 'node:test';
import {fsrsInterval,fsrsRetrievability,fsrsReview,fsrsProposedDue,scoreToFsrsRating,FSRS_VERSION} from '../preview/src/features/learning/fsrs-memory.ts';
import {readMemoryPreview} from '../preview/src/features/learning/memory-preview.ts';
import {interleaveComparable} from '../preview/src/features/learning/session-sequence.ts';
import {readRubricRepairs} from '../preview/src/features/learning/rubric-repair.ts';
import {generationFocus} from '../preview/src/features/learning/generation-policy.ts';
import {bankSelection,guidedBankSelection} from '../preview/src/features/flashcards/adaptive-bank.ts';
import {createReviewEvidence} from '../preview/src/features/learning/evidence-contract.ts';
import {DAY,MINUTE} from '../preview/src/features/learning/engine.ts';
const now=1_800_000_000_000;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
test('FSRS forgetting curve is normalized, invertible and monotone',()=>{
 near(fsrsRetrievability(10,10),.9);
 near(fsrsRetrievability(10,0),1);
 for(const target of [.8,.88,.9,.95,.99])near(fsrsRetrievability(10,fsrsInterval(10,target)),target);
 assert.ok(fsrsInterval(10,.95)<fsrsInterval(10,.85));
 assert.throws(()=>fsrsInterval(10,1));assert.throws(()=>fsrsRetrievability(0,1));
});
test('FSRS-6 initialization, successful retrieval and lapse transitions',()=>{
 const first=fsrsReview(null,3,now-10*DAY);
 assert.equal(first.version,FSRS_VERSION);near(first.stability,2.3065);
 const next=fsrsReview(first,3,now-DAY);
 assert.ok(next.stability>first.stability);
 const lapse=fsrsReview(next,1,now);
 assert.ok(lapse.stability<next.stability);
 assert.equal(fsrsProposedDue(lapse),now+10*MINUTE);
 assert.ok(fsrsProposedDue(next)>=next.lastReviewAt+DAY);
 assert.throws(()=>fsrsReview(next,3,next.lastReviewAt));
 assert.deepEqual([0,.5,.84,.85,.96,.97,1].map(scoreToFsrsRating),[1,1,1,2,2,3,3]);
});
test('same-day transitions follow FSRS-6 short-term stability formula',()=>{
 const first=fsrsReview(null,3,now-DAY);
 const next=fsrsReview(first,3,first.lastReviewAt+MINUTE);
 near(next.stability,first.stability*Math.max(1,Math.exp(.5425*.0912)*first.stability**(-.0658)));
 assert.ok(next.difficulty>=1&&next.difficulty<=10);
});
const question=(id,cardId,type='definition')=>({id,question:'Question '+id,answer:'Answer '+id,objective:'Objective '+id,type,dimension:'recall',sourceRefs:[{deckId:'d',cardId}],dueAt:now-1000,...(type==='mcq'?{choices:['Answer '+id,'Other']}: {})});
function fixture(){
 const qs=[question('a','c'),question('b','c','mcq')];
 const rows=[{q:qs[0],id:'r1',at:now-8*DAY,score:1,marking:'matching'},{q:qs[0],id:'r2',at:now-4*DAY,score:0,marking:'matching'},{q:qs[0],id:'self',at:now-DAY,score:1,marking:'self'},{q:qs[1],id:'mcq',at:now-3*DAY,score:1,marking:'matching'}];
 return {settings:{},subjects:[{id:'p',name:'Physics'}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',cards:[{id:'c',front:'Concept',back:'Answer'}],aiQuiz:{questions:qs}}],flashcardLearning:{reviewHistory:rows.map(({q,id,at,score,marking})=>({id,sessionId:id,questionId:q.id,at,score,type:q.type,dimension:q.dimension,sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,marking,true,id)}))}};
}
test('shadow scheduler only replays accepted recall observations and never mutates existing due dates',()=>{
 const s=fixture(),before=structuredClone(s),r=readMemoryPreview(s,now);
 assert.equal(r.status,'ready');assert.equal(r.rows.length,1);assert.equal(r.rows[0].id,'a');assert.equal(r.rows[0].observations,2);
 assert.equal(r.rows[0].memory.lastRating,1);assert.equal(r.predictionCount,1);
 near(r.brier,fsrsRetrievability(2.3065,4)**2);
 near(r.baselineBrier,(2/3)**2);assert.ok(r.baselineCrossEntropy>0);
 assert.deepEqual(s,before);
});
test('interleaving retains every question and changes only consecutive same-source clusters',()=>{
 const items=[question('a','c'),question('b','c'),question('c','c'),question('d','other')];
 assert.deepEqual(interleaveComparable(items,x=>x).map(x=>x.id),['a','b','d','c']);
 assert.deepEqual(interleaveComparable(items.slice(0,3),x=>x).map(x=>x.id),['a','b','c']);
 assert.deepEqual(items.map(x=>x.id),['a','b','c','d']);
});
test('bank interleaving preserves due eligibility, weak priority and mode',()=>{
 const s=fixture();
 s.flashcardLearning.reviewHistory=[];
 const d=s.flashcardDecks[0];
 d.cards.push({id:'other',front:'Other concept',back:'Other answer'});
 d.aiQuiz.questions=[question('a','c'),question('b','c'),question('c','c'),question('d','other'),{...question('future','other'),dueAt:now+DAY}];
 assert.deepEqual(bankSelection(s,{deckIds:['d'],mode:'mixed'},now).map(q=>q.id),['a','b','d','c']);
 d.aiQuiz.questions[3].struggling=true;
 assert.equal(bankSelection(s,{deckIds:['d'],mode:'mixed'},now)[0].id,'d');
});

test('interleaving handles a large homogeneous queue without losing or duplicating items',()=>{
 const rows=Array.from({length:3000},(_,i)=>question('q'+i,'same'));
 assert.deepEqual(interleaveComparable(rows,x=>x).map(x=>x.id),rows.map(x=>x.id));
});

test('only repeated exact rubric omissions become repair targets; complete later responses reduce their strength',()=>{
 const s=fixture(),q=s.flashcardDecks[0].aiQuiz.questions[0];
 q.rubric=['Include units','State the equation'];
 const events=Array.from({length:5},(_,i)=>({id:'m'+i,questionId:q.id,sessionId:'m'+i,at:now-(24-i*4)*DAY,score:.3,type:q.type,dimension:q.dimension,sourceRefs:q.sourceRefs,missing:['Include units','Unmatched AI feedback'],learningEvidence:createReviewEvidence(q,'ai',true,'m'+i)}));
 s.flashcardLearning.reviewHistory=events;
 const repairs=readRubricRepairs(s,now);
 assert.equal(repairs.length,1);assert.equal(repairs[0].criterion,'Include units');assert.equal(repairs[0].misses,5);
 const goal=generationFocus(s,['d'],'short',now).get(JSON.stringify(['d','c']));
 assert.deepEqual(goal.repairPoints,['Include units']);
 const prior=repairs[0].strength;
 s.flashcardLearning.reviewHistory.push({...events[0],id:'correct',sessionId:'correct',at:now-DAY,score:1,missing:[],learningEvidence:createReviewEvidence(q,'ai',true,'correct')});
 const later=readRubricRepairs(s,now);
 assert.ok(later.length===0||later[0].strength<prior);
});

test('one-question guided feed avoids a third same-source question without crossing due or weak tiers',()=>{
 const s=fixture(),d=s.flashcardDecks[0];
 s.flashcardLearning.reviewHistory=[];
 d.cards.push({id:'other',front:'Other concept',back:'Other answer'});
 d.aiQuiz.questions=[question('a','c'),question('b','c'),question('c','c'),question('d','other')];
 const scope={deckIds:['d'],mode:'mixed'};
 assert.equal(guidedBankSelection(s,scope,now,['a','b'])[0].id,'d');
 d.aiQuiz.questions[2].struggling=true;
 assert.equal(guidedBankSelection(s,scope,now,['a','b'])[0].id,'c');
 d.aiQuiz.questions[2].struggling=false;d.aiQuiz.questions[3].dueAt=now+DAY;
 assert.equal(guidedBankSelection(s,scope,now,['a','b'])[0].id,'c');
});
