import assert from 'node:assert/strict';
import test from 'node:test';
import {DAY} from '../preview/src/features/learning/engine.ts';
import {newQuestionReserve,workloadEstimate} from '../preview/src/features/learning/review-workload.ts';
import {guidedAdmission,recentIntroductions} from '../preview/src/features/learning/guided-admission.ts';
import {readReviewSummary} from '../preview/src/features/flashcards/review-summary.ts';
import {bankSelection,guidedBankSelection,adaptiveRefillScope} from '../preview/src/features/flashcards/adaptive-bank.ts';
import {applyStoredStudyCommand} from '../preview/src/features/flashcards/stored-study-commands.ts';
import {readLegacyReviewSessions} from '../preview/src/features/flashcards/legacy-review-sessions.ts';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
const now=Date.now(), scope={deckIds:['d'],mode:'mixed'};
const question=(id,dueAt=null)=>({id,question:'Question '+id,answer:'correct',choices:['correct','wrong'],type:'mcq',dimension:'recall',sourceRefs:[{deckId:'d',cardId:'c'}],dueAt,...(dueAt===null?{attempts:0,lastReviewed:null}:{attempts:2,lastReviewed:now-2*DAY})});
const fixture=(questions=[question('new')])=>({settings:{},subjects:[{id:'p',name:'Physics',active:true}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',cards:[{id:'c',front:'Question',back:'Answer'}],aiQuiz:{questions}}],flashcardLearning:{reviewHistory:[],savedSessions:[]}});
const history=(id,at,flag)=>({id:'h'+id,questionId:id,sessionId:'old',at,score:1,sourceRefs:[{deckId:'d',cardId:'c'}],...(flag===undefined?{}:{learningNewQuestion:flag})});
test('admission reserves capacity, throttles moderate backlog, blocks heavy backlog, and fails safely on unknown dates',()=>{
 const summary=readReviewSummary(fixture(),now);
 assert.equal(summary.admission.remaining,6);
 assert.equal(guidedAdmission(summary,20,5).remaining,1);
 assert.equal(guidedAdmission(summary,20,6).reason,'daily-limit');
 const setMinutes=(dueMinutes,next14Minutes=0)=>({...summary,decks:summary.decks.map(d=>({...d,planning:{...d.planning,dueMinutes,next14Minutes}}))});
 assert.equal(guidedAdmission(setMinutes(15),20,0).remaining,2);
 assert.equal(guidedAdmission(setMinutes(25),20,0).reason,'backlog');
 assert.equal(guidedAdmission(setMinutes(0,240),20,0).reason,'reserve');
 assert.equal(guidedAdmission({...summary,decks:[{...summary.decks[0],readyUnseen:0}]},20,0).reason,'unknown');
 assert.equal(guidedAdmission(summary,20,-1).remaining,0);
});
test('rolling count deduplicates introductions, recognises known reviews and rejects damaged history',()=>{
 const s=fixture();
 s.flashcardLearning.reviewHistory=[history('old',now-2*DAY),{...history('old',now-5),id:'old-again'},history('new',now-1000,true),{...history('new',now-2),id:'new-again',learningNewQuestion:false},history('known-review',now-100,false),history('legacy',now-20)];
 assert.equal(recentIntroductions(s,now),2);
 assert.equal(recentIntroductions({...s,flashcardLearning:{reviewHistory:[...s.flashcardLearning.reviewHistory,history('future',now+100)]}},now),-1);
});
test('guided queue preserves due reviews and manual testing when new admissions are paused',()=>{
 const s=fixture([question('new'),...Array.from({length:60},(_,i)=>question('due'+i,now-1000))]);
 assert.equal(readReviewSummary(s,now).admission.reason,'backlog');
 assert.equal(guidedBankSelection(s,scope,now).length,1);
 assert.ok(guidedBankSelection(s,scope,now)[0].id.startsWith('due'));
 const excluded=Array.from({length:60},(_,i)=>'due'+i);
 assert.deepEqual(guidedBankSelection(s,scope,now,excluded),[]);
 assert.deepEqual(bankSelection(s,scope,now,12,excluded).map(q=>q.id),['new']);
});
test('guided native writer reevaluates rolling limit after saved response and finishes without AI refill',()=>{
 let s=fixture([question('new'),question('next')]);
 s.flashcardLearning.reviewHistory=Array.from({length:5},(_,i)=>history('prior'+i,now-1000-i,true));
 const sessionId='11111111-1111-4111-8111-111111111111';
 const write=command=>{const out=applyStoredStudyCommand(s,command);assert.ok(out.snapshot,out.error);s=out.snapshot;};
 write({kind:'start-bank',sessionId,deckIds:['d'],mode:'mixed',aiFeed:true,guidedReview:true});
 let entry=readLegacyReviewSessions(s).entries[0];
 assert.equal(entry.queue.length,1);assert.equal(entry.raw.nativeGuidedFeed,true);
 write({kind:'grade',sessionId,questionId:entry.current.id,answer:{kind:'choice',selected:'correct'}});
 assert.equal(s.flashcardLearning.reviewHistory.at(-1).learningNewQuestion,true);
 assert.equal(readReviewSummary(s,Date.now()).admission.remaining,0);
 entry=readLegacyReviewSessions(s).entries[0];
 assert.equal(adaptiveRefillScope(s,entry,Date.now()),null);
 write({kind:'advance',sessionId,questionId:entry.current.id});
 assert.equal(s.flashcardLearning.savedSessions.length,0);
 assert.equal(s.flashcardLearning.sessions.at(-1).status,'completed');
});
test('student budget setting is bounded and does not change existing question schedules',()=>{
 const s=fixture();
 const r=applyPlannerCommand(s,{kind:'set-guided-review-budget',minutes:45});
 assert.ok(r.snapshot,r.error);
 assert.equal(readReviewSummary(r.snapshot,now).admission.budget,45);
 assert.deepEqual(r.snapshot.flashcardDecks,s.flashcardDecks);
 assert.ok(applyPlannerCommand(s,{kind:'set-guided-review-budget',minutes:0}).error);
});

test('admission and the known-workload scenario share one conservative reserve calculation',()=>{
 const summary=readReviewSummary(fixture([question('due',now-1)]),now);
 const budget=20,scheduled=summary.decks.map(d=>({...d,planning:{...d.planning,dueMinutes:0,next14Minutes:223}}));
 const workload=workloadEstimate(scheduled,budget);
 assert.equal(newQuestionReserve(223,budget),1);
 assert.equal(workload.scenarioNew,1);
 assert.equal(guidedAdmission({...summary,decks:scheduled},budget,0).remaining,1);
 assert.equal(newQuestionReserve(238,budget),0);
 assert.equal(newQuestionReserve(NaN,budget),0);
});
