import assert from 'node:assert/strict';
import test from 'node:test';
import {buildMathVariant,mathTemplates,VARIANT_LIMIT,mathVariantForQuestion,mathVariantDescriptor} from '../preview/src/features/flashcards/math-variants.ts';
import {algebraResponseScore,algebraCriterionLabel} from '../preview/src/features/flashcards/algebra-recall.ts';
import {assessWorking,workingStepLabel} from '../preview/src/features/flashcards/working-recall.ts';
import {buildStructuredCard,readCardFields} from '../preview/src/features/flashcards/structured-card-editor.ts';
import {readStudyDecks} from '../preview/src/features/flashcards/backup-decks.ts';
import {guidedExactCard,startGuidedReview} from '../preview/src/features/learning/start-guided-review.ts';
import {nextMathVariant} from '../preview/src/features/learning/math-variant-admission.ts';
import {scoreStoredQuestion,studyQuestion} from '../preview/src/features/flashcards/stored-study-question.ts';
import {applyStoredStudyCommand} from '../preview/src/features/flashcards/stored-study-commands.ts';
import {createReviewEvidence} from '../preview/src/features/learning/evidence-contract.ts';
import {readReviewSummary} from '../preview/src/features/flashcards/review-summary.ts';
import {studyActivityCandidates} from '../preview/src/features/learning/study-activities.ts';
import {readObjectiveEvidence} from '../preview/src/features/learning/evidence-projection.ts';
import {DAY} from '../preview/src/features/learning/engine.ts';
const scope={deckId:'d',subjectId:'p',reviewId:'11111111-2222-4333-8444-555555555555'};
const fields={...readCardFields(),front:'Expand two brackets',back:'Multiply each term in one bracket by each term in the other, then collect like terms.',mathTemplate:'expand-binomial'};
const fixture=(template='expand-binomial')=>({settings:{},subjects:[{id:'p',name:'Maths',active:true}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Algebra',isPrivate:true,cards:[{id:'c',...buildStructuredCard({...fields,mathTemplate:template}).card}],aiQuiz:{questions:[]}}],flashcardLearning:{reviewHistory:[],savedSessions:[]}});
test('all finite template variants are distinct and independently checkable',()=>{
 const seen=new Set();
 const expansion=['2x^2+5x+3','6x^2+11x-10','6x^2-19x+10','8x^2-10x-3'];
 const roots=['3','-1','5/3','-3/2'];
 const motion=['6 m/s\n9 m','20 m/s\n50 m','24 m/s\n48 m','56 m/s\n196 m'];
 for(const template of Object.keys(mathTemplates)){
  for(let i=0;i<VARIANT_LIMIT;i++){
   const v=buildMathVariant(template,i);assert.ok(v,template+':'+i);
   assert.ok(!seen.has(v.question));seen.add(v.question);
   assert.deepEqual(buildMathVariant(template,i),v);
   if(template==='constant-acceleration')assert.equal(assessWorking(v.workingCriterion,motion[i]).score,1);
   else assert.equal(algebraResponseScore(v.algebraCriterion,(template==='linear-equation'?roots:expansion)[i]),1);
  }
  for(const i of [-1,VARIANT_LIMIT,1.5,NaN])assert.equal(buildMathVariant(template,i),null);
 }
 assert.equal(buildMathVariant('unknown',0),null);
});
test('reviewed template metadata survives editing and cannot be combined with unrelated exact keys',()=>{
 const s=fixture(),card=s.flashcardDecks[0].cards[0];
 assert.equal(readCardFields(card).mathTemplate,'expand-binomial');
 assert.equal(readStudyDecks(s).decks[0].cards[0].mathTemplate,'expand-binomial');
 assert.ok(buildStructuredCard({...fields,accepted:'abc'}).error);
 assert.ok(buildStructuredCard({...fields,numericValue:'3',numericTolerance:'0'}).error);
 assert.ok(buildStructuredCard({...fields,mathTemplate:'unknown'}).error);
 assert.equal(buildStructuredCard({...fields,mathTemplate:''},card).card.data,null);
});
test('native guided exercise reconstructs exact keys, checks provenance and excludes result-only mastery',()=>{
 const s=fixture();
 assert.equal(guidedExactCard(s,scope,Date.now()).id,'c');
 assert.equal(guidedExactCard(s,{...scope,subjectId:'unknown'},Date.now()),null);
 const start=startGuidedReview(s,scope);assert.ok(start.snapshot,start.error);
 const q=start.snapshot.flashcardDecks[0].aiQuiz.questions[0];
 assert.equal(q.learningIntentV1.reason,'verified-math-variant');
 assert.deepEqual(mathVariantDescriptor(q),{version:1,template:'expand-binomial',variant:0});
 assert.deepEqual(mathVariantForQuestion(q,start.snapshot),buildMathVariant('expand-binomial',0));
 assert.equal(studyQuestion(q),null);
 assert.equal(studyQuestion({...q,answer:'Fake solution'},start.snapshot),null);
 assert.equal(studyQuestion({...q,taskData:{mathVariantV1:{version:1,template:'expand-binomial',variant:1}}},start.snapshot),null);
 const changed=structuredClone(start.snapshot);changed.flashcardDecks[0].cards[0].back='Changed method';
 assert.equal(studyQuestion(q,changed),null);
 const cursor={sessionId:scope.reviewId,questionId:q.id};
 assert.ok(applyStoredStudyCommand(start.snapshot,{kind:'grade-ai',...cursor,answer:{kind:'text',value:'wrong'},grade:{score:1,feedback:'Correct',missing:[]}}).error);
 assert.equal(scoreStoredQuestion(q,{kind:'text',value:'(2x+3)(x+1)'},start.snapshot).score,0);
 const grade=applyStoredStudyCommand(start.snapshot,{kind:'grade',...cursor,answer:{kind:'text',value:'2x^2+5x+3'}});
 assert.ok(grade.snapshot,grade.error);
 assert.equal(grade.snapshot.flashcardDecks[0].aiQuiz.questions[0].lastScore,1);
 assert.equal(readObjectiveEvidence(grade.snapshot,Date.now()+1000).observations.length,0);
 assert.equal(nextMathVariant(grade.snapshot,scope,Date.now()),null);
});
test('next variant requires two recent current spaced first matching complete results',()=>{
 const start=startGuidedReview(fixture(),scope),s=start.snapshot,q=s.flashcardDecks[0].aiQuiz.questions[0],now=Date.now();
 const row=(i,patch={})=>({id:'h'+i,questionId:q.id,sessionId:'s'+i,at:now-(4-i*2)*DAY,score:1,type:'short',dimension:'application',sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,'matching',true,'s'+i),...patch});
 const next=()=>nextMathVariant(s,scope,now);
 assert.equal(next(),null);
 s.flashcardLearning.reviewHistory=[row(0),row(1)];assert.equal(next().variant,1);
 s.flashcardLearning.reviewHistory=[row(0),row(1),row(2,{at:now-2*DAY+1000,score:0})];assert.equal(next(),null);
 s.flashcardLearning.reviewHistory=[row(0),row(1),row(2,{at:now-2*DAY+1000,learningEvidence:createReviewEvidence(q,'self',true,'s2')})];assert.equal(next(),null);
 // A same-day successful restart cannot replace the original failure.
 s.flashcardLearning.reviewHistory=[row(0),row(1,{score:0}),row(2,{at:now-2*DAY+1000})];assert.equal(next(),null);
 // Intervening self-check or retry resets the spacing clock.
 s.flashcardLearning.reviewHistory=[row(0),row(2,{at:now-2*DAY-1000,learningEvidence:createReviewEvidence(q,'self',true,'s2')}),row(1)];assert.equal(next(),null);
 s.flashcardLearning.reviewHistory=[row(0),row(2,{at:now-2*DAY-1000,learningEvidence:createReviewEvidence(q,'matching',false,'s2')}),row(1)];assert.equal(next(),null);

 for(const history of [[row(0)],[row(0),row(1,{score:.9})],[row(0),row(1,{at:now-4*DAY+1000})],[row(0),row(1,{learningEvidence:createReviewEvidence(q,'self',true,'s1')})],[row(0),row(1,{learningEvidence:createReviewEvidence(q,'matching',false,'s1')})],[row(0),row(1,{at:now+1})],[row(0),row(1,{id:'h0'})]]){s.flashcardLearning.reviewHistory=history;assert.equal(next(),null);}
 s.flashcardLearning.reviewHistory=[row(0),row(1)];
 s.flashcardDecks[0].aiQuiz.questions.push(structuredClone(q));assert.equal(next(),null);
});

test('eligible variants are available to the planner between scheduled reviews, without advancing older dates',()=>{
 const s=startGuidedReview(fixture(),scope).snapshot,q=s.flashcardDecks[0].aiQuiz.questions[0],now=Date.now();
 q.dueAt=now+3*DAY;q.lastReviewed=now-2*DAY;q.attempts=2;
 const row=i=>({id:'h'+i,questionId:q.id,sessionId:'s'+i,at:now-(4-i*2)*DAY,score:1,type:'short',dimension:'application',sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,'matching',true,'s'+i)});
 s.flashcardLearning.reviewHistory=[row(0),row(1)];
 const summary=readReviewSummary(s,now);
 assert.equal(summary.decks[0].due,0);assert.equal(summary.decks[0].scheduledLater,1);assert.equal(summary.decks[0].readyMathVariant,true);
 const data={subjects:[{id:'p',name:'Maths'}],tasks:[],exams:[]};
 const activity=studyActivityCandidates(data,summary,{date:new Date(now).toISOString().slice(0,10)}).find(a=>a.id==='deck:d');
 assert.match(activity.reason,/mathematical variant/);
 const due=q.dueAt;
 const newScope={...scope,reviewId:'22222222-2222-4333-8444-555555555555'};
 const result=startGuidedReview(s,newScope);assert.ok(result.snapshot,result.error);
 const questions=result.snapshot.flashcardDecks[0].aiQuiz.questions;
 assert.equal(questions.length,2);assert.equal(questions[0].dueAt,due);
 assert.equal(mathVariantDescriptor(questions[1]).variant,1);
 assert.equal(result.snapshot.flashcardLearning.savedSessions.at(-1).queueIds[0],questions[1].id);
 const blocked=studyActivityCandidates(data,{...summary,admission:{...summary.admission,remaining:0}},{date:new Date(now).toISOString().slice(0,10)});
 assert.equal(blocked.some(a=>a.id==='deck:d'),false);
});
