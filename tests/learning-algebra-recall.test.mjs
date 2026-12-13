import assert from 'node:assert/strict';
import test from 'node:test';
import {polynomialForm,algebraResponseResult,rationalSolutionSet,algebraCriterionLabel,polynomialKey,validateAlgebraCriterion,readAlgebraCriterion,algebraResponseScore,algebraQuestionCriterion} from '../preview/src/features/flashcards/algebra-recall.ts';
import {readCardFields,buildStructuredCard} from '../preview/src/features/flashcards/structured-card-editor.ts';
import {readStudyDecks} from '../preview/src/features/flashcards/backup-decks.ts';
import {studyQuestion,scoreStoredQuestion} from '../preview/src/features/flashcards/stored-study-question.ts';
import {recallQuestion,applyStoredStudyCommand} from '../preview/src/features/flashcards/stored-study-commands.ts';
import {guidedExactCard,startGuidedReview} from '../preview/src/features/learning/start-guided-review.ts';
import {readObjectiveEvidence} from '../preview/src/features/learning/evidence-projection.ts';
import {prepareAdaptiveGeneration,decodeAdaptiveQuestions} from '../preview/src/features/flashcards/adaptive-generation.ts';
import {readAlgebraRepairs} from '../preview/src/features/learning/algebra-repair.ts';
import {createReviewEvidence} from '../preview/src/features/learning/evidence-contract.ts';
import {DAY} from '../preview/src/features/learning/engine.ts';
import {chooseQuestionIntent,chooseQuestionTarget} from '../preview/src/features/learning/question-intent.ts';
const criterion={version:1,variable:'x',expression:'2x^2+5x+3'};
test('exact polynomial equivalence accepts alternate forms, rational arithmetic and precedence',()=>{
 for(const r of ['(2x+3)(x+1)','2*x*x+5*x+3','3+5x+2x²','(4x^2+10x+6)/2','(x+1)^2+(x+1)(x+2)','2x^2+5x+3.0'])assert.equal(algebraResponseScore(criterion,r),1,r);
 for(const r of ['2x^2-5x+3','(2x+3)(x-1)','2x^2+5x+3.00000000000000000001','2x^3+5x+3'])assert.equal(algebraResponseScore(criterion,r),0,r);
 assert.equal(polynomialKey('-x^2','x'),polynomialKey('-(x*x)','x'));
 assert.notEqual(polynomialKey('-x^2','x'),polynomialKey('(-x)^2','x'));
 assert.equal(polynomialKey('0.1x+0.2x','x'),polynomialKey('0.3x','x'));
 assert.equal(polynomialKey('(x+1)/3+(2x-1)/3','x'),polynomialKey('x','x'));
 assert.equal(polynomialKey('x-x','x'),polynomialKey('0','x'));
 assert.equal(polynomialKey('2^0','x'),polynomialKey('1','x'));
 assert.equal(polynomialKey('(x+1)^12','x')!==null,true);
});
test('unsupported domains, expressions, ambiguous syntax and resource limits fail closed',()=>{
 for(const r of ['x/x','(x^2-1)/(x-1)','1/(x-x+1)','x/0','x^-1','x^0','0^0','x^13','(x^12)^12','x^(2)','x/2x','sin(x)','sqrt(x)','x=3','x+y','x^2^3','2 3','x;alert(1)','x\nx','', '('.repeat(17)+'x'+')'.repeat(17),'9'.repeat(49),'(999999999999999999999999999999999999999999999999)^12'])assert.equal(polynomialKey(r,'x'),null,r);
 assert.equal(algebraResponseScore(criterion,'x/x'),null);
 assert.equal(validateAlgebraCriterion({...criterion,variable:'xy'}),null);
 assert.equal(validateAlgebraCriterion({...criterion,expression:'x/x'}),null);
});
const fields={...readCardFields(),front:'Give an equivalent expression for (2x+3)(x+1).',back:'Multiply each term; collect coefficients.',algebraVariable:'x',algebraExpression:criterion.expression};
const card={id:'c',...buildStructuredCard(fields).card};
const fixture=()=>({settings:{},subjects:[{id:'p',name:'Maths',active:true}],flashcardDecks:[{id:'d',subjectId:'p',isPrivate:true,topic:'Algebra',cards:[structuredClone(card)],aiQuiz:{questions:[]}}],flashcardLearning:{reviewHistory:[],savedSessions:[]}});
test('explicit reviewed symbolic criterion survives editor roundtrip and requires a current source',()=>{
 assert.deepEqual(readAlgebraCriterion(card.data),criterion);
 assert.equal(readCardFields(card).algebraVariable,'x');assert.equal(readCardFields(card).algebraExpression,criterion.expression);
 assert.ok(buildStructuredCard({...fields,accepted:'2x^2+5x+3'}).error);
 assert.ok(buildStructuredCard({...fields,numericValue:'2',numericTolerance:'0'}).error);
 assert.equal(buildStructuredCard({...fields,algebraVariable:'',algebraExpression:''},card).card.data,null);
 const s=fixture(),q=recallQuestion(readStudyDecks(s).decks[0].cards[0],'d');
 assert.deepEqual(algebraQuestionCriterion(q,s),criterion);
 assert.equal(q.dimension,'application');
 assert.equal(scoreStoredQuestion(q,{kind:'text',value:'(2x+3)(x+1)'},s).score,1);
 assert.equal(scoreStoredQuestion(q,{kind:'text',value:'x/x'},s),null);
 assert.equal(scoreStoredQuestion(q,{kind:'text',value:'x/x',selfScore:.5},s).score,.5);
 assert.equal(studyQuestion(q),null);
 const edited=fixture();edited.flashcardDecks[0].cards[0].data.algebraRecallV1.expression='x+1';
 assert.equal(studyQuestion(q,edited),null);
 assert.equal(algebraQuestionCriterion({...q,stagedCardRecall:false},s),null);
});
test('guided symbolic practice is provider-free, source-bound and schedules only the result',()=>{
 const s=fixture(),scope={deckId:'d',subjectId:'p',reviewId:'11111111-2222-4333-8444-555555555555'};
 assert.equal(guidedExactCard(s,scope,Date.now()).id,'c');
 assert.equal(guidedExactCard(s,{...scope,subjectId:'wrong'},Date.now()),null);
 const start=startGuidedReview(s,scope);assert.ok(start.snapshot,start.error);
 const q=start.snapshot.flashcardDecks[0].aiQuiz.questions[0],cursor={sessionId:scope.reviewId,questionId:q.id};
 assert.equal(q.dueAt,undefined);assert.equal(q.learningIntentV1.reason,'algebra-result-check');
 assert.ok(applyStoredStudyCommand(start.snapshot,{kind:'grade',...cursor,answer:{kind:'text',value:'x/x'}}).error);
 assert.ok(applyStoredStudyCommand(start.snapshot,{kind:'grade-ai',...cursor,answer:{kind:'text',value:'wrong'},grade:{score:1,feedback:'Correct',missing:[]}}).error);
 const result=applyStoredStudyCommand(start.snapshot,{kind:'grade',...cursor,answer:{kind:'text',value:'(2x+3)(x+1)'}});
 assert.ok(result.snapshot,result.error);
 const saved=result.snapshot.flashcardDecks[0].aiQuiz.questions[0];assert.equal(saved.lastScore,1);assert.ok(Number.isFinite(saved.dueAt));assert.equal(saved.learningRecallPilot,undefined);
 assert.deepEqual(result.snapshot.flashcardLearning.reviewHistory.at(-1).learningAlgebraResultV1,{version:1,result:'correct'});
 const projection=readObjectiveEvidence(result.snapshot,Date.now()+1000);
 assert.equal(projection.status,'ready');assert.equal(projection.observations.length,0);
 assert.equal(projection.objectives.find(r=>r.id===q.id).unclassified,1);
});
test('symbolic intent distinguishes native result checks from AI method questions',()=>{
 const intent=chooseQuestionIntent({kind:'term',algebra:true},[]);
 assert.equal(intent.reason,'algebra-result-check');assert.deepEqual(chooseQuestionTarget(intent,[]),{type:'short',dimension:'application'});
 const plan=prepareAdaptiveGeneration(fixture(),['d'],'mixed',Date.now(),true);
 assert.equal(plan.guidedIntents[0].intent.reason,'explanation');
 const body={questions:[{objective:'Explain the method',type:'short',question:'How do you expand two brackets?',answer:'Multiply each term.',choices:[],rubric:['Multiply each term'],acceptedAnswers:[],rationale:'Recall the method.',dimension:'understanding',sourceKeys:['s1'],taskData:{algebraCriterion:criterion}}]};
 const decoded=decodeAdaptiveQuestions(body,plan);assert.ok(decoded);assert.equal(decoded[0].taskData?.algebraCriterion,undefined);
});

