import assert from 'node:assert/strict';
import test from 'node:test';
import {findCourseSpec} from '../preview/src/features/classes/course-catalogue.ts';
import {curriculumCardSignature} from '../preview/src/features/classes/course-progress.ts';
import {curriculumBinding} from '../preview/src/features/learning/curriculum-binding.ts';
import {readCurriculumEvidence} from '../preview/src/features/learning/curriculum-evidence.ts';
import {createReviewEvidence} from '../preview/src/features/learning/evidence-contract.ts';
import {applyStoredStudyCommand} from '../preview/src/features/flashcards/stored-study-commands.ts';
import {DAY} from '../preview/src/features/learning/engine.ts';
const now=1_800_000_000_000,spec=findCourseSpec('Accounting'),id=spec.id+'_skill',subjectId='accounting';
const record={pageCount:1,analysedPages:1,outcomes:[{id:spec.id+'_parent',section:'Assets',strand:'',officialText:'Calculate depreciation',page:1,kind:'learning_outcome',flashcardSuitability:'mixed',subObjectives:[{id,text:'Calculate depreciation',dimension:'application',flashcardSuitability:'mixed'}]}]};
function fixture(){
 const question=(qid,cardId,type='short',dimension='application')=>({id:qid,question:'Question '+qid,answer:'Answer '+qid,objective:'Objective '+qid,type,dimension,curriculumRefs:[id],sourceRefs:[{deckId:'d',cardId}],dueAt:now-DAY});
 const deck={id:'d',subjectId,topic:'Assets',cards:[{id:'a',front:'A',back:'Answer a'},{id:'b',front:'B',back:'Answer b'}],aiQuiz:{questions:[question('a','a'),question('b','b'),{...question('c','a','mcq','application'),choices:['Answer c','Other']}] }};
 const curriculumCardMap=Object.fromEntries(deck.cards.map(card=>['d:'+card.id,{subjectId,specId:spec.id,specSha:spec.sha,sourceSig:curriculumCardSignature(deck,card),objectiveIds:[id],confidence:.9}]));
 return {settings:{},subjects:[{id:subjectId,name:'Accounting'}],flashcardDecks:[deck],flashcardLearning:{reviewHistory:[],curriculumCardMap}};
}
function event(snapshot,q,eventId,at,score=1,marking='matching',session=eventId){
 return {id:eventId,questionId:q.id,sessionId:session,at,score,type:q.type,dimension:q.dimension,sourceRefs:q.sourceRefs,curriculumRefs:q.curriculumRefs,learningEvidence:createReviewEvidence(q,marking,true,session),learningCurriculum:curriculumBinding(snapshot,q)};
}
test('current objective binding is explicit, versioned and fails closed on stale or ambiguous sources',()=>{
 const snapshot=fixture(),q=snapshot.flashcardDecks[0].aiQuiz.questions[0];
 assert.equal(curriculumBinding(snapshot,q).objectiveId,id);
 assert.equal(curriculumBinding(snapshot,{...q,curriculumRefs:[id,'other']}),null);
 snapshot.flashcardDecks[0].cards[0].back='Changed';
 assert.equal(curriculumBinding(snapshot,q),null);
});
test('pool distinct question evidence on one objective, keeping recognition separate from application',()=>{
 const s=fixture(),[a,b,c]=s.flashcardDecks[0].aiQuiz.questions;
 s.flashcardLearning.reviewHistory=[event(s,a,'first',now-8*DAY),event(s,b,'same-day',now-8*DAY+1000,1,'matching','first'),event(s,b,'later',now-5*DAY,0),event(s,c,'choice',now-3*DAY)];
 const result=readCurriculumEvidence(s,subjectId,spec,record,now),m=result.components.get(id);
 assert.equal(result.status,'ready');assert.equal(m.levels[2].observations,2);
 assert.equal(m.levels[2].questionIds.length,2);assert.equal(m.levels[0].observations,1);assert.equal(m.levels[1].estimate,null);
 assert.equal(result.linked,3);
});
test('old, self-marked, practical and stale-mapping evidence cannot establish curriculum ability',()=>{
 const s=fixture(),[a,b]=s.flashcardDecks[0].aiQuiz.questions;
 const old=event(s,a,'old',now-8*DAY);delete old.learningCurriculum;
 s.flashcardLearning.reviewHistory=[old,event(s,a,'self',now-6*DAY,1,'self'),event(s,b,'stale',now-4*DAY)];
 s.flashcardDecks[0].cards[1].back='Edited after answer';
 const result=readCurriculumEvidence(s,subjectId,spec,record,now);
 assert.equal(result.linked,0);assert.equal(result.components.get(id).status,'untested');
 const practical=structuredClone(record);practical.outcomes[0].subObjectives[0].dimension='practical';
 assert.equal(readCurriculumEvidence(s,subjectId,spec,practical,now).components.get(id).status,'practical');
});
test('native answer command captures current binding on the existing history entry',()=>{
 let s=fixture();const q=s.flashcardDecks[0].aiQuiz.questions[2];
 for(const row of s.flashcardDecks[0].aiQuiz.questions)row.dueAt=Date.now()-1000;
 const sessionId='11111111-1111-4111-8111-111111111111';
 const started=applyStoredStudyCommand(s,{kind:'start-bank',sessionId,deckIds:['d'],mode:'mcq'});
 assert.ok(started.snapshot,started.error);s=started.snapshot;
 const graded=applyStoredStudyCommand(s,{kind:'grade',sessionId,questionId:q.id,answer:{kind:'choice',selected:q.answer}});
 assert.ok(graded.snapshot,graded.error);
 assert.equal(graded.snapshot.flashcardLearning.reviewHistory.at(-1).learningCurriculum.objectiveId,id);
});
