import assert from 'node:assert/strict';
import test from 'node:test';
import {estimatedReviewMinutes,workloadEstimate,personalReviewMinutes} from '../preview/src/features/learning/review-workload.ts';
import {readReviewSummary} from '../preview/src/features/flashcards/review-summary.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {recommendDailyStudy,dailyStudyFingerprint} from '../preview/src/features/planner/daily-study.ts';
import {readObjectiveEvidence} from '../preview/src/features/learning/evidence-projection.ts';
import {createReviewEvidence} from '../preview/src/features/learning/evidence-contract.ts';
import {studyActivityCandidates} from '../preview/src/features/learning/study-activities.ts';
import {guidedBankSelection} from '../preview/src/features/flashcards/adaptive-bank.ts';
import {DAY} from '../preview/src/features/learning/engine.ts';
const now=1_800_000_000_000,date='2027-01-04';
const q=(id,type,dimension,dueAt)=>({id,question:'Question '+id,answer:'Answer '+id,objective:'Objective '+id,type,dimension,dueAt,...(type==='mcq'?{choices:['Answer '+id,'Other']}:{}),sourceRefs:[{deckId:'d',cardId:'c'}]});
const fixture=()=>({settings:{},subjects:[{id:'p',name:'Physics'}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',cards:[{id:'c',front:'Concept',back:'Answer'}],aiQuiz:{questions:[
 q('a','mcq','recall',now-1),q('b','definition','recall',now),q('c','short','application',now+DAY),q('d','diagram_draw','application',now+13*DAY),q('e','definition','recall',now+15*DAY),q('f','short','recall',null)
]}}],flashcardLearning:{reviewHistory:[]}});
test('review workload estimates question formats and scheduled first occurrences without modifying state',()=>{
 const state=fixture(),before=structuredClone(state),r=readReviewSummary(state,now);
 assert.equal(r.status,'ready');
 const deck=r.decks[0];
 assert.equal(deck.due,2);assert.equal(deck.noSavedDate,1);
 assert.equal(deck.planning.dueMinutes,1.5);assert.equal(deck.planning.next14Minutes,3); // Invalid diagram source is not actionable.
 assert.equal(deck.planning.evidenceNeed,0);assert.equal(deck.planning.subjectId,'p');
 const workload=workloadEstimate(r.decks,15);
 assert.equal(workload.dueMinutes,2);assert.equal(workload.upcomingMinutes,3);
 assert.equal(workload.unknownDates,1);assert.equal(workload.forecastComplete,false);
 assert.deepEqual(state,before);
 assert.equal(estimatedReviewMinutes('diagram_draw','application'),4);
 assert.throws(()=>workloadEstimate(r.decks,0));
});
test('missing history never establishes a learning gap; classified delayed misses can prioritise existing review',()=>{
 const state=fixture(),question=state.flashcardDecks[0].aiQuiz.questions[1];
 state.flashcardLearning.reviewHistory=Array.from({length:5},(_,i)=>({id:'m'+i,questionId:question.id,sessionId:'m'+i,at:now-(24-i*4)*DAY,score:0,type:question.type,dimension:question.dimension,sourceRefs:question.sourceRefs,learningEvidence:createReviewEvidence(question,'matching',true,'m'+i)}));
 const r=readReviewSummary(state,now);
 assert.equal(r.decks[0].planning.classifiedDue,1);
 assert.ok(r.decks[0].planning.evidenceNeed>.6);
 for(const row of state.flashcardLearning.reviewHistory)row.learningEvidence.marking='self';
 assert.equal(readReviewSummary(state,now).decks[0].planning.classifiedDue,0);
});
test('daily planner accounts for full due effort and does not erase the excess when a session is short',()=>{
 const state=fixture(),deck=state.flashcardDecks[0];
 deck.aiQuiz.questions=Array.from({length:70},(_,i)=>q('q'+i,'short','application',now-1));
 const review=readReviewSummary(state,now),data=readPlannerData(state);
 const options={date,nowMinute:480,start:480,end:510,minutes:30,blockMinutes:15,breakMinutes:5,prioritySubject:'',includeExamRevision:false,includeDueReview:true};
 const plan=recommendDailyStudy(data,options,review);
 assert.equal(plan.reviewWorkload.dueMinutes,210);
 assert.equal(plan.reviewWorkload.status,'recovery');
 assert.equal(plan.reviewMinutes,25);
 assert.equal(plan.unfinished[0].minutes,185);
 assert.equal(plan.studyMinutes+plan.breakMinutes+plan.unusedMinutes,30);
 assert.equal(dailyStudyFingerprint(plan),dailyStudyFingerprint(recommendDailyStudy(data,options,review)));
 assert.equal(recommendDailyStudy(data,{...options,includeDueReview:false},review).blocks.length,0);
});
test('budget guidance uses the documented workload thresholds',()=>{
 const deck={deckId:'d',due:30,noSavedDate:0,planning:{dueMinutes:30,next14Minutes:60,classifiedDue:0,evidenceNeed:0,subjectId:null}};
 assert.equal(workloadEstimate([deck],60).status,'normal');
 assert.equal(workloadEstimate([deck],30).status,'balance');
 assert.equal(workloadEstimate([deck],20).status,'reduce-new');
 assert.equal(workloadEstimate([deck],10).status,'priority-review');
 assert.equal(workloadEstimate([deck],5).status,'recovery');
 assert.equal(workloadEstimate([{deckId:'d',due:10,noSavedDate:0}],15).scenarioNew,null);
});