test('equation checking proves the complete rational real solution set',()=>{
 const criterion={version:1,variable:'x',expression:'2x^2+5x+3',mode:'solutions'};
 assert.deepEqual(rationalSolutionSet(criterion.expression,'x'),['-1/1','-3/2']);
 for(const response of ['-1,-1.5','-3/2,-1','x=-1; x = -3/2','-1,-1,-1.5'])assert.equal(algebraResponseScore(criterion,response),1,response);
 for(const response of ['-1','-1.5','-1,-1.5,0','1,1.5','-1,-1.5000000000000000001'])assert.equal(algebraResponseScore(criterion,response),0,response);
 for(const response of ['x/x','-1 ± 0.5','-1,','-1 or -1.5','sqrt(2)','x=-1\nx=-1.5'])assert.equal(algebraResponseScore(criterion,response),null,response);
 assert.equal(algebraCriterionLabel(criterion),'-1, -3/2');
 assert.deepEqual(rationalSolutionSet('(x-2)^2','x'),['2/1']);
 assert.equal(algebraResponseScore({...criterion,expression:'(x-2)^2'},'2'),1);
 assert.deepEqual(rationalSolutionSet('3x-1','x'),['1/3']);
 assert.deepEqual(rationalSolutionSet('x^2/4-1/9','x'),['-2/3','2/3']);
 for(const expression of ['x^2-2','x^2+1','0','1','x^3-x','x/x-1','(x^2-1)/(x-1)'])assert.equal(validateAlgebraCriterion({...criterion,expression}),null,expression);
 assert.equal(validateAlgebraCriterion({...criterion,mode:'unknown'}),null);
});
test('equation mode persists and is selected as complete-set practice without changing expression criteria',()=>{
 const authored=buildStructuredCard({...fields,algebraMode:'solutions'});
 assert.ok(authored.card,authored.error);
 const equation={id:'c',...authored.card};
 assert.equal(readCardFields(equation).algebraMode,'solutions');
 assert.equal(readAlgebraCriterion(equation.data).mode,'solutions');
 assert.ok(buildStructuredCard({...fields,algebraMode:'solutions',algebraExpression:'x^2-2'}).error);
 const s=fixture();s.flashcardDecks[0].cards=[equation];
 const q=recallQuestion(readStudyDecks(s).decks[0].cards[0],'d');
 assert.equal(q.learningIntentV1.reason,'algebra-solutions-check');
 assert.equal(scoreStoredQuestion(q,{kind:'text',value:'-1'},s).score,0);
 assert.equal(scoreStoredQuestion(q,{kind:'text',value:'-1,-3/2'},s).score,1);
 const changed=structuredClone(s);delete changed.flashcardDecks[0].cards[0].data.algebraRecallV1.mode;
 assert.equal(studyQuestion(q,changed),null);
 assert.equal(chooseQuestionIntent({kind:'term',algebra:true,algebraSolutions:true},[]).reason,'algebra-solutions-check');
});

