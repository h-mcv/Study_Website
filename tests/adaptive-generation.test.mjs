import assert from 'node:assert/strict';
import test from 'node:test';
import {prepareAdaptiveGeneration,decodeAdaptiveQuestions,applyGeneratedQuestions} from '../preview/src/features/flashcards/adaptive-generation.ts';
import {bankSelection} from '../preview/src/features/flashcards/adaptive-bank.ts';
const fixture=()=>({settings:{},subjects:[{id:'m',name:'Maths'},{id:'p',name:'Physics'}],flashcardDecks:[{id:'m1',topic:'Algebra',subjectId:'m',cards:[{id:'c',front:'What is x?',back:'An unknown value'}]},{id:'p1',topic:'Motion',subjectId:'p',cards:[{id:'c',front:'Define speed',back:'Distance per unit time'}]}]});
const response=(sourceKeys=['s1'])=>({questions:[{objective:'Define unknown',type:'mcq',question:'What is an unknown?',answer:'An unknown value',choices:['An unknown value','A known value','A unit of time','A fixed numerical constant'],acceptedAnswers:[],rubric:['Unknown value'],rationale:'The flashcard describes x as unknown.',dimension:'recall',sourceKeys}]});
test('source aliases distinguish duplicate card IDs and the decoder rejects invented IDs and weak choice schemas',()=>{
 const plan=prepareAdaptiveGeneration(fixture(),['m1','p1'],'mcq');
 assert.ok(plan);
 assert.deepEqual(plan.sources.map(s=>[s.key,s.deckId,s.cardId]),[['s1','m1','c'],['s2','p1','c']]);
 assert.equal(decodeAdaptiveQuestions(response(['invented']),plan),undefined);
 const bad=response();bad.questions[0].choices[1]='an unknown value';
 assert.equal(decodeAdaptiveQuestions(bad,plan),undefined);
 assert.ok(decodeAdaptiveQuestions(response(),plan));
 const wrong=response();wrong.questions[0].type='short';
 assert.equal(decodeAdaptiveQuestions(wrong,plan),undefined);
});
test('valid bank insertion preserves existing deck data and rejects stale content and duplicate objectives',()=>{
 const snapshot=fixture(),plan=prepareAdaptiveGeneration(snapshot,['m1','p1'],'mcq');
 const decoded=decodeAdaptiveQuestions(response(),plan);
 const result=applyGeneratedQuestions(snapshot,plan,decoded);
 assert.ok(result.snapshot,result.error);
 assert.equal(result.added,1);
 assert.equal(snapshot.flashcardDecks[0].aiQuiz,undefined);
 assert.deepEqual(result.snapshot.flashcardDecks[1],snapshot.flashcardDecks[1]);
 const question=result.snapshot.flashcardDecks[0].aiQuiz.questions[0];
 assert.deepEqual(question.sourceRefs,[{deckId:'m1',cardId:'c'}]);
 assert.equal(question.dueAt,null);
 assert.equal(bankSelection(result.snapshot,{deckIds:['m1'],mode:'mcq'},Date.now())[0].id,question.id);
 assert.ok(applyGeneratedQuestions(result.snapshot,plan,decoded).error);
 const changed=fixture();changed.flashcardDecks[0].cards[0].back='Different material';
 assert.ok(applyGeneratedQuestions(changed,plan,decoded).error);
 const damaged=fixture();damaged.flashcardDecks[0].aiQuiz={questions:'bad'};
 assert.ok(applyGeneratedQuestions(damaged,plan,decoded).error);
});

test('diagram generation can target only actual verified shape IDs and preserves labels from the source',()=>{
 const snapshot=fixture(),board={shapes:[{id:'line',t:'line',x1:80,y1:520,x2:900,y2:520,color:'#2356a8',sw:4},{id:'l1',t:'text',x:850,y:560,text:'Quantity',color:'#2356a8',fs:20},{id:'l2',t:'text',x:10,y:30,text:'Price',color:'#2356a8',fs:20}]};
 snapshot.flashcardDecks[0].cards=[{id:'c',type:'graph',front:'Draw the graph',back:'Label the axes',data:{board,notes:'Label both axes'}}];
 const plan=prepareAdaptiveGeneration(snapshot,['m1'],'mixed');
 assert.deepEqual(plan.sources[0].graphElements.map(shape=>shape.id),['line','l1','l2']);
 const make=(ids)=>({questions:[{objective:'Label the axes',type:'diagram_label',question:'Name the numbered axes',answer:'Untrusted generated answer',choices:[],rubric:['Both axes'],acceptedAnswers:[],rationale:'Identify the source axis labels.',dimension:'recall',sourceKeys:['s1'],taskData:{labelShapeIds:ids}}]});
 assert.equal(decodeAdaptiveQuestions(make(['l1','fake']),plan),undefined);
 assert.equal(decodeAdaptiveQuestions(make(['l1','line']),plan),undefined);
 const decoded=decodeAdaptiveQuestions(make(['l1','l2']),plan);
 assert.ok(decoded);
 const saved=applyGeneratedQuestions(snapshot,plan,decoded);
 assert.ok(saved.snapshot,saved.error);
 const question=saved.snapshot.flashcardDecks[0].aiQuiz.questions[0];
 assert.deepEqual(question.taskData.labelTargets,[{shapeId:'l1',label:'Quantity'},{shapeId:'l2',label:'Price'}]);
 assert.equal(question.answer,'1. Quantity\n2. Price');
 assert.equal(bankSelection(saved.snapshot,{deckIds:['m1'],mode:'mixed'},Date.now())[0].id,question.id);
 assert.deepEqual(saved.snapshot.flashcardDecks[0].cards[0].data.board,board);
});

test('focused generation enforces legacy definition, structured and diagram modes',()=>{
 const snapshot=fixture();
 const def=prepareAdaptiveGeneration(snapshot,['m1'],'definitions');
 const body=response();body.questions[0].type='definition';body.questions[0].choices=[];
 assert.ok(decodeAdaptiveQuestions(body,def));assert.equal(decodeAdaptiveQuestions(response(),def),undefined);
 const structured=prepareAdaptiveGeneration(snapshot,['m1'],'structured');
 const list=response();list.questions[0].type='list';list.questions[0].choices=[];list.questions[0].taskData={items:['One','Two'],ordered:false};
 assert.ok(decodeAdaptiveQuestions(list,structured));assert.equal(decodeAdaptiveQuestions(body,structured),undefined);
 assert.equal(prepareAdaptiveGeneration(snapshot,['m1'],'diagrams'),null);
});
