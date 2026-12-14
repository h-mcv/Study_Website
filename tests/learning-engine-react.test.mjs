import assert from 'node:assert/strict';
import test from 'node:test';
import * as e from '../preview/src/features/learning/engine.ts';
import {createReviewEvidence,questionVersion,readReviewEvidence,sourceRefsKey} from '../preview/src/features/learning/evidence-contract.ts';
import {readObjectiveEvidence,recentQuestionNeed} from '../preview/src/features/learning/evidence-projection.ts';
import {recordFlashcardReview} from '../preview/src/features/flashcards/review-outcome.ts';
import {bankSelection} from '../preview/src/features/flashcards/adaptive-bank.ts';
import {applyStoredStudyCommand} from '../preview/src/features/flashcards/stored-study-commands.ts';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const now=1_800_000_000_000,day=e.DAY;
const q=(id,cardId,dueAt=now-day)=>({id,question:'Define '+id,answer:'Answer '+id,type:'definition',dimension:'recall',sourceRefs:[{deckId:'d',cardId}],dueAt});
const fixture=(questions=[q('a','c1'),q('b','c2',now-1000)])=>({settings:{},subjects:[{id:'m',name:'Maths'}],flashcardDecks:[{id:'d',subjectId:'m',topic:'Algebra',cards:[{id:'c1',front:'First',back:'Answer a'},{id:'c2',front:'Second',back:'Answer b'},{id:'c3',front:'Third',back:'Answer c'}],aiQuiz:{questions}}],flashcardLearning:{reviewHistory:[]}});
const row=(question,id,at,score=1,marking='matching',firstAttempt=true,sessionId=id)=>({id,sessionId,questionId:question.id,at,score,correct:score>=.85,type:question.type,dimension:question.dimension,sourceRefs:question.sourceRefs,learningEvidence:createReviewEvidence(question,marking,firstAttempt,sessionId)});
function model(snapshot,id){const result=readObjectiveEvidence(snapshot,now);assert.equal(result.status,'ready');return result.objectives.find(x=>x.id===id);}