test('equation-result repair requires consistent current matching first attempts on spaced days',()=>{
 const criterion={version:1,variable:'x',expression:'2x^2+5x+3',mode:'solutions'};
 assert.equal(algebraResponseResult(criterion,'-1'),'missing-solutions');
 assert.equal(algebraResponseResult(criterion,'-1,-1.5,0'),'extra-solutions');
 assert.equal(algebraResponseResult(criterion,'-1,0'),'mixed-solutions');
 assert.equal(algebraResponseResult(criterion,'-1,-1.5'),'correct');
 const s=fixture();s.flashcardDecks[0].cards=[{id:'c',...buildStructuredCard({...fields,algebraMode:'solutions'}).card}];
 const q=recallQuestion(readStudyDecks(s).decks[0].cards[0],'d'),now=Date.now();
 s.flashcardDecks[0].aiQuiz.questions=[q];
 const row=(i,result,patch={})=>({id:'h'+i,questionId:q.id,sessionId:'s'+i,at:now-(4-i*2)*DAY,score:Number(result==='correct'),type:'short',dimension:'application',sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,'matching',true,'s'+i),learningAlgebraResultV1:{version:1,result},...patch});
 const key=JSON.stringify(['d','c']);
 for(const [result,reason] of [['missing-solutions','algebra-completeness-repair'],['extra-solutions','algebra-validation-repair'],['mixed-solutions','algebra-method-repair']]){
  s.flashcardLearning.reviewHistory=[row(0,result),row(1,result)];
  assert.equal(readAlgebraRepairs(s,['d'],now).get(key),result);
  const clean=s.flashcardLearning.reviewHistory;
  s.flashcardLearning.reviewHistory=[row(0,result),row(2,'correct',{at:now-2*DAY-1000,learningEvidence:createReviewEvidence(q,'matching',false,'s2')}),row(1,result)];
  assert.equal(readAlgebraRepairs(s,['d'],now).size,0);
  s.flashcardLearning.reviewHistory=clean;

  assert.equal(prepareAdaptiveGeneration(s,['d'],'mixed',now,true).guidedIntents[0].intent.reason,reason);
 }
 for(const history of [[row(0,'missing-solutions'),row(1,'correct')],[row(0,'missing-solutions'),row(1,'extra-solutions')],[row(0,'missing-solutions'),row(1,'missing-solutions',{at:now-4*DAY+1000})],[row(0,'missing-solutions'),row(1,'missing-solutions',{learningEvidence:createReviewEvidence(q,'self',true,'s1')})],[row(0,'non-equivalent'),row(1,'non-equivalent')],[row(0,'missing-solutions'),row(1,'missing-solutions',{score:1})]]){
  s.flashcardLearning.reviewHistory=history;assert.equal(readAlgebraRepairs(s,['d'],now).size,0);
 }
 s.flashcardLearning.reviewHistory=[row(0,'missing-solutions'),row(1,'missing-solutions')];
 assert.equal(readAlgebraRepairs(s,['other'],now).size,0);
 s.flashcardDecks[0].cards[0].data.algebraRecallV1.expression='x-1';
 assert.equal(readAlgebraRepairs(s,['d'],now).size,0);
});

