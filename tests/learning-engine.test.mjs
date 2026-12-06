import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { learningEngine as e } from '../src/learning/engine.mjs';
import { createLegacyLearningAdapter } from '../src/learning/legacy-adapter.mjs';
import { injectLearningEngine } from '../scripts/inject-learning-engine.mjs';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' != '+expected);
const at=1700000000000;
const event=(overrides={})=>({id:'answer-1',sessionId:'session-1',at,action:'answer',score:1,independent:true,assistance:'none',reliability:'deterministic',novelty:'unseen',verifiedFirstExposure:true,format:'recall',memoryKind:'recall',memoryVerified:true,memoryType:'definition',transferLevel:1,directlyDemonstrated:true,...overrides});

test('rubric marks and explicit penalties',()=>{
  near(e.academicScore([{max:4,score:1},{max:4,score:1},{max:4,score:0},{max:4,score:.5},{max:4,score:.5}]),.6);
  near(e.academicScore([{max:10,score:1}],2),.8);
  assert.throws(()=>e.academicScore([{max:10,score:1.5}]));
});
test('retrieval reliability, novelty and spacing are distinct',()=>{
  near(e.evidenceWeight({reliability:'deterministic',assistance:'conceptual',novelty:'newValues',elapsedMinutes:60}),.65*.75*.4);
  near(e.evidenceWeight({reliability:'deterministic',assistance:'revealed',novelty:'unseen',elapsedMinutes:Infinity}),0);
  near(e.exposureWeight(null),.4);
});
test('memory model and inverted forgetting curve',()=>{
  near(e.memoryRecall(20,20),.5);
  near(e.memoryRecall(20,e.reviewInterval(20,.9)),.9);
  assert.throws(()=>e.reviewInterval(20,1));
  assert.equal(e.currentRecall(e.emptyMemory(),at),null);
});
test('first success, lapse and relearning',()=>{
  const first=e.reviewMemory(e.emptyMemory(),{at,outcome:'success',kind:'recall',independent:true,type:'definition',target:.9});
  assert.equal(first.halfLife,5);
  assert.ok(first.dueAt>=at+e.DAY);
  const lapse=e.reviewMemory(first,{at:at+e.DAY,outcome:'failure',kind:'recall',independent:true,target:.9});
  near(lapse.halfLife,2);
  assert.equal(lapse.lastSuccessAt,at);
  assert.equal(lapse.dueAt,at+e.DAY+5*e.MINUTE);
  assert.equal(lapse.needsRelearning,true);
  const repaired=e.reviewMemory(lapse,{at:at+e.DAY+5*e.MINUTE,outcome:'success',kind:'recall',independent:true,target:.9});
  assert.equal(repaired.needsRelearning,false);
  assert.ok(repaired.dueAt>=repaired.lastSuccessAt+e.DAY);
});
test('recognition and assisted answers never reset recall clock',()=>{
  const initial=e.emptyMemory();
  assert.deepEqual(e.reviewMemory(initial,{at,outcome:'success',kind:'recognition',independent:true}),initial);
  assert.deepEqual(e.reviewMemory(initial,{at,outcome:'success',kind:'recall',independent:false}),initial);
});
test('Bayesian evidence differentiates recognition, recall and failure',()=>{
  assert.ok(e.masteryUpdate(.5,1,1,'recall')>e.masteryUpdate(.5,1,1,'mcq'));
  assert.ok(e.masteryUpdate(.5,0,1,'recall')<.5);
  near(e.masteryUpdate(.5,1,0,'recall'),.5);
  near(e.uncertainty(3),.5);
  assert.ok(e.masteryUpdate(.5,.6,1,'recall')>e.masteryUpdate(.5,.3,1,'recall'));
});
test('transfer evidence is separate and does not imply unseen exam ability',()=>{
  near(e.transferEstimate(e.transferUpdate(e.transferPrior(),1,1)),2/3);
  near(e.propagationWeight(0,5,true),0);
  near(e.propagationWeight(5,1,false),0);
  const state=e.applyEvent(null,event());
  near(e.transferEstimate(state.transfer[5]),.5);
  near(e.transferEstimate(state.transfer[1]),2/3);
});
test('difficulty inversion and empirical calibration',()=>{
  near(e.successProbability(.7,e.idealDifficulty(.7,.75)),.75);
  assert.throws(()=>e.idealDifficulty(.7,.99));
  assert.ok(e.calibrateDifficulty(0,.8,0)>0);
  assert.ok(e.calibrateDifficulty(0,.2,1)<0);
});
test('prerequisite, misconception and fluency models',()=>{
  near(e.prerequisiteReadiness([{mastery:.25,weight:.5},{mastery:1,weight:.5}]),.5);
  near(e.misconceptionUpdate(0,1,'confirmed'),.35);
  near(e.misconceptionUpdate(.35,1,'disproved'),.21);
  near(e.fluency(.9,120,180),.6);
  near(e.confidenceRisk(.95,0),.9025);
});
test('exam history ignores incomparable papers and invalid questions are rejected',()=>{
  near(e.historicalImportance([{year:2025,markShare:.4,comparable:false}],2026,.1),.1);
  assert.equal(e.questionQuality({correctness:1,rubric:1,alignment:1,difficulty:1,clarity:1,validAnswer:false,unambiguous:true}).decision,'reject');
  for(const days of [0,7,30,90,120,Infinity])near(e.phaseWeights(days).reduce((a,b)=>a+b,0),1);
});
test('format weights normalise and inappropriate activities cannot claim unrelated benefit',()=>{
  near(e.formatMix(.8,['recall','application']).reduce((a,b)=>a+b.probability,0),1);
  const candidate={id:'a',eligible:true,addresses:['urgency'],urgency:0,transferGap:1,importance:1,predictedSuccess:.8,targetSuccess:.8,novelty:1,minutes:1};
  near(e.priority(candidate,30),0);
  assert.equal(e.priority({...candidate,eligible:false},30),null);
  near(e.reviewUrgency(.9,.9,true),.1);
  assert.deepEqual(e.rankCandidates([{...candidate,urgency:1,minutes:5}],2),[]);
});
test('skip, reveal, duplicate and out-of-order events cannot inflate mastery',()=>{
  const first=e.applyEvent(null,event());
  assert.strictEqual(e.applyEvent(first,event()),first);
  assert.strictEqual(e.applyEvent(first,event({id:'old',at:at-1})),first);
  const skip=e.applyEvent(first,event({id:'skip',at:at+1,action:'skip'}));
  near(skip.mastery,first.mastery);
  const reveal=e.applyEvent(skip,event({id:'reveal',at:at+2,action:'reveal'}));
  near(reveal.mastery,first.mastery);
  const retry=e.applyEvent(reveal,event({id:'retry',at:at+3,independent:false,assistance:'revealed'}));
  near(retry.mastery,first.mastery);
  assert.deepEqual(retry.memory,first.memory);
});
test('subject budgets sum to available hours; unknown exam component stays unknown',()=>{
  near(e.allocateSubjects([{id:'a',priority:.2},{id:'b',priority:.8}],10).reduce((a,b)=>a+b.hours,0),10);
  near(e.allocateSubjects([{id:'a',priority:0},{id:'b',priority:0}],10)[0].hours,5);
  assert.equal(e.weightedPerformance([{weight:.7,predicted:.8},{weight:.3,predicted:null}]),null);
  near(e.crossEntropy([{actual:1,predicted:.5}]),Math.log(2));
});
test('legacy adapter records conservative evidence without modifying original schedule',()=>{
  const adapter=createLegacyLearningAdapter(e,'shadow');
  const q={id:'q',type:'definition',attempts:1,dueAt:at+e.DAY,intervalDays:1};
  adapter.record(q,{id:'event-1',sessionId:'s',at,score:1,firstAttempt:true,dimension:'recall'});
  assert.ok(q.learningEngineV1.mastery>.5);
  assert.equal(q.dueAt,at+e.DAY);
  assert.equal(q.intervalDays,1);
  const prev=q.learningEngineV1.mastery;
  adapter.record(q,{id:'event-2',sessionId:'s',at:at+1,score:1,firstAttempt:false,dimension:'recall'});
  near(q.learningEngineV1.mastery,prev);
  assert.equal(q.learningEngineV1.memory.lastSuccessAt,at);
  const mcq={id:'m',type:'mcq',attempts:1};
  adapter.record(mcq,{id:'event-3',sessionId:'s',at,score:1,firstAttempt:true,dimension:'recall'});
  assert.equal(mcq.learningEngineV1.memory.lastSuccessAt,null);
});
test('injector embeds actual legacy hooks and all containing JavaScript parses',()=>{
  const source=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.equal(injectLearningEngine(source,'off'),source);
  for(const mode of ['shadow','priority']){
    const html=injectLearningEngine(source,mode);
    assert.ok(html.includes('studyAdaptiveLegacyV1.record(q,'));
    assert.equal(html.includes('studyAdaptiveLegacyV1.compareDue(a,b,now)'),mode==='priority');
    const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)];
    const containing=scripts.find(m=>m[1].includes('const studyAdaptiveEngineV1 ='));
    assert.ok(containing,'engine must be embedded within application script');
    new vm.Script(containing[1],{filename:'built-index.html.js'});
  }
  assert.throws(()=>injectLearningEngine('<html>missing anchors</html>'));
});