test('observed review need is based on two recent independent results rather than inferred mastery',()=>{
 const state=fixture(),question=state.flashcardDecks[0].aiQuiz.questions[1];
 const history=(id,score,days)=>({id,questionId:question.id,sessionId:id,at:now-days*DAY,score,type:question.type,dimension:question.dimension,sourceRefs:question.sourceRefs,learningEvidence:createReviewEvidence(question,'matching',true,id)});
 state.flashcardLearning.reviewHistory=[history('old',0,40),history('one',.2,4),history('two',.6,1)];
 const result=readReviewSummary(state,now).decks[0].planning;
 assert.equal(result.classifiedDue,1);assert.ok(Math.abs(result.evidenceNeed-.6)<1e-8);
 state.flashcardLearning.reviewHistory=[history('old',0,40),history('only',0,1)];
 assert.equal(readReviewSummary(state,now).decks[0].planning.classifiedDue,0);
});

test('timing adjusts relative to actual question format and excludes stale responses',()=>{
 const state=fixture(),deck=state.flashcardDecks[0];
 deck.aiQuiz.questions=[q('a','definition','recall',now),q('b','list','recall',now),q('c','definition','recall',now)];
 const times=[['a',1,5],['b',2,5],['c',1,5],['a',1,2],['b',2,2],['c',30,40]];
 state.flashcardLearning.reviewHistory=times.map(([id,min,days],i)=>{
  const question=deck.aiQuiz.questions.find(q=>q.id===id),sessionId='s'+i;
  return {id:sessionId,questionId:id,sessionId,at:now-days*DAY,score:1,type:question.type,dimension:question.dimension,sourceRefs:question.sourceRefs,learningEvidence:createReviewEvidence(question,'matching',true,sessionId,min*60000)};
 });
 const model=readObjectiveEvidence(state,now);
 assert.equal(model.status,'ready');
 assert.equal(personalReviewMinutes(model).get('recall'),1);
 assert.equal(readReviewSummary(state,now).decks[0].planning.dueMinutes,4);
 for(const row of state.flashcardLearning.reviewHistory)if(row.at>=now-30*DAY)row.learningEvidence.responseMs*=2;
 const factor=personalReviewMinutes(readObjectiveEvidence(state,now)).get('recall');
 assert.ok(Math.abs(factor-4/3)<1e-8);
 assert.ok(Math.abs(readReviewSummary(state,now).decks[0].planning.dueMinutes-16/3)<1e-8);
});


test('historical due questions with invalid task data are not actionable study work',()=>{
 const s=fixture(),d=s.flashcardDecks[0];
 d.aiQuiz.questions=[{...q('bad','mcq','recall',now),choices:['wrong','other']},q('diagram','diagram_draw','application',now)];
 const before=structuredClone(s),review=readReviewSummary(s,now);
 assert.equal(review.decks[0].due,2);assert.equal(review.decks[0].unavailableDue,2);assert.equal(review.decks[0].playableDue,0);
 assert.equal(review.decks[0].planning.dueMinutes,0);
 assert.equal(guidedBankSelection(s,{deckIds:['d'],mode:'mixed'},now).length,0);
 assert.ok(studyActivityCandidates(readPlannerData(s),review,{date}).every(a=>a.kind!=='flashcard-review'));
 const plan=recommendDailyStudy(readPlannerData(s),{date,nowMinute:480,start:480,end:510,minutes:30,blockMinutes:15,breakMinutes:5,prioritySubject:'',includeExamRevision:false,includeDueReview:true},review);
 assert.equal(plan.reviewMinutes,0);assert.deepEqual(s,before);
});
