import assert from 'node:assert/strict';
import test from 'node:test';
import {mixedRecallCards,readStudyDecks} from '../preview/src/features/flashcards/backup-decks.ts';
import {applyStoredStudyCommand} from '../preview/src/features/flashcards/stored-study-commands.ts';
import {readLegacyReviewSessions} from '../preview/src/features/flashcards/legacy-review-sessions.ts';

const deck=(id,subjectId,answers)=>({id,subjectId,topic:id,keepOrder:true,cards:answers.map((answer,i)=>({id:'c'+i,front:id+' prompt '+i,back:answer}))});
const fixture=()=>({settings:{onboarded:true},subjects:[{id:'m',name:'Maths'},{id:'p',name:'Physics'}],flashcardDecks:[deck('math-a','m',['A','B']),deck('math-b','m',['C']),deck('physics','p',['D','E'])]});
const sessionId='11111111-1111-4111-8111-111111111111';

test('mixed recall interleaves subjects and decks while retaining deck-scoped duplicate card ids',()=>{
 const snapshot=fixture(),library=readStudyDecks(snapshot);
 assert.equal(library.status,'ready');
 const round=mixedRecallCards(library.decks,()=>true,5);
 assert.deepEqual(round.map(({deck,card})=>[deck.id,card.id]),[['math-a','c0'],['physics','c0'],['math-b','c0'],['physics','c1'],['math-a','c1']]);
 assert.equal(mixedRecallCards(library.decks,()=>true,2).length,2);
 assert.equal(mixedRecallCards(library.decks,()=>false,80).length,0);
 assert.equal(snapshot.flashcardDecks[0].cards[0].id,'c0');
});

test('mixed saved sessions use actual owner decks and save review to only its source question',()=>{
 const original=fixture(),library=readStudyDecks(original);
 const refs=mixedRecallCards(library.decks,()=>true,5).map(({deck,card})=>({deckId:deck.id,cardId:card.id}));
 const started=applyStoredStudyCommand(original,{kind:'start-mixed',sessionId,refs});
 assert.ok(started.snapshot,started.error);
 const snapshot=started.snapshot;
 assert.equal(original.flashcardDecks[0].aiQuiz,undefined);
 const session=snapshot.flashcardLearning.savedSessions[0];
 assert.equal(session.scopeKind,'all');
 assert.deepEqual(session.scopeDeckIds,['math-a','physics','math-b']);
 const read=readLegacyReviewSessions(snapshot);
 assert.equal(read.status,'ready');
 const entry=read.entries[0];
 assert.equal(entry.status,'ready');
 assert.deepEqual(entry.queue.map(row=>row.sourceRefs[0]),refs);
 const graded=applyStoredStudyCommand(snapshot,{kind:'grade',sessionId,questionId:entry.current.id,answer:{kind:'text',value:'A',selfScore:1}});
 assert.ok(graded.snapshot,graded.error);
 assert.equal(graded.snapshot.flashcardDecks[0].aiQuiz.questions[0].lastScore,1);
 assert.equal(graded.snapshot.flashcardDecks[2].aiQuiz.questions[0].lastScore,undefined);
 assert.deepEqual(graded.snapshot.flashcardLearning.reviewHistory[0].sourceRefs,[refs[0]]);
 const resumed=applyStoredStudyCommand(graded.snapshot,{kind:'advance',sessionId,questionId:entry.current.id});
 assert.ok(resumed.snapshot,resumed.error);
 assert.equal(readLegacyReviewSessions(resumed.snapshot).entries[0].current.sourceRefs[0].deckId,'physics');
});

test('mixed saved start rejects duplicate refs, foreign subject scope and unavailable cards',()=>{
 const snapshot=fixture(),ref={deckId:'math-a',cardId:'c0'};
 for(const command of [
  {kind:'start-mixed',sessionId,refs:[ref,ref]},
  {kind:'start-mixed',sessionId,refs:[ref],subjectId:'p'},
  {kind:'start-mixed',sessionId,refs:[{deckId:'math-a',cardId:'absent'}]}
 ])assert.ok(applyStoredStudyCommand(snapshot,command).error);
 const result=applyStoredStudyCommand(snapshot,{kind:'start-mixed',sessionId,refs:[ref],subjectId:'m'});
 assert.ok(result.snapshot,result.error);
 assert.equal(result.snapshot.flashcardLearning.savedSessions[0].scopeKind,'subject');
 assert.equal(result.snapshot.flashcardLearning.savedSessions[0].scopeLabel,'Maths');
});
