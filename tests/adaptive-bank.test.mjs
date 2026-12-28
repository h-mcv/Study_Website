import assert from 'node:assert/strict';
import test from 'node:test';
import {bankSelection,unseenRecallCards} from '../preview/src/features/flashcards/adaptive-bank.ts';
import {applyStoredStudyCommand,backgroundReview} from '../preview/src/features/flashcards/stored-study-commands.ts';
import {readLegacyReviewSessions} from '../preview/src/features/flashcards/legacy-review-sessions.ts';
const now=Date.now();
const mk=(id,subject,n)=>({id,subjectId:subject,topic:id,cards:Array.from({length:n},(_,i)=>({id:'c'+i,front:'Prompt '+i,back:'Answer '+i})),aiQuiz:{questions:Array.from({length:n},(_,i)=>({id:id+'-q'+i,question:'Question '+i,type:'short',answer:'Answer '+i,sourceRefs:[{deckId:id,cardId:'c'+i}],...(i===0?{dueAt:now-1000,struggling:true}:{} )}))}});
const fixture=()=>({settings:{},subjects:[{id:'m',name:'Maths'},{id:'p',name:'Physics'}],flashcardDecks:[mk('a','m',9),mk('b','p',9)]});
const sessionId='11111111-1111-4111-8111-111111111111';
test('due-first bank interleaves source subjects and excludes future, foreign or damaged questions',()=>{
 const snapshot=fixture(),bank=snapshot.flashcardDecks[0].aiQuiz.questions;
 bank[1].dueAt=now+86400000;
 bank[2].sourceRefs.push({deckId:'b',cardId:'c0'});
 bank[3].sourceRefs=[{deckId:'a',cardId:'missing'}];
 bank[4].type='mcq';bank[4].choices=[bank[4].answer,'Wrong'];
 const scope={deckIds:['a'],mode:'mixed'};
 assert.equal(bankSelection(snapshot,scope,now)[0].id,'a-q0');
 assert.ok(!bankSelection(snapshot,scope,now).some(q=>['a-q1','a-q2','a-q3'].includes(q.id)));
 assert.deepEqual(bankSelection(snapshot,{...scope,mode:'mcq'},now).map(q=>q.id),['a-q4']);
 assert.equal(bankSelection(snapshot,{deckIds:['a','b'],mode:'mixed'},now)[1].id,'b-q0');
 assert.deepEqual(bankSelection(snapshot,{deckIds:['absent'],mode:'mixed'},now),[]);
});
test('adaptive bank persists cursor, replenishes beyond initial batch, and can finish',()=>{
 let state=fixture();
 const apply=command=>{const result=applyStoredStudyCommand(state,command);assert.ok(result.snapshot,result.error);state=result.snapshot;};
 const current=()=>readLegacyReviewSessions(state).entries[0];
 apply({kind:'start-bank',sessionId,deckIds:['a','b'],mode:'mixed'});
 assert.equal(current().queue.length,12);
 const firstIds=current().queue.map(q=>q.id);
 for(let i=0;i<12;i++){
  const entry=current();
  apply({kind:'grade',sessionId,questionId:entry.current.id,answer:{kind:'text',value:entry.current.answer,selfScore:1}});
  apply({kind:'advance',sessionId,questionId:entry.current.id});
 }
 assert.equal(current().queue.length,6);
 assert.ok(current().queue.every(q=>!firstIds.includes(q.id)));
 const questionId=current().current.id;
 apply({kind:'grade',sessionId,questionId,answer:{kind:'text',value:'Answer',selfScore:1}});
 apply({kind:'finish-bank',sessionId,questionId});
 assert.equal(state.flashcardLearning.savedSessions.length,0);
 assert.equal(state.flashcardLearning.sessions[0].status,'completed');
 assert.equal(state.flashcardLearning.reviewHistory.length,13);
 assert.equal(state.flashcardDecks[0].aiQuiz.questions[0].lastScore,1);
});

