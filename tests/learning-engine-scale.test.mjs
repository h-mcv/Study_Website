import assert from 'node:assert/strict';
import test from 'node:test';
import {readReviewSummary} from '../preview/src/features/flashcards/review-summary.ts';
import {guidedBankSelection} from '../preview/src/features/flashcards/adaptive-bank.ts';
import {studyQuestion} from '../preview/src/features/flashcards/stored-study-question.ts';
import {reviewedCardIndex,currentReviewedCard} from '../preview/src/features/flashcards/reviewed-card-index.ts';
import {createReviewEvidence} from '../preview/src/features/learning/evidence-contract.ts';
import {DAY} from '../preview/src/features/learning/engine.ts';
const now=1800000000000;
function fixture(size=300,subjects=7){
 const s={settings:{},subjects:[],flashcardDecks:[],flashcardLearning:{reviewHistory:[]}};
 for(let subject=0;subject<subjects;subject++){
  const subjectId='subject-'+subject,deckId='deck-'+subject;
  s.subjects.push({id:subjectId,name:'Synthetic subject '+subject,active:true});
  const cards=[],questions=[];
  for(let i=0;i<size;i++){
   const id=subject+'-'+i,card={id:'c-'+id,front:'Synthetic recall '+id,back:'Answer '+id,data:{exactRecallV1:{version:1,answers:['Answer '+id]}}};
   cards.push(card);
   const q={id:'q-'+id,question:card.front,answer:card.back,type:'definition',dimension:'recall',difficulty:'recall',stagedCardRecall:true,sourceRefs:[{deckId,cardId:card.id}],taskData:{exactRecallAnswers:[card.back]},dueAt:now-1000,lastReviewed:now-2*DAY,attempts:4};
   questions.push(q);
   for(let j=0;j<4;j++){
    const sessionId='s-'+id+'-'+j;
    s.flashcardLearning.reviewHistory.push({id:sessionId,sessionId,questionId:q.id,at:now-(8-j*2)*DAY,score:j===2?0:1,type:q.type,dimension:q.dimension,sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,'matching',true,sessionId)});
   }
  }
  s.flashcardDecks.push({id:deckId,subjectId,topic:'Synthetic deck '+subject,cards,aiQuiz:{questions}});
 }
 return s;
}
test('snapshot-scoped lookup matches direct validation and refuses duplicate, deleted, or altered sources',()=>{
 const s=fixture(2,1),q=s.flashcardDecks[0].aiQuiz.questions[0],index=reviewedCardIndex(s);
 assert.deepEqual(studyQuestion(q,s,index),studyQuestion(q,s));
 const edited=structuredClone(s);edited.flashcardDecks[0].cards[0].data.exactRecallV1.answers=['different'];
 assert.equal(studyQuestion(q,edited,index),null);
 const duplicate=structuredClone(s);duplicate.flashcardDecks[0].cards.push(duplicate.flashcardDecks[0].cards[0]);
 assert.equal(currentReviewedCard(duplicate,'deck-0','c-0-0',reviewedCardIndex(duplicate)),null);
 const duplicateDeck=structuredClone(s);duplicateDeck.flashcardDecks.push(duplicateDeck.flashcardDecks[0]);
 assert.equal(currentReviewedCard(duplicateDeck,'deck-0','c-0-0',reviewedCardIndex(duplicateDeck)),null);
 const retired={...s,flashcardDeckTombstones:{'deck-0':true}};
 assert.equal(currentReviewedCard(retired,'deck-0','c-0-0',reviewedCardIndex(retired)),null);
});
test('seven-subject large account retains all due questions and evidence without mutation',t=>{
 const s=fixture(),before=JSON.stringify(s),start=performance.now();
 const summary=readReviewSummary(s,now),afterSummary=performance.now();
 assert.equal(summary.status,'ready');assert.equal(summary.decks.length,7);
 assert.equal(summary.decks.reduce((n,d)=>n+d.playableDue,0),2100);
 assert.equal(summary.decks.reduce((n,d)=>n+d.recordedPairs,0),8400);
 assert.equal(summary.decks.reduce((n,d)=>n+d.planning.classifiedDue,0),2100);
 assert.equal(summary.admission.reason,'backlog');
 const queue=guidedBankSelection(s,{deckIds:['deck-6'],mode:'mixed'},now),end=performance.now();
 assert.equal(queue.length,1);assert.equal(queue[0].sourceRefs[0].deckId,'deck-6');
 assert.equal(JSON.stringify(s),before);
 // Diagnostic, not a device-independent timing promise or fragile CI limit.
 t.diagnostic(JSON.stringify({subjects:7,cards:2100,history:8400,summaryMs:Math.round(afterSummary-start),selectionMs:Math.round(end-afterSummary)}));
});