test('required polynomial forms distinguish equivalence from meeting the instruction',()=>{
 const expanded={version:1,variable:'x',expression:'2x^2+5x+3',mode:'expanded'};
 for(const value of ['2x^2+5x+3','3+5x+2x²','2*x^2+5*x+3'])assert.equal(algebraResponseResult(expanded,value),'correct',value);
 for(const value of ['(2x+3)(x+1)','2x^2+2x+3x+3','2x*x+5x+3','2x^2+5x+3+0x^3'])assert.equal(algebraResponseResult(expanded,value),'wrong-form',value);
 assert.equal(algebraResponseResult(expanded,'2x^2+5x-3'),'non-equivalent');
 assert.equal(algebraResponseResult(expanded,'x/x'),'unsupported');
 assert.equal(validateAlgebraCriterion({...expanded,expression:'(2x+3)(x+1)'}),null);
 assert.equal(polynomialForm('0x','x','expanded'),false);
 assert.equal(polynomialForm('0','x','expanded'),true);
 assert.equal(polynomialForm('1/2*x^2-3/4*x+1','x','expanded'),true);
 assert.equal(polynomialForm('x^2/2-3x/4+1','x','expanded'),true);
 assert.equal(polynomialForm('(1/2)x^2+(-3/4)x+1','x','expanded'),true);
 assert.equal(polynomialForm('(x+1)/2','x','expanded'),false);
 const factorised={...expanded,expression:'(2x+3)(x+1)',mode:'factorised'};
 for(const value of ['(2x+3)(x+1)','(x+1)*(2x+3)','2(x+1)(x+1.5)'])assert.equal(algebraResponseResult(factorised,value),'correct',value);
 assert.equal(algebraResponseResult(factorised,expanded.expression),'wrong-form');
 assert.equal(validateAlgebraCriterion({...factorised,expression:'x(x^2-1)'}),null);
 assert.equal(validateAlgebraCriterion({...factorised,expression:'x^2+1'}),null);
 assert.equal(algebraResponseResult({...factorised,expression:'(x-1)^2'},'(x-1)(x-1)'),'correct');
 assert.equal(algebraResponseResult({...factorised,expression:'x(x+1)(x-1)'},'x(x^2-1)'),'wrong-form');
 assert.equal(algebraResponseResult({...factorised,expression:'x(x+1)'},'(x+1)(x)'),'correct');
});
test('wrong-form evidence drives a distinct guarded repair intent',()=>{
 const s=fixture();s.flashcardDecks[0].cards=[{id:'c',...buildStructuredCard({...fields,algebraMode:'expanded'}).card}];
 const q=recallQuestion(readStudyDecks(s).decks[0].cards[0],'d'),now=Date.now();
 s.flashcardDecks[0].aiQuiz.questions=[q];
 assert.equal(q.learningIntentV1.reason,'algebra-form-check');
 assert.equal(scoreStoredQuestion(q,{kind:'text',value:'(2x+3)(x+1)'},s).algebraResult,'wrong-form');
 assert.equal(readCardFields(s.flashcardDecks[0].cards[0]).algebraMode,'expanded');
 const row=i=>({id:'h'+i,questionId:q.id,sessionId:'s'+i,at:now-(4-i*2)*DAY,score:0,type:'short',dimension:'application',sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,'matching',true,'s'+i),learningAlgebraResultV1:{version:1,result:'wrong-form'}});
 s.flashcardLearning.reviewHistory=[row(0),row(1)];
 assert.equal(readAlgebraRepairs(s,['d'],now).get(JSON.stringify(['d','c'])),'wrong-form');
 assert.equal(prepareAdaptiveGeneration(s,['d'],'mixed',now,true).guidedIntents[0].intent.reason,'algebra-form-repair');
 const changed=structuredClone(s);delete changed.flashcardDecks[0].cards[0].data.algebraRecallV1.mode;
 assert.equal(studyQuestion(q,changed),null);
 assert.equal(readAlgebraRepairs(changed,['d'],now).size,0);
});