test('all six reachable legacy modes select only eligible question types and keep deck scope on saved sessions',()=>{
 const snapshot=fixture(),rows=snapshot.flashcardDecks[0].aiQuiz.questions;
 rows[0].type='definition';rows[1].type='list';rows[1].taskData={items:['One','Two'],ordered:false};rows[2].type='timeline';rows[2].taskData={timelineItems:['First','Second','Third']};
 rows[3].type='mcq';rows[3].choices=[rows[3].answer,'Wrong'];
 const scope=mode=>({deckIds:['a'],mode});
 assert.deepEqual(bankSelection(snapshot,scope('definitions'),now).map(q=>q.id),['a-q0']);
 assert.deepEqual(bankSelection(snapshot,scope('structured'),now).map(q=>q.id).sort(),['a-q1','a-q2']);
 assert.deepEqual(bankSelection(snapshot,scope('diagrams'),now),[]);
 assert.deepEqual(bankSelection(snapshot,scope('mcq'),now).map(q=>q.id),['a-q3']);
 const started=applyStoredStudyCommand(snapshot,{kind:'start-bank',sessionId,deckIds:['a'],mode:'definitions',aiFeed:true});
 assert.ok(started.snapshot,started.error);
 const entry=readLegacyReviewSessions(started.snapshot).entries[0];
 assert.equal(entry.raw.scopeKind,'deck');assert.equal(entry.raw.scopeLabel,'a · adaptive review');assert.equal(entry.raw.typeMode,'definitions');
});


test('local due and new feed retains main mixed-session behavior without bypassing future schedules',()=>{
 const s=fixture();
 const [a,b]=s.flashcardDecks;
 a.aiQuiz.questions=a.aiQuiz.questions.slice(0,2);b.aiQuiz.questions=b.aiQuiz.questions.slice(0,1);
 a.aiQuiz.questions[1].dueAt=now+86400000;
 a.aiQuiz.questions[0].type='mcq';a.aiQuiz.questions[0].choices=['Answer 0','Wrong'];
 assert.ok(!unseenRecallCards(s,['a','b'],80).some(({deck,card})=>deck.id==='a'&&card.id==='c1'));
 assert.equal(unseenRecallCards(s,['a','b'],80).length,15);
 const existing=structuredClone(s);
 const started=applyStoredStudyCommand(s,{kind:'start-bank',sessionId,deckIds:['a','b'],mode:'mixed',localRecall:true});
 assert.ok(started.snapshot,started.error);let state=started.snapshot;
 assert.deepEqual(s,existing);
 let entry=readLegacyReviewSessions(state).entries[0];
 assert.deepEqual(entry.queue.slice(0,2).map(q=>q.id),['a-q0','b-q0']);
 assert.equal(entry.queue.length,12);assert.ok(entry.queue.slice(2).every(q=>q.stagedCardRecall===true));
 assert.deepEqual(state.flashcardDecks[0].aiQuiz.questions.slice(0,2),existing.flashcardDecks[0].aiQuiz.questions);
 for(let i=0;i<12;i++){
  entry=readLegacyReviewSessions(state).entries[0];const q=entry.current;
  const grade=applyStoredStudyCommand(state,{kind:'grade',sessionId,questionId:q.id,answer:q.type==='mcq'?{kind:'choice',selected:q.answer}:{kind:'text',value:q.answer,selfScore:1}});
  assert.ok(grade.snapshot,grade.error);state=grade.snapshot;
  const advance=applyStoredStudyCommand(state,{kind:'advance',sessionId,questionId:q.id});assert.ok(advance.snapshot,advance.error);state=advance.snapshot;
 }
 entry=readLegacyReviewSessions(state).entries[0];assert.equal(entry.queue.length,5);
 assert.equal(unseenRecallCards(state,['a','b'],80).length,0);
 assert.equal(state.flashcardDecks[0].aiQuiz.questions[1].dueAt,existing.flashcardDecks[0].aiQuiz.questions[1].dueAt);
 assert.ok(applyStoredStudyCommand(s,{kind:'start-bank',sessionId,deckIds:['a'],mode:'mcq',localRecall:true}).error);
});
test('local recall does not overwrite unknown or malformed bank sources',()=>{
 const s=fixture();s.flashcardDecks[0].aiQuiz.questions=[{id:'unknown',question:'Historical record'}];s.flashcardDecks[1].aiQuiz.questions=[];
 assert.ok(unseenRecallCards(s,['a','b'],80).every(({deck})=>deck.id==='b'));
 assert.deepEqual(unseenRecallCards(s,['a','missing']),[]);
});

