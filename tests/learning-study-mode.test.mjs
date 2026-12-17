import {decodeChapterOutline} from '../preview/src/features/learning/chapter-outline.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {coverageAllowsDeck,suggestDeckSection,readClassCoverage,deckCoverageStamp,embeddedDeckAllowed} from '../preview/src/features/learning/class-coverage.ts';
import {readReviewSummary} from '../preview/src/features/flashcards/review-summary.ts';
import {studyActivityCandidates,chooseStudyActivity,studyActivityPresentation,coveredSectionForActivity} from '../preview/src/features/learning/study-activities.ts';
import {practicePresentation,independentAttempt,escalateAssistance,preferredAnswerMode,readSavedPractice} from '../preview/src/features/learning/saved-practice.ts';
import {createStudyMode,advanceStudyMode,observeStudyMode,resolveGuidedNextTask} from '../preview/src/features/planner/study-mode.ts';
const date='2026-12-10',now=Date.now();
const q={id:'q',question:'Define velocity',answer:'Rate of change of displacement',type:'definition',dimension:'recall',dueAt:now-60000,sourceRefs:[{deckId:'d',cardId:'c'}]};
const fixture=()=>({settings:{},subjects:[{id:'p',name:'Physics',active:true},{id:'m',name:'Maths',active:true}],tasks:[{id:'hw',subjectId:'m',type:'homework',title:'Worksheet',due:date,minutes:20,done:false}],events:[{id:'e',name:'Supervised study',type:'study',studyKind:'supervised',date,slots:[{id:'s',start:'16:00',end:'17:00',days:[]}]}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',cards:[{id:'c',front:'Define velocity',back:'Rate of change of displacement'}],aiQuiz:{questions:[q]}}]});
const write=(state,command)=>{const r=applyPlannerCommand(state,command,date);assert.ok(r.snapshot,r.error);return r.snapshot;};
const addChapter={kind:'add-learning-chapter',subjectId:'p',book:'Physics',edition:'2025 edition',title:'Motion',sections:['Speed','Velocity','Acceleration']};
function scopeFixture(){
 let state=write(fixture(),addChapter);
 const c=readClassCoverage(state).chapters[0];
 state=write(state,{kind:'set-learning-section',chapterId:c.id,sectionId:c.sections[0].id,status:'covered'});
 state=write(state,{kind:'set-learning-section',chapterId:c.id,sectionId:c.sections[1].id,status:'in-progress'});
 return {state,chapter:c};
}
test('chapter selection never marks all sections covered, and deck edits invalidate confirmed scope',()=>{
 let {state,chapter}=scopeFixture();
 const stamp=deckCoverageStamp(state.flashcardDecks[0]);
 assert.equal(coverageAllowsDeck(readClassCoverage(state),'p','d',stamp),false);
 state=write(state,{kind:'link-learning-deck',deckId:'d',chapterId:chapter.id,sectionIds:[chapter.sections[0].id,chapter.sections[1].id]});
 assert.equal(coverageAllowsDeck(readClassCoverage(state),'p','d',stamp),false);
 state=write(state,{kind:'set-learning-section',chapterId:chapter.id,sectionId:chapter.sections[1].id,status:'covered'});
 assert.equal(coverageAllowsDeck(readClassCoverage(state),'p','d',stamp),true);
 const edited=structuredClone(state);edited.flashcardDecks[0].cards[0].back='New material';
 assert.equal(coverageAllowsDeck(readClassCoverage(edited),'p','d',deckCoverageStamp(edited.flashcardDecks[0])),false);
 assert.ok(applyPlannerCommand(state,{...addChapter,sections:['Same','same']},date).error);
});
test('adaptive activities protect homework and never automatically select unconfirmed decks or unseen chapter sections',()=>{
 let {state,chapter}=scopeFixture();
 const activities=()=>studyActivityCandidates(readPlannerData(state),readReviewSummary(state,now),{date});
 let rows=activities();
 assert.equal(chooseStudyActivity(rows,60,new Set()).taskId,'hw');
 assert.ok(rows.some(a=>a.kind==='flashcard-create'&&a.sectionId===chapter.sections[1].id));
 assert.ok(!rows.some(a=>a.sectionId===chapter.sections[2].id));
 assert.ok(!rows.some(a=>a.kind==='chapter-review'&&a.sectionId===chapter.sections[1].id));
 assert.ok(!rows.some(a=>a.kind==='flashcard-review'));
 state=write(state,{kind:'link-learning-deck',deckId:'d',chapterId:chapter.id,sectionIds:[chapter.sections[0].id]});
 rows=activities();
 assert.ok(rows.some(a=>a.kind==='flashcard-review'));
 assert.ok(!rows.some(a=>a.kind==='flashcard-create'&&a.sectionId===chapter.sections[0].id));
 assert.equal(chooseStudyActivity(rows,4,new Set()),null);
 assert.notEqual(chooseStudyActivity(rows,30,new Set(['task:hw'])).id,'task:hw');
});
test('existing automatic study plan uses shared activity identities and preserves homework until explicitly completed',()=>{
 const {state,chapter}=scopeFixture();
 const next=write(state,{kind:'generate-study-plan',date});
 const items=next.studyPlans[date].blocks[0].items;
 assert.equal(items[0].taskId,'hw');assert.equal(items[0].learningActivityId,'task:hw');
 assert.ok(items.some(i=>i.learningActivityId==='create:'+chapter.sections[1].id));
 assert.ok(!items.some(i=>i.learningActivityId?.includes(chapter.sections[2].id)));
 assert.ok(items.reduce((n,i)=>n+i.minutes,0)<=60);
 assert.equal(next.tasks[0].done,false);
 assert.equal(state.studyPlans,undefined);
});
test('saved correction is withheld until submission and assistance cannot be downgraded',()=>{
 const item={id:'old',subjectId:'p',prompt:'Calculate the velocity',correction:'Use displacement over time',topic:'Kinematics',priorCount:3};
 assert.deepEqual(practicePresentation(item,false),{prompt:item.prompt});
 assert.equal(practicePresentation(item,true).correction,item.correction);
 assert.equal(escalateAssistance('structural','none'),'structural');
 assert.equal(independentAttempt({assistance:'cue',firstAttempt:true,submittedBeforeFeedback:true,marking:'verified'}),false);
 assert.equal(independentAttempt({assistance:'none',firstAttempt:true,submittedBeforeFeedback:true,marking:'self'}),false);
 assert.equal(independentAttempt({assistance:'none',firstAttempt:true,submittedBeforeFeedback:true,marking:'estimated'}),true);
});
test('adaptive timer supports skipping without recording a completed task, continuing without a forced break, and exact end time',()=>{
 let s=createStudyMode('session',0,30,[],true,true);
 s=advanceStudyMode(s,'skip-task',10000);assert.equal(s.phase,'deciding');assert.equal(s.completedTasks,0);
 s=advanceStudyMode(s,'next-task',12000);assert.equal(s.phase,'task');
 s=advanceStudyMode(s,'finish-task',60000);assert.equal(s.completedTasks,1);
 s=advanceStudyMode(s,'next-task',61000);assert.equal(s.phase,'task');
 s=advanceStudyMode(s,'tick',2000000);assert.equal(s.observedAt,1800000);assert.equal(s.phase,'review');
});

test('embedded review guard rechecks current chapter coverage and changed deck contents',()=>{
 let {state,chapter}=scopeFixture();
 state=write(state,{kind:'link-learning-deck',deckId:'d',chapterId:chapter.id,sectionIds:[chapter.sections[0].id]});
 assert.equal(embeddedDeckAllowed(state,'d','p'),true);
 assert.equal(embeddedDeckAllowed(state,'d','m'),false);
 const edited=structuredClone(state);edited.flashcardDecks[0].cards[0].back='Changed content';
 assert.equal(embeddedDeckAllowed(edited,'d','p'),false);
 const split=write(state,{kind:'split-learning-section',chapterId:chapter.id,sectionId:chapter.sections[0].id,sections:['Part A','Part B']});
 assert.equal(embeddedDeckAllowed(split,'d','p'),false);
});
test('AI chapter outlines require exact source support, unique headings and remain only suggestions',()=>{
 const source='Motion: speed and velocity. Acceleration and motion graphs.';
 const rows=[{title:'Speed and velocity',sourcePhrase:'speed and velocity'},{title:'Acceleration',sourcePhrase:'Acceleration'}];
 assert.deepEqual(decodeChapterOutline({sections:rows},source),rows);
 assert.equal(decodeChapterOutline({sections:[...rows,{title:'Relativity',sourcePhrase:'Relativity'}]},source),undefined);
 assert.equal(decodeChapterOutline({sections:[rows[0],rows[0]]},source),undefined);
});

test('unseen playable bank questions enter Study Mode only when deck coverage is confirmed',()=>{
 let {state,chapter}=scopeFixture();
 state=structuredClone(state);delete state.flashcardDecks[0].aiQuiz.questions[0].dueAt;
 const rows=()=>studyActivityCandidates(readPlannerData(state),readReviewSummary(state,now),{date});
 assert.equal(readReviewSummary(state,now).decks[0].readyUnseen,1);
 assert.ok(!rows().some(a=>a.kind==='flashcard-review'));
 state=write(state,{kind:'link-learning-deck',deckId:'d',chapterId:chapter.id,sectionIds:[chapter.sections[0].id]});
 assert.ok(rows().some(a=>a.kind==='flashcard-review'));
 state=structuredClone(state);state.flashcardDecks[0].aiQuiz.questions[0].dueAt='damaged';
 assert.equal(readReviewSummary(state,now).decks[0].readyUnseen,0);
 assert.ok(!rows().some(a=>a.kind==='flashcard-review'));
});
test('prefer substantive practice when comparable, not at the expense of much higher-priority work',()=>{
 const base={subjectId:'p',title:'Activity',minutes:15,minimum:5,priority:90,essential:false,reason:'Test',instructions:'Test'};
 const flash={...base,id:'deck:1',kind:'flashcard-review'};
 const long={...base,id:'exercise',kind:'chapter-review',priority:30};
 const due={...base,id:'hw',kind:'homework',essential:true};
 assert.equal(chooseStudyActivity([flash,long],30,new Set(),flash).id,'deck:1');
 assert.equal(chooseStudyActivity([flash,{...long,priority:80}],30,new Set(),flash).id,'exercise');
 assert.equal(chooseStudyActivity([flash,long,due],30,new Set(),flash).id,'hw');
 assert.equal(chooseStudyActivity([flash],30,new Set(),flash).id,'deck:1');
 assert.equal(chooseStudyActivity([flash,{...long,minimum:40}],30,new Set(),flash).id,'deck:1');
});

test('covered-section practice requires exact current subject, chapter and fully covered section',()=>{
 let {state,chapter}=scopeFixture();
 const first=chapter.sections[0].id,second=chapter.sections[1].id;
 const scope=()=>readClassCoverage(state);
 assert.equal(coveredSectionForActivity(scope(),'p',chapter.id,first).section.title,'Speed');
 assert.equal(coveredSectionForActivity(scope(),'m',chapter.id,first),undefined);
 assert.equal(coveredSectionForActivity(scope(),'p',chapter.id,second),undefined);
 assert.equal(coveredSectionForActivity(null,'p',chapter.id,first),undefined);
 assert.equal(coveredSectionForActivity(scope(),'p',undefined,first),undefined);
 assert.equal(coveredSectionForActivity(scope(),'p',chapter.id,chapter.sections[2].id),undefined);
 assert.ok(studyActivityCandidates(readPlannerData(state),readReviewSummary(state,now),{date}).some(a=>a.kind==='chapter-review'&&a.sectionId===first&&a.instructions.includes('recall from memory')));
 state=write(state,{kind:'set-learning-section',chapterId:chapter.id,sectionId:first,status:'in-progress'});
 assert.equal(coveredSectionForActivity(scope(),'p',chapter.id,first),undefined);
 assert.ok(!studyActivityCandidates(readPlannerData(state),readReviewSummary(state,now),{date}).some(a=>a.kind==='chapter-review'&&a.sectionId===first));
});

test('urgent homework deadlines take precedence over variety and other preferences',()=>{
 const base={subjectId:'p',title:'Activity',minutes:15,minimum:5,priority:100,essential:true,reason:'Test',instructions:'Test',kind:'homework'};
 const tomorrow={...base,id:'a',dueDate:'2026-12-11',subjectId:'m',priority:130};
 const today={...base,id:'b',dueDate:date};
 const overdue={...base,id:'c',dueDate:'2026-12-09',priority:90};
 const previous={kind:'homework',subjectId:'p'};
 assert.equal(chooseStudyActivity([tomorrow,today,overdue],30,new Set(),previous).id,'c');
 assert.equal(chooseStudyActivity([tomorrow,today,overdue],30,new Set(['c']),previous).id,'b');
});

test('classroom tests become preparation activities without being completed as homework',()=>{
 const state=fixture();
 state.tasks.push(
  {id:'test1',subjectId:'p',title:'Kinematics test',type:'test',due:'2026-12-12',minutes:60,done:false},
  {id:'test2',subjectId:'p',title:'Later test',type:'test',due:'2026-12-30',done:false},
  {id:'test3',subjectId:'p',title:'Earlier test',type:'test',due:'2026-12-09',done:false},
  {id:'test4',subjectId:'p',title:'Finished test',type:'test',due:'2026-12-12',done:true}
 );
 const activities=studyActivityCandidates(readPlannerData(state),undefined,{date});
 const prep=activities.find(a=>a.id==='assessment-task:test1');
 assert.equal(prep.kind,'exam-prep');assert.equal(prep.minutes,25);assert.equal(prep.taskId,undefined);
 assert.ok(!activities.some(a=>['test2','test3','test4'].some(id=>a.id.includes(id))));
 assert.equal(chooseStudyActivity(activities,30,new Set()).taskId,'hw');
});

test('guided session exhaustion ends the timer without inventing focused minutes',()=>{
 const start=createStudyMode('session',0,30,[],false,true);
 const finished=advanceStudyMode(start,'finish-task',60000);
 const ended=resolveGuidedNextTask(finished,180000,false);
 assert.equal(ended.phase,'review');assert.equal(ended.taskMs,60000);
 assert.equal(ended.completedTasks,1);assert.equal(ended.observedAt,180000);
 const resumed=resolveGuidedNextTask(finished,180000,true);
 assert.equal(resumed.phase,'task');assert.equal(resumed.taskMs,60000);
 const breakSession=advanceStudyMode(finished,'take-break',120000);
 const afterBreak=resolveGuidedNextTask(breakSession,420000,false);
 assert.equal(afterBreak.phase,'review');assert.equal(afterBreak.breakMs,300000);assert.equal(afterBreak.taskMs,60000);
 assert.deepEqual(resolveGuidedNextTask(createStudyMode('manual',0,30),60000,false),createStudyMode('manual',0,30));
});
test('existing deck scope suggestions use unique exact titles and reviewed tags, and stale confirmation cannot relink a changed deck',()=>{
 const {state,chapter}=scopeFixture();
 const coverage=readClassCoverage(state),id=chapter.sections[0].id;
 assert.equal(suggestDeckSection(coverage,'p','speed').sectionId,id);
 assert.equal(suggestDeckSection(coverage,'m','speed'),null);
 assert.equal(suggestDeckSection(coverage,'p','Speed and acceleration'),null);
 assert.equal(suggestDeckSection(coverage,'p','Velocity').status,'in-progress');
 const tagged=structuredClone(coverage);tagged.chapters[0].sections[0].topicTags=['Rate of motion'];
 assert.equal(suggestDeckSection(tagged,'p','rate-of-motion').sectionId,id);
 tagged.chapters[0].sections[1].topicTags=['Rate of motion'];
 assert.equal(suggestDeckSection(tagged,'p','rate-of-motion'),null);
 const stamp=deckCoverageStamp(state.flashcardDecks[0]);
 const command={kind:'link-learning-deck',deckId:'d',chapterId:chapter.id,sectionIds:[id],expectedStamp:stamp};
 const linked=write(state,command);
 assert.equal(coverageAllowsDeck(readClassCoverage(linked),'p','d',stamp),true);
 const edited=structuredClone(state);edited.flashcardDecks[0].cards[0].back='Changed content';
 assert.ok(applyPlannerCommand(edited,command,date).error);
 assert.equal(readClassCoverage(edited).links.length,0);
});


test('guided sequencing protects subject continuity within a bounded priority margin, without blocking urgent work',()=>{
 const base={subjectId:'p',title:'Activity',minutes:15,minimum:10,priority:70,essential:false,reason:'Test',instructions:'Test'};
 const prior={kind:'chapter-review',subjectId:'p'};
 const same={...base,id:'same',kind:'chapter-review'},other={...base,id:'other',subjectId:'m',kind:'chapter-review',priority:74};
 assert.equal(chooseStudyActivity([same,other],30,new Set(),prior).id,'same');
 assert.equal(chooseStudyActivity([same,{...other,priority:78}],30,new Set(),prior).id,'other');
 assert.equal(chooseStudyActivity([same,{...other,essential:true,kind:'homework'}],30,new Set(),prior).id,'other');
 assert.equal(chooseStudyActivity([same,other],30,new Set(['same']),prior).id,'other');
 const short=chooseStudyActivity([same],10,new Set());
 assert.equal(short.timingLimited,true);
 assert.equal(chooseStudyActivity([same],20,new Set()).timingLimited,undefined);
});
test('written repair deferral and follow-up do not suppress a different assessment modality',()=>{
 const base={subjectId:'p',title:'Activity',minutes:15,minimum:10,priority:70,essential:false,reason:'Test',instructions:'Test'};
 const support={...base,id:'support',kind:'chapter-review',sectionId:'s',priority:65,practiceMethods:[{id:'worked-example',supported:true,minimum:10}]};
 const written={...base,id:'written',kind:'material-question',materialScopeKey:'["s"]'};
 const objective={...written,id:'objective',nonWrittenAssessment:true,priority:71};
 assert.equal(chooseStudyActivity([support,written],30,new Set()).id,'support');
 assert.equal(chooseStudyActivity([support,written,objective],30,new Set()).id,'objective');
 assert.doesNotMatch(chooseStudyActivity([objective],30,new Set(),{kind:'chapter-review',subjectId:'p',sectionId:'s',completedMethod:'worked-example'}).reason,/Independent follow-up/);
});
test('student-facing assessment presentation never reveals internal repair or method-selection hints',()=>{
 const base={id:'q',kind:'material-question',subjectId:'p',title:'Independent practice',minutes:15,minimum:15,priority:80,essential:false,reason:'Use the quadratic method after weak factorisation',instructions:'Choose the quadratic method'};
 const p=studyActivityPresentation(base);
 assert.equal(p.detail,null);assert.doesNotMatch(p.prompt,/quadratic|factorisation/);
 const chapter=studyActivityPresentation({...base,kind:'chapter-review'});
 assert.equal(chapter.detail,base.reason);
});


test('a timed guided answer remains on screen at expiry but no overtime is counted',()=>{
 const s=createStudyMode('answer',0,10,[],false,true);
 const held=observeStudyMode(s,700000,true);
 assert.equal(held.phase,'task');assert.equal(held.observedAt,600000);
 assert.equal(observeStudyMode(held,900000,true),held);
 const finished=advanceStudyMode(held,'finish-task',900000);
 assert.equal(finished.phase,'review');assert.equal(finished.taskMs,600000);assert.equal(finished.completedTasks,1);
 const skipped=advanceStudyMode(held,'skip-task',900000);
 assert.equal(skipped.phase,'review');assert.equal(skipped.taskMs,600000);assert.equal(skipped.completedTasks,0);
 assert.equal(observeStudyMode(s,700000,false).phase,'review');
 assert.equal(observeStudyMode(createStudyMode('manual',0,10),700000,true).phase,'review');
 const deciding=advanceStudyMode(s,'finish-task',300000);
 assert.equal(observeStudyMode(deciding,700000,true).phase,'review');
});

 test('manual breaks resume the same activity without counting break minutes as focus',()=>{
 let s=createStudyMode('pause',0,30,[],false,true);
 s=advanceStudyMode(s,'take-break',60000);assert.equal(s.phase,'break');assert.equal(s.taskMs,60000);assert.equal(s.completedTasks,0);assert.equal(s.pausedTaskMs,60000);
 s=advanceStudyMode(s,'next-task',180000);assert.equal(s.phase,'task');assert.equal(s.breakMs,120000);assert.equal(s.pausedTaskMs,60000);
 s=advanceStudyMode(s,'take-break',240000);assert.equal(s.pausedTaskMs,120000);
 s=advanceStudyMode(s,'next-task',300000);s=advanceStudyMode(s,'finish-task',360000);
 assert.equal(s.taskMs,180000);assert.equal(s.breakMs,180000);assert.equal(s.completedTasks,1);assert.equal(s.pausedTaskMs,undefined);
 });

test('saved questions choose paper for calculations and drawings and typed input for writing',()=>{
 assert.equal(preferredAnswerMode('Calculate the velocity','Physics'),'paper');
 assert.equal(preferredAnswerMode('Draw a labelled diagram','Biology'),'paper');
 assert.equal(preferredAnswerMode('Discuss the economic effects of inflation','Economics'),'online');
 assert.equal(preferredAnswerMode('Explain how to calculate speed','Physics'),'online');
 assert.equal(preferredAnswerMode('Describe the trend in the graph','Economics'),'online');
 assert.equal(preferredAnswerMode('Define a prime number','Maths'),'online');
});
test('saved smart question provenance is retained only for an available matching source',()=>{
 const state=fixture();
 state.examPrep={mistakes:[{id:'m1',subject:'p',prompt:q.question,answer:q.answer,topic:'Motion',count:1,resolved:false,source:'flashcard',smartQuestionId:'q'}]};
 const items=readSavedPractice(state);
 assert.equal(items[0].smartQuestionId,'q');
 assert.equal(items[0].smartDeckId,'d');
 assert.equal(items[0].answerMode,'online');
 const paper=structuredClone(state);paper.examPrep.mistakes[0].source='paper';delete paper.examPrep.mistakes[0].smartQuestionId;
 assert.equal(readSavedPractice(paper)[0].smartQuestionId,undefined);
 const removed=structuredClone(state);removed.flashcardDecks=[];
 assert.equal(readSavedPractice(removed)[0].smartQuestionId,undefined);
});