test('ported mathematical invariants and guarded probability domains',()=>{
 near(e.academicScore([{max:4,score:1},{max:6,score:.5}]),.7);
 near(e.memoryRecall(20,20),.5);near(e.memoryRecall(20,e.reviewInterval(20,.9)),.9);
 near(e.evidenceWeight({reliability:'deterministic',assistance:'conceptual',novelty:'newValues',elapsedMinutes:60}),.65*.75*.4);
 near(e.uncertainty(3),.5);
 assert.ok(e.masteryUpdate(.5,1,1,'recall')>e.masteryUpdate(.5,1,1,'mcq'));
 assert.ok(e.masteryUpdate(.5,0,1,'recall')<.5);
 near(e.masteryUpdate(.5,1,0,'recall'),.5);
 near(e.transferEstimate(e.transferUpdate(e.transferPrior(),1,1)),2/3);
 near(e.propagationWeight(0,5,true),0);near(e.propagationWeight(5,1,false),0);
 near(e.successProbability(.7,e.idealDifficulty(.7,.75)),.75);
 near(e.prerequisiteReadiness([{mastery:.25,weight:.5},{mastery:1,weight:.5}]),.5);
 near(e.misconceptionUpdate(0,1,'confirmed'),.35);near(e.misconceptionUpdate(.35,1,'disproved'),.21);
 near(e.fluency(.9,120,180),.6);
 for(const d of [0,7,30,90,120,Infinity])near(e.phaseWeights(d).reduce((a,b)=>a+b,0),1);
 near(e.formatMix(.8,['recall','application']).reduce((a,b)=>a+b.probability,0),1);
 near(e.allocateSubjects([{id:'a',priority:.2},{id:'b',priority:.8}],10).reduce((a,b)=>a+b.hours,0),10);
 assert.equal(e.weightedPerformance([{weight:.7,predicted:.8},{weight:.3,predicted:null}]),null);
 assert.throws(()=>e.reviewInterval(20,1));assert.throws(()=>e.idealDifficulty(.7,.99));
 assert.equal(e.questionQuality({correctness:1,rubric:1,alignment:1,difficulty:1,clarity:1,validAnswer:false,unambiguous:true}).decision,'reject');
});
test('prototype memory does not reset on recognition or failure; relearning has a delayed review',()=>{
 const empty=e.emptyMemory();
 const first=e.reviewMemory(empty,{at:now-2*day,outcome:'success',kind:'recall',independent:true,type:'definition',target:.9,reliability:1});
 assert.equal(first.halfLife,5);assert.ok(first.dueAt>=first.lastSuccessAt+day);
 const input={at:now-day,outcome:'failure',kind:'recall',independent:true,type:'definition',target:.9,reliability:1};
 const failed=e.reviewMemory(first,input);
 near(failed.halfLife,2);assert.equal(failed.lastSuccessAt,first.lastSuccessAt);
 assert.equal(failed.dueAt,input.at+5*e.MINUTE);
 assert.strictEqual(e.reviewMemory(first,{...input,kind:'recognition'}),first);
 assert.strictEqual(e.reviewMemory(first,{...input,independent:false}),first);
});
test('priority cannot claim benefit from unrelated dimensions and excludes ineligible items',()=>{
 const c={id:'a',eligible:true,addresses:['urgency'],urgency:0,transferGap:1,importance:1,predictedSuccess:.8,targetSuccess:.8,novelty:1,minutes:1};
 near(e.priority(c,30),0);assert.equal(e.priority({...c,eligible:false},30),null);
 assert.deepEqual(e.rankCandidates([{...c,urgency:1,minutes:5}],2),[]);
});
test('version tags survive JSON key reordering but not question content edits',()=>{
 const a={...q('a','c1'),taskData:{z:'last',a:{b:2,a:1}}};
 const b={...a,taskData:{a:{a:1,b:2},z:'last'}};
 assert.equal(questionVersion(a),questionVersion(b));
 assert.notEqual(questionVersion(a),questionVersion({...a,answer:'Edited'}));
 assert.equal(sourceRefsKey([...a.sourceRefs,...a.sourceRefs]),null);
 assert.equal(readReviewEvidence({version:1,marking:'invalid'}),null);
});
test('native review outcome saves provenance with the existing first-attempt and schedule rules',()=>{
 const question=q('a','c1'),session={id:'s',reviewSessionId:'review-s'};
 const first=recordFlashcardReview(question,session,[],{score:0,now:now-day,entryId:'e1',markingOrigin:'ai'});
 assert.equal(first.history[0].learningEvidence.firstAttempt,true);
 assert.equal(first.history[0].learningEvidence.marking,'ai');
 assert.equal(first.question.dueAt,now-day+5*e.MINUTE);
 const retry=recordFlashcardReview(first.question,session,first.history,{score:1,now:now-day+5*e.MINUTE,entryId:'e2',markingOrigin:'ai'});
 assert.equal(retry.history[1].learningEvidence.firstAttempt,false);
 const legacy=recordFlashcardReview(question,session,[],{score:1,now,entryId:'old'});
 assert.ok(!Object.hasOwn(legacy.history[0],'learningEvidence'));
});
test('replay is pure and separates old, self-marked, repeated and first-response evidence',()=>{
 const state=fixture(),a=state.flashcardDecks[0].aiQuiz.questions[0];
 const old=row(a,'old',now-10*day);delete old.learningEvidence;
 state.flashcardLearning.reviewHistory=[old,row(a,'self',now-9*day,1,'self'),row(a,'first',now-5*day,0,'ai'),row(a,'retry',now-5*day+1000,1,'ai',false,'first'),row(a,'same-day',now-5*day+2000,1),row(a,'delayed',now-day,1)];
 const before=structuredClone(state),result=readObjectiveEvidence(state,now),m=model(state,'a');
 assert.deepEqual(state,before);assert.equal(result.unclassified,1);assert.equal(m.recorded,5);
 assert.equal(m.observations,2);assert.ok(m.effectiveN>0&&m.effectiveN<1);
 assert.equal(m.memory.lastSuccessAt,now-day);
 near(e.transferEstimate(m.transfer[5]),.5);
 assert.ok(m.provisionalPriority!==null);
});
test('unknown or changed content, duplicate IDs and invalid future events cannot inflate estimates',()=>{
 const state=fixture(),a=state.flashcardDecks[0].aiQuiz.questions[0];
 const dup=row(a,'dup',now-4*day),edited=row(a,'edited',now-3*day);
 edited.learningEvidence.questionVersion=questionVersion({...a,answer:'Different content'});
 state.flashcardLearning.reviewHistory=[dup,structuredClone(dup),edited,row(a,'future',now+day),{...row(a,'bad',now-day),score:5},row(a,'valid',now-day)];
 const result=readObjectiveEvidence(state,now),m=model(state,'a');
 assert.equal(result.ignored,5);assert.equal(m.observations,1);
 assert.equal(m.provisionalPriority,null);
});
test('recognition evidence remains separate from free recall and exam transfer',()=>{
 const state=fixture(),a=state.flashcardDecks[0].aiQuiz.questions[0];a.type='mcq';a.choices=[a.answer,'wrong'];
 state.flashcardLearning.reviewHistory=[row(a,'a1',now-5*day),row(a,'a2',now-day)];
 const m=model(state,'a');assert.equal(m.memory.lastSuccessAt,null);assert.equal(m.level,0);
 assert.ok(e.transferEstimate(m.transfer[0])>.5);near(e.transferEstimate(m.transfer[1]),.5);near(e.transferEstimate(m.transfer[5]),.5);
});
test('native grading records self-marking and deterministic answer matching through the existing writer',()=>{
 let state=fixture(),a=state.flashcardDecks[0].aiQuiz.questions[0],b=state.flashcardDecks[0].aiQuiz.questions[1];
 a.type='mcq';a.choices=[a.answer,'wrong'];b.type='short';
 a.dueAt=Date.now()-day;b.dueAt=Date.now()-1000;
 const sessionId='11111111-1111-4111-8111-111111111111';
 state.flashcardLearning.savedSessions=[];
 const apply=command=>{const out=applyStoredStudyCommand(state,command);assert.ok(out.snapshot,out.error);state=out.snapshot;};
 apply({kind:'start-bank',sessionId,deckIds:['d'],mode:'mixed'});
 apply({kind:'grade',sessionId,questionId:'a',answer:{kind:'choice',selected:a.answer}});
 assert.equal(state.flashcardLearning.reviewHistory.at(-1).learningEvidence.marking,'matching');
 apply({kind:'advance',sessionId,questionId:'a'});
 apply({kind:'grade',sessionId,questionId:'b',answer:{kind:'text',value:b.answer,selfScore:1}});
 assert.equal(state.flashcardLearning.reviewHistory.at(-1).learningEvidence.marking,'self');
});
test('due-question ranking uses complete comparable evidence tiers, and falls back for missing evidence',()=>{
 const state=fixture(),[a,b]=state.flashcardDecks[0].aiQuiz.questions;
 state.flashcardLearning.reviewHistory=[...[-8,-4,-.1].map((d,i)=>row(a,'a'+i,now+d*day)),...[-60,-50,-40].map((d,i)=>row(b,'b'+i,now+d*day))];
 const ma=model(state,'a'),mb=model(state,'b');
 assert.ok(mb.provisionalPriority>ma.provisionalPriority);
 const scope={deckIds:['d'],mode:'mixed'};
 assert.deepEqual(bankSelection(state,scope,now).map(q=>q.id),['b','a']);
 state.flashcardDecks[0].aiQuiz.questions.push(q('c','c3',now-2*day));
 assert.deepEqual(bankSelection(state,scope,now).map(q=>q.id),['c','a','b']);
 state.flashcardDecks[0].aiQuiz.questions[2].dueAt=now+day;
 assert.deepEqual(bankSelection(state,scope,now).map(q=>q.id),['b','a']);
});