const uuid=n=>'22222222-2222-4222-8222-'+String(n).padStart(12,'0');
const run=(state,command)=>{const result=applyStoredStudyCommand(state,command);assert.ok(result.snapshot,result.error);return result.snapshot;};
const deckScope={deckIds:['a'],mode:'mixed',scopeKind:'deck'};
const entries=state=>readLegacyReviewSessions(state).entries;

test('a closed Smart Test is reopened for the same deck and mode, past the last marked answer',()=>{
 let state=run(fixture(),{kind:'start-bank',sessionId:uuid(1),deckIds:['a'],mode:'mixed',aiFeed:true});
 const first=entries(state)[0].current;
 assert.equal(backgroundReview(state,deckScope,true).id,uuid(1));
 assert.equal(backgroundReview(state,{...deckScope,mode:'mcq'},true),null);
 assert.equal(backgroundReview(state,{...deckScope,deckIds:['b']},true),null);
 state=run(state,{kind:'pause-bank',sessionId:uuid(1),questionId:first.id,answer:{kind:'text',value:'half typed'}});
 state=run(state,{kind:'reopen-bank',sessionId:uuid(1)});
 assert.equal(entries(state)[0].pendingAnswer,'half typed');
 state=run(state,{kind:'grade',sessionId:uuid(1),questionId:first.id,answer:{kind:'text',value:first.answer,selfScore:1}});
 state=run(state,{kind:'reopen-bank',sessionId:uuid(1)});
 assert.notEqual(entries(state)[0].current.id,first.id);
 assert.equal(entries(state)[0].pendingAnswer,'');
 assert.equal(state.flashcardLearning.reviewHistory.length,1);
});

test('older copies of a Smart Test are cleared and hidden ones never fill the saved limit',()=>{
 let state=run(fixture(),{kind:'start-bank',sessionId:uuid(1),deckIds:['a'],mode:'mixed',aiFeed:true});
 const row=state.flashcardLearning.savedSessions[0];
 const copies=(count,extra)=>Array.from({length:count},(_,i)=>({...row,id:uuid(10+i),reviewSessionId:uuid(10+i),updatedAt:i,...extra}));
 const piled={...state,flashcardLearning:{...state.flashcardLearning,savedSessions:[...copies(3),row]}};
 assert.deepEqual(run(piled,{kind:'reopen-bank',sessionId:uuid(1)}).flashcardLearning.savedSessions.map(r=>r.id),[uuid(1)]);
 const full={...state,flashcardLearning:{...state.flashcardLearning,savedSessions:copies(20,{typeMode:'short'})}};
 const saved=run(full,{kind:'start-bank',sessionId:uuid(2),deckIds:['b'],mode:'mixed',aiFeed:true}).flashcardLearning.savedSessions;
 assert.equal(saved.length,20);
 assert.ok(!saved.some(r=>r.id===uuid(10))&&saved.some(r=>r.id===uuid(2)));
 const guided={...state,flashcardLearning:{...state.flashcardLearning,savedSessions:copies(1,{nativeGuidedFeed:true})}};
 assert.equal(backgroundReview(guided,deckScope,true),null);
 assert.equal(run(guided,{kind:'start-bank',sessionId:uuid(2),deckIds:['a'],mode:'mixed'}).flashcardLearning.savedSessions.length,2);
});

test('a Smart Test with nothing left to ask is replaced instead of reopened',()=>{
 const snapshot=fixture();
 snapshot.flashcardDecks[0].aiQuiz.questions.length=1;
 let state=run(snapshot,{kind:'start-bank',sessionId:uuid(1),deckIds:['a'],mode:'mixed'});
 const {current}=entries(state)[0];
 state=run(state,{kind:'grade',sessionId:uuid(1),questionId:current.id,answer:{kind:'text',value:current.answer,selfScore:1}});
 assert.equal(backgroundReview(state,deckScope,false),null);
});
