import assert from 'node:assert/strict';
import test from 'node:test';
import {fsrsInterval,fsrsRetrievability,fsrsReview,fsrsProposedDue,scoreToFsrsRating,FSRS_VERSION} from '../preview/src/features/learning/fsrs-memory.ts';
import {readObjectiveEvidence} from '../preview/src/features/learning/evidence-projection.ts';
import {guidedReviewSchedule,scheduleFlashcardReview} from '../preview/src/features/flashcards/review-scheduling.ts';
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
 const s=fixture();
 s.flashcardLearning.reviewHistory=s.flashcardLearning.reviewHistory.filter(row=>row.id!=='self');
 const before=structuredClone(s),r=readMemoryPreview(s,now);
 assert.equal(r.status,'ready');assert.equal(r.rows.length,1);assert.equal(r.rows[0].id,'a');assert.equal(r.rows[0].observations,2);
 assert.equal(r.rows[0].memory.lastRating,1);assert.equal(r.predictionCount,1);
 near(r.brier,fsrsRetrievability(2.3065,4)**2);
 near(r.baselineBrier,(2/3)**2);assert.ok(r.baselineCrossEntropy>0);
 assert.deepEqual(s,before);
});
test('a later unmodelled exposure makes shadow forecasts stale but preserves historical prediction comparisons',()=>{
 const s=fixture(),before=structuredClone(s),r=readMemoryPreview(s,now);
 assert.equal(r.status,'ready');assert.equal(r.stale,1);assert.equal(r.rows.length,0);assert.equal(r.predictionCount,1);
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

test('guided review preserves earned dates but cannot extend streaks or intervals on a new same-day session or self-grade',()=>{
 const prior={lastReviewed:now-DAY/2,dueAt:now+8*DAY,intervalDays:9,successfulSessionStreak:3,correctSessionCount:4,streak:3,reps:3,ease:2.5,lapses:1,lastSuccessfulSession:now-DAY/2,mastered:true,lastSessionId:'old',correctThisSession:true,failedThisSession:false,attempts:5};
 const attempt={reviewSessionId:'new',now,score:1};
 const legacy=scheduleFlashcardReview(prior,attempt);
 assert.ok(legacy.dueAt>prior.dueAt);
 const guarded=guidedReviewSchedule(prior,legacy,attempt,'matching');
 assert.equal(guarded.dueAt,prior.dueAt);assert.equal(guarded.intervalDays,prior.intervalDays);
 assert.equal(guarded.successfulSessionStreak,3);assert.equal(guarded.correctSessionCount,4);assert.equal(guarded.lastSuccessfulSession,prior.lastSuccessfulSession);
 assert.equal(guarded.attempts,6);assert.equal(guarded.lastReviewed,now);
 const due={...prior,lastReviewed:now-10*DAY,dueAt:now-1000};
 const self=guidedReviewSchedule(due,scheduleFlashcardReview(due,attempt),attempt,'self');
 assert.equal(self.successfulSessionStreak,3);assert.equal(self.dueAt,now+DAY);assert.equal(self.mastered,false);
 const accepted=guidedReviewSchedule(due,scheduleFlashcardReview(due,attempt),attempt,'matching');
 assert.equal(accepted.successfulSessionStreak,4);assert.ok(accepted.dueAt>now+DAY);
});
test('corrective retries do not independently add successes or multiple lapse penalties',()=>{
 const q={lastReviewed:now-MINUTE,lastSessionId:'old',failedThisSession:true,correctThisSession:false,dueAt:now+4*MINUTE,intervalDays:0,successfulSessionStreak:0,lapses:2,ease:2.1,attempts:3};
 const attempt={reviewSessionId:'new',now,score:0};
 const bad=guidedReviewSchedule(q,scheduleFlashcardReview(q,attempt),attempt,'matching');
 assert.equal(bad.lapses,2);assert.equal(bad.ease,2.1);assert.equal(bad.dueAt,now+5*MINUTE);
 const correct={...attempt,score:1};
 const corrected=guidedReviewSchedule(q,scheduleFlashcardReview(q,correct),correct,'matching');
 assert.equal(corrected.successfulSessionStreak,0);assert.equal(corrected.dueAt,now+DAY);
 const initial=guidedReviewSchedule({},scheduleFlashcardReview({},correct),correct,'self');
 assert.equal(initial.successfulSessionStreak,0);assert.equal(initial.dueAt,now+DAY);
});
test('recent exposure after a modelled review blocks an otherwise apparently spaced first response',()=>{
 const s=fixture(),q=s.flashcardDecks[0].aiQuiz.questions[0];
 const row=(id,at,marking,score=1,first=true)=>({id,sessionId:id,questionId:q.id,at,score,type:q.type,dimension:q.dimension,sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,marking,first,id)});
 s.flashcardLearning.reviewHistory=[row('old',now-5*DAY,'matching'),row('self',now-2*DAY,'self'),row('recent',now-2*DAY+MINUTE,'matching'),row('again',now-DAY-MINUTE,'matching'),row('spaced',now,'matching')];
 const projection=readObjectiveEvidence(s,now);
 assert.deepEqual(projection.observations.map(r=>r.id),['old','spaced']);
 const shadow=readMemoryPreview(s,now);
 assert.equal(shadow.predictionCount,0);assert.equal(shadow.interrupted,1);
 assert.equal(shadow.rows[0].observations,1);
});
