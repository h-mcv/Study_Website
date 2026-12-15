import assert from 'node:assert/strict';
import test from 'node:test';
import {DAY} from '../preview/src/features/learning/engine.ts';
import {createReviewEvidence} from '../preview/src/features/learning/evidence-contract.ts';
import {readObjectiveEvidence} from '../preview/src/features/learning/evidence-projection.ts';
import {recentEvidenceDimensions} from '../preview/src/features/learning/evidence-dimensions.ts';
const now=1800000000000;
const question=(id,type,dimension)=>({id,question:'Question '+id,answer:'Answer '+id,type,dimension,sourceRefs:[{deckId:'d',cardId:'c'}]});
const questions=[question('recognition','mcq','application'),question('cued','timeline','recall'),question('first','definition','recall'),question('delayed','list','recall'),question('explanation','short','understanding'),question('application','short','application'),question('stale','definition','recall'),question('self','definition','recall')];
const history=(id,qid,days,score,marking='matching',first=true)=>{
 const q=questions.find(q=>q.id===qid);
 return {id,sessionId:id,questionId:qid,at:now-days*DAY,score,type:q.type,dimension:q.dimension,sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,marking,first,id)};
};
const fixture=()=>({settings:{},subjects:[{id:'p',name:'Physics'}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',cards:[{id:'c',front:'Concept',back:'Answer'}],aiQuiz:{questions:structuredClone(questions)}}],flashcardLearning:{reviewHistory:[
 history('old','delayed',45,0),history('d1','delayed',10,.5),history('d2','delayed',2,1),history('first','first',2,.6),history('recognition','recognition',3,1),history('cued','cued',4,.5),history('explanation','explanation',3,.8,'ai'),history('application','application',3,.4,'ai'),history('stale','stale',40,1),history('self','self',2,1,'self'),history('retry','delayed',1,0,'matching',false)
 ]}});
test('recent evidence separates recognition, cued work, recall of unknown delay, delayed recall, explanation and application',()=>{
 const s=fixture(),before=structuredClone(s),p=readObjectiveEvidence(s,now);
 assert.equal(p.status,'ready');
 const rows=recentEvidenceDimensions(p,now),byId=new Map(rows.map(r=>[r.id,r]));
 assert.equal(byId.get('recognition').mean,1);
 assert.equal(byId.get('cued').mean,.5);
 assert.equal(byId.get('recall').mean,.6);
 assert.equal(byId.get('retention').mean,1);
 assert.equal(byId.get('retention').questions,1);
 assert.equal(byId.get('understanding').ai,1);
 assert.equal(byId.get('application').mean,.4);
 assert.equal(rows.reduce((n,r)=>n+r.questions,0),6);
 assert.equal(rows.reduce((n,r)=>n+r.matching,0),4);
 assert.equal(rows.reduce((n,r)=>n+r.ai,0),2);
 assert.deepEqual(s,before);
 assert.equal(recentEvidenceDimensions(p,now+1),null);
 assert.equal(recentEvidenceDimensions({status:'unavailable'},now),null);
});
test('unknown ability remains unknown rather than a zero or default mastery percentage',()=>{
 const s=fixture();s.flashcardLearning.reviewHistory=[];
 const rows=recentEvidenceDimensions(readObjectiveEvidence(s,now),now);
 assert.ok(rows.every(r=>r.questions===0&&r.mean===null&&r.lastAt===null));
});
