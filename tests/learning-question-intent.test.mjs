import assert from 'node:assert/strict';
import test from 'node:test';
import {sourceIntentEvidence} from '../preview/src/features/learning/source-intent-evidence.ts';
import {guidedBankSelection,bankSelection} from '../preview/src/features/flashcards/adaptive-bank.ts';
import {chooseQuestionIntent,chooseQuestionTarget} from '../preview/src/features/learning/question-intent.ts';
import {prepareAdaptiveGeneration,decodeAdaptiveQuestions,applyGeneratedQuestions} from '../preview/src/features/flashcards/adaptive-generation.ts';
import {createReviewEvidence} from '../preview/src/features/learning/evidence-contract.ts';
import {rankChapterMethods} from '../preview/src/features/learning/chapter-practice-policy.ts';
import {subjectPracticeMethods} from '../preview/src/features/learning/subject-practice-methods.ts';
const now=1800000000000,DAY=86400000;
const obs=(format,score,days,session='s'+days)=>({format,score,at:now-days*DAY,weight:.1,questionId:'q'+days,reviewSessionId:session});
test('question formats follow spaced evidence and source affordances rather than random variety',()=>{
 const term={kind:'term'},graph={kind:'graph',labelCount:2,removable:true,canDraw:true};
 assert.equal(chooseQuestionIntent(term,[]).reason,'initial-retrieval');
 assert.deepEqual(chooseQuestionIntent(term,[]).types,['definition','short']);
 const weak=[obs('recall',.3,1),obs('recall',.4,4)],strong=[obs('recall',1,1),obs('recall',.9,4)];
 assert.equal(chooseQuestionIntent(term,weak).reason,'recognition-bridge');
 assert.deepEqual(chooseQuestionTarget(chooseQuestionIntent(term,weak),weak),{type:'mcq',dimension:'recall'});
 assert.deepEqual(chooseQuestionTarget(chooseQuestionIntent(term,strong),strong),{type:'short',dimension:'application'});
 assert.equal(chooseQuestionIntent(term,strong).reason,'application-probe');
 assert.equal(chooseQuestionIntent(term,[...weak,obs('mcq',1,2),obs('mcq',1,5)]).reason,'uncued-probe');
 assert.equal(chooseQuestionIntent(term,[obs('mcq',1,1),obs('mcq',1,3)]).reason,'uncued-probe');
 assert.equal(chooseQuestionIntent(term,[obs('recall',1,1,'same'),obs('recall',1,4,'same')]).reason,'initial-retrieval');
 assert.equal(chooseQuestionIntent(term,[obs('recall',1,1),obs('recall',1,1.1)]).reason,'initial-retrieval');
 assert.equal(chooseQuestionIntent(term,[...strong,obs('application',.3,2),obs('application',.4,6)]).reason,'application-repair');
 assert.equal(chooseQuestionIntent(term,[],true).reason,'repair');
 assert.deepEqual(chooseQuestionIntent(graph,[]).types,['diagram_label','diagram_identify']);
 assert.equal(chooseQuestionIntent(graph,[obs('cued',1,1),obs('cued',1,4)]).reason,'diagram-application');
 assert.ok(!chooseQuestionIntent({...graph,removable:false,labelCount:0},weak,true).types.includes('diagram_complete'));
 assert.deepEqual(chooseQuestionIntent({kind:'timeline'},[]).types,['timeline','list']);
 assert.equal(chooseQuestionTarget(chooseQuestionIntent({kind:'timeline',sequenceLength:2},[]),[]).type,'list');
 assert.equal(chooseQuestionTarget(chooseQuestionIntent({kind:'info'},[]),[]).type,'short');
 assert.equal(chooseQuestionIntent({kind:'timeline'},[obs('cued',1,1),obs('cued',1,4)]).reason,'uncued-probe');
 assert.deepEqual(chooseQuestionIntent({kind:'music',extract:true},[]).types,['short','definition']);
});
test('guided generation enforces deterministic intent constraints and records its reason; manual mode unchanged',()=>{
 const q={id:'q',question:'State speed',answer:'Distance per unit time',objective:'Speed',type:'definition',dimension:'recall',sourceRefs:[{deckId:'d',cardId:'c'}],dueAt:now-DAY};
 const snapshot={settings:{},subjects:[{id:'p',name:'Physics'}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',cards:[{id:'c',front:'State speed',back:'Distance per unit time'}],aiQuiz:{questions:[q]}}],flashcardLearning:{reviewHistory:Array.from({length:3},(_,i)=>{const id='s'+i;return {id,sessionId:id,questionId:q.id,at:now-(12-i*4)*DAY,score:1,type:q.type,dimension:q.dimension,sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,'matching',true,id)};})}};
 const guided=prepareAdaptiveGeneration(snapshot,['d'],'mixed',now,true);
 assert.equal(guided.guidedIntents[0].intent.reason,'application-probe');
 assert.deepEqual(guided.guidedIntents[0].target,{type:'short',dimension:'application'});
 const body={questions:[{objective:'Use speed',type:'short',question:'A journey covers twice the distance in the same time. What happens to speed?',answer:'It doubles',choices:[],rubric:['Doubles'],acceptedAnswers:[],rationale:'Apply the relationship.',dimension:'application',sourceKeys:['s1']}]};
 assert.ok(decodeAdaptiveQuestions(body,guided));
 const incompatible=structuredClone(body);incompatible.questions[0].type='definition';incompatible.questions[0].dimension='recall';
 assert.equal(decodeAdaptiveQuestions(incompatible,guided),undefined);
 const otherDimension=structuredClone(body);otherDimension.questions[0].dimension='understanding';
 assert.equal(decodeAdaptiveQuestions(otherDimension,guided),undefined);
 assert.ok(decodeAdaptiveQuestions(incompatible,prepareAdaptiveGeneration(snapshot,['d'],'mixed',now)));
 const result=applyGeneratedQuestions(snapshot,guided,body.questions,now);
 assert.ok(result.snapshot,result.error);
 assert.deepEqual(result.snapshot.flashcardDecks[0].aiQuiz.questions[1].learningIntentV1,{version:1,reason:'application-probe',type:'short',dimension:'application'});
});
test('chapter recommendations use repeated independent exact-section mistakes rather than unsupported diagnoses',()=>{
 const methods=subjectPracticeMethods('Physics'),date='2026-12-12';
 const at=Date.UTC(2026,11,8,12),reviewedAt=at-DAY;
 const material={id:'m',subjectId:'p',kind:'school-exam'};
 const q={id:'q',materialId:'m',sectionIds:['s'],reviewedAt,teacherMarks:null,maxMarks:10,losses:[]};
 const attempt=(i,patch={})=>({id:'a'+i,questionId:'q',sessionId:'s'+i,at:at+i*DAY,firstInSession:true,assistance:'none',feedback:{earned:3,max:10,mistakeType:'recall'},...patch});
 const input={subjectId:'p',sectionId:'s',date,materials:{materials:[material],questions:[q],attempts:[attempt(0),attempt(1)]}};
 const ranked=rankChapterMethods(methods,input);
 assert.equal(ranked.methods[0].id,'recall');assert.match(ranked.reason,/estimated recall weakness/);
 assert.equal(rankChapterMethods(methods,{...input,sectionId:'other'}).methods[0].id,'problem');
 assert.equal(rankChapterMethods(methods,{...input,materials:{...input.materials,attempts:[attempt(0),attempt(1,{assistance:'cue'})]}}).methods[0].id,'problem');
 assert.equal(rankChapterMethods(methods,{...input,lastMethod:'recall',lastMethodDate:'2026-12-10'}).methods[0].id,'problem');
 const teacher={...input,materials:{...input.materials,questions:[{...q,teacherMarks:4,losses:[{category:'forgotten',marks:6}]}],attempts:[]}};
 assert.equal(rankChapterMethods(methods,teacher).methods[0].id,'recall');
});

test('guided bank selects the locally preferred format within equal due tiers without removing other scheduled work',()=>{
 const sourceRefs=[{deckId:'d',cardId:'c'}],recall={id:'a',question:'State speed',answer:'Distance per unit time',type:'definition',dimension:'recall',sourceRefs,dueAt:now-2*DAY},application={id:'b',question:'How does speed change when distance doubles in the same time?',answer:'Doubles',type:'short',dimension:'application',sourceRefs,dueAt:now-DAY};
 const s={settings:{},subjects:[{id:'p',name:'Physics'}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',cards:[{id:'c',front:'State speed',back:'Distance per unit time'}],aiQuiz:{questions:[recall,application]}}],flashcardLearning:{reviewHistory:Array.from({length:3},(_,i)=>{const id='s'+i;return {id,sessionId:id,questionId:recall.id,at:now-(12-i*4)*DAY,score:1,type:recall.type,dimension:recall.dimension,sourceRefs,learningEvidence:createReviewEvidence(recall,'matching',true,id)};})}};
 const scope={deckIds:['d'],mode:'mixed'};
 assert.equal(sourceIntentEvidence(s,['d'],now).get(JSON.stringify(['d','c'])).observations.length,3);
 assert.equal(guidedBankSelection(s,scope,now)[0].id,'b');
 assert.deepEqual(new Set(bankSelection(s,scope,now,12,[],undefined,true).map(q=>q.id)),new Set(['a','b']));
 const future=structuredClone(s);future.flashcardDecks[0].aiQuiz.questions[1].dueAt=now+DAY;
 assert.equal(guidedBankSelection(future,scope,now)[0].id,'a');
 const weak=structuredClone(s);weak.flashcardDecks[0].aiQuiz.questions[0].struggling=true;
 assert.equal(guidedBankSelection(weak,scope,now)[0].id,'a');
});

test('guided format choice does not mistake an untried format for a learning gap',()=>{
 const term={kind:'term'};
 const typedWeak=[{...obs('recall',.3,1),type:'definition'},{...obs('recall',.4,4),type:'definition'}];
 const bridge=chooseQuestionIntent(term,typedWeak);
 assert.equal(bridge.reason,'recognition-bridge');
 assert.equal(chooseQuestionTarget(bridge,typedWeak).type,'mcq');
 const mixed=[{...obs('recall',.7,1),type:'definition'}];
 assert.equal(chooseQuestionTarget(chooseQuestionIntent(term,mixed),mixed).type,'definition');
 const rec=[...typedWeak,{...obs('mcq',1,2),type:'mcq'},{...obs('mcq',1,5),type:'mcq'}];
 assert.equal(chooseQuestionTarget(chooseQuestionIntent(term,rec),rec).type,'definition');
});
test('repeated substantial independent method errors favour instruction, then independent practice after self-check',()=>{
 const methods=subjectPracticeMethods('Physics'),date='2026-12-12';
 const at=Date.UTC(2026,11,8,12),reviewedAt=at-DAY;
 const q={id:'q',materialId:'m',sectionIds:['s'],reviewedAt,teacherMarks:null,maxMarks:10,losses:[]};
 const attempt=(i,patch={})=>({id:'a'+i,questionId:'q',sessionId:'s'+i,at:at+i*DAY,firstInSession:true,assistance:'none',feedback:{earned:3,max:10,mistakeType:'calculation'},...patch});
 const input={subjectId:'p',sectionId:'s',date,materials:{materials:[{id:'m',subjectId:'p',kind:'school-exam'}],questions:[q],attempts:[attempt(0),attempt(1)]}};
 const ranked=rankChapterMethods(methods,input);
 assert.equal(ranked.methods[0].id,'worked-example');assert.equal(ranked.methods[0].supported,true);assert.equal(ranked.repair,true);
 const next=rankChapterMethods(methods,{...input,lastMethod:'worked-example',lastMethodDate:'2026-12-10'});
 assert.equal(next.methods[0].id,'problem');assert.equal(next.repair,false);
 const assisted=rankChapterMethods(methods,{...input,materials:{...input.materials,attempts:[attempt(0),attempt(1,{assistance:'cue'})]}});
 assert.equal(assisted.methods[0].id,'problem');assert.equal(assisted.repair,false);
 assert.equal(rankChapterMethods(methods,{...input,sectionId:'other'}).methods[0].id,'problem');
});
test('guided generation uses recent intent without experimental difficulty goals, and stale evidence cannot establish current understanding',()=>{
 const q={id:'q',question:'State speed',answer:'Distance per unit time',objective:'Speed',type:'definition',dimension:'recall',sourceRefs:[{deckId:'d',cardId:'c'}],dueAt:now-DAY};
 const snapshot={settings:{},subjects:[{id:'p',name:'Physics'}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',cards:[{id:'c',front:'State speed',back:'Distance per unit time'}],aiQuiz:{questions:[q]}}],flashcardLearning:{reviewHistory:Array.from({length:3},(_,i)=>{const id='s'+i;return {id,sessionId:id,questionId:q.id,at:now-(12-i*4)*DAY,score:1,type:q.type,dimension:q.dimension,sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,'matching',true,id)};})}};
 const guided=prepareAdaptiveGeneration(snapshot,['d'],'mixed',now,true);
 assert.equal(guided.learningGoals,undefined);
 assert.equal(guided.guidedIntents[0].intent.reason,'application-probe');
 for(const row of snapshot.flashcardLearning.reviewHistory)row.at-=40*DAY;
 const stale=prepareAdaptiveGeneration(snapshot,['d'],'mixed',now,true);
 assert.equal(stale.guidedIntents[0].intent.reason,'initial-retrieval');
 assert.equal(snapshot.flashcardDecks[0].aiQuiz.questions[0].dueAt,now-DAY);
});

test('disputed or remapped material attempts cannot trigger supported instruction',()=>{
 const methods=subjectPracticeMethods('Physics'),date='2026-12-12',at=Date.UTC(2026,11,8,12),reviewedAt=at-DAY;
 const q={id:'q',materialId:'m',sectionIds:['s'],reviewedAt,teacherMarks:null,maxMarks:10,losses:[]};
 const attempt=(i,patch={})=>({id:'a'+i,questionId:'q',sessionId:'s'+i,at:at+i*DAY,firstInSession:true,assistance:'none',feedback:{earned:3,max:10,mistakeType:'calculation'},...patch});
 const rank=attempts=>rankChapterMethods(methods,{subjectId:'p',sectionId:'s',date,materials:{materials:[{id:'m',subjectId:'p',kind:'worksheet'}],questions:[q],attempts}});
 assert.equal(rank([attempt(0),attempt(1)]).methods[0].id,'worked-example');
 assert.equal(rank([attempt(0),attempt(1,{disputed:true})]).methods[0].id,'problem');
 assert.equal(rank([attempt(0),attempt(1,{scopeKey:'["other"]'})]).methods[0].id,'problem');
 assert.equal(rank([attempt(0),attempt(1),attempt(2,{assistance:'cue'})]).methods[0].id,'problem');
 assert.equal(rank([attempt(0),attempt(1,{at:at+13*3600000})]).methods[0].id,'problem');
});


test('a later successful same-day restart never substitutes for the first weaker comparable response',()=>{
 const observations=[obs('recall',1,5),obs('recall',0,2),obs('recall',1,1.99)];
 assert.equal(chooseQuestionIntent({kind:'term'},observations).reason,'initial-retrieval');
 assert.equal(chooseQuestionIntent({kind:'term'},observations.slice().reverse()).reason,'initial-retrieval');
});