test('formula inverses, monotonicity and probability bounds hold over a grid of inputs',()=>{
 for(const half of [.25,1,5,50,3650])for(const target of [.5,.75,.9,.95,.99]){
  const interval=e.reviewInterval(half,target);
  near(e.memoryRecall(half,interval),target);
  assert.ok(e.memoryRecall(half,interval+1)<target);
 }
 for(const guess of [1/2,1/3,1/4,1/8,.03])for(const slip of [.05,.1])for(const mastery of [.02,.2,.5,.8,.98]){
  const target=guess+(1-guess-slip)*.65;
  near(e.successProbability(mastery,e.idealDifficulty(mastery,target,{guess,slip}),{guess,slip}),target);
  assert.ok(e.successProbability(mastery,2,{guess,slip})<e.successProbability(mastery,-2,{guess,slip}));
 }
 for(let days=0;days<=200;days++){
  const weights=e.phaseWeights(days);near(weights.reduce((a,b)=>a+b,0),1);assert.ok(weights.every(w=>w>=0&&w<=1));
 }
 for(const hours of [0,.5,10,40])for(const priorities of [[0,0,0],[1,.5,0],[.1,.2,.3]]){
  const allocation=e.allocateSubjects(priorities.map((priority,i)=>({id:String(i),priority})),hours);
  near(allocation.reduce((n,r)=>n+r.hours,0),hours);
  assert.ok(allocation.every(r=>r.hours>=hours*.3/3-1e-10));
 }
});
test('recognition model uses structural chance from valid options, not an assumed student guessing rate',()=>{
 const state=fixture(),[a,b]=state.flashcardDecks[0].aiQuiz.questions;
 for(const [question,count] of [[a,2],[b,6]]){
  question.type='mcq';question.choices=[question.answer,...Array.from({length:count-1},(_,i)=>'Distractor '+i)];
 }
 state.flashcardLearning.reviewHistory=[row(a,'a1',now-5*day),row(b,'b1',now-5*day)];
 assert.equal(model(state,'a').chanceGuess,.5);
 assert.equal(model(state,'b').chanceGuess,1/6);
 assert.ok(model(state,'a').mastery<model(state,'b').mastery);
 assert.equal(model(state,'a').memory.lastSuccessAt,null);
 assert.throws(()=>e.masteryUpdate(.5,1,1,'mcq',0));
});
test('a later unclassified exposure withholds current priority without deleting accepted observations or changing due dates',()=>{
 const state=fixture(),a=state.flashcardDecks[0].aiQuiz.questions[0];
 state.flashcardLearning.reviewHistory=[row(a,'a1',now-5*day,0),row(a,'a2',now-3*day,0)];
 const original=readObjectiveEvidence(state,now);
 assert.equal(recentQuestionNeed(original,now).get('a'),1);
 state.flashcardLearning.reviewHistory.push(row(a,'self',now-day,1,'self'));
 const before=structuredClone(state),current=readObjectiveEvidence(state,now);
 assert.equal(current.observations.length,2);
 assert.equal(recentQuestionNeed(current,now).has('a'),false);
 assert.equal(current.objectives.find(q=>q.id==='a').provisionalPriority,null);
 assert.deepEqual(state,before);
});
