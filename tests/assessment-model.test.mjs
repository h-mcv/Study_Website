import test from 'node:test';
import assert from 'node:assert/strict';
import {readAssessments,applyResultCommand,applyTopicOutcomeCommand,deleteAssessment,validateResult,prepareRecordedResult} from '../preview/src/features/assessments/assessment-model.ts';
const today='2026-12-08';
const snapshot={settings:{},subjects:[{id:'m',name:'Maths'}],exams:[{id:'t',assessmentType:'test',start:'2026-12-07',end:'2026-12-07',sittings:[{subjectId:'m',topics:['a'],topicResults:{a:'right'},result:{markingType:'letter',letter:'A',percent:92,custom:'keep'}}]},{id:'u',assessmentType:'test',start:'2026-12-09',sittings:[{subjectId:'m'}]},{id:'w',assessmentType:'test',start:'2026-12-06',sittings:[{subjectId:'m'}]},{id:'e',kind:'mock',sittings:[{subjectId:'m'}]}],examTasks:[{title:'Project',subjectId:'m',milestones:[{title:'Research',done:true}]}],studyPlans:{'2026-12-07':{blocks:[{items:[{logged:false}]}]},[today]:{blocks:[{items:[{logged:true},{logged:false}]}]}}};
test('assessment grouping and coursework preserve saved evidence',()=>{const r=readAssessments(snapshot,today);assert.deepEqual(new Set(r.assessments.map(a=>a.group)),new Set(['Completed tests','Upcoming tests','Waiting for results','Exams']));assert.equal(r.coursework[0].milestones[0].done,true);});
test('result commands preserve unrelated data and invalidate only future suggestions',()=>{const result=applyResultCommand(snapshot,{examId:'t',subjectId:'m',result:{markingType:'lc',level:'H',band:1,percent:95,notes:'New'}},today);assert.ok(result.snapshot);const next=result.snapshot;assert.equal(next.exams[0].sittings[0].result.custom,'keep');assert.equal(next.exams[0].sittings[0].result.letter,undefined);assert.equal(next.exams[0].sittings[0].result.recordedDate,today);assert.deepEqual(next.exams[0].sittings[0].topicResults,{a:'right'});assert.deepEqual(next.studyPlans[today].blocks[0].items,[{logged:true}]);assert.deepEqual(next.studyPlans['2026-12-07'],snapshot.studyPlans['2026-12-07']);assert.equal(snapshot.exams[0].sittings[0].result.letter,'A');const cleared=applyResultCommand(next,{examId:'t',subjectId:'m',result:null},today);assert.equal(cleared.snapshot.exams[0].sittings[0].result,undefined);});
test('reject conflicting grades, invalid percentages, ambiguous identifiers and malformed plans',()=>{const cmd={examId:'t',subjectId:'m',result:{markingType:'lc',level:'H',band:1,percent:75,notes:''}};assert.ok(applyResultCommand(snapshot,cmd,today).error);const valid={...cmd,result:{...cmd.result,percent:null}};assert.ok(applyResultCommand({...snapshot,exams:[...snapshot.exams,snapshot.exams[0]]},valid,today).error);assert.ok(applyResultCommand({...snapshot,studyPlans:{[today]:{blocks:[{items:[{logged:'unknown'}]}]}}},valid,today).error);assert.equal(applyResultCommand(snapshot,valid,today).snapshot.exams[0].sittings[0].result.percentUnknown,true);});

test('topic outcomes follow legacy confidence rules and preserve recorded grades and topic metadata',()=>{
 const state={...snapshot,classTopics:[{id:'a',subjectId:'m',label:'Algebra',rating:'ok',custom:true}]};
 const cmd={examId:'t',subjectId:'m',topicId:'a',outcome:'wrong'};
 const wrong=applyTopicOutcomeCommand(state,cmd,today).snapshot;
 assert.equal(wrong.classTopics[0].rating,'bad');assert.equal(wrong.classTopics[0].custom,true);assert.equal(wrong.exams[0].sittings[0].topicResults.a,'wrong');
 assert.deepEqual(wrong.exams[0].sittings[0].result,state.exams[0].sittings[0].result);
 const mixed=applyTopicOutcomeCommand(wrong,{...cmd,outcome:'mixed'},today).snapshot;
 assert.equal(mixed.classTopics[0].rating,'bad');
 const correct=applyTopicOutcomeCommand(state,{...cmd,outcome:'right'},today).snapshot;
 assert.equal(correct.classTopics[0].rating,'good');assert.equal(state.classTopics[0].rating,'ok');
 assert.deepEqual(correct.studyPlans[today].blocks[0].items,[{logged:true}]);
 assert.equal(readAssessments(correct,today).assessments.find(a=>a.id==='t').sittings[0].topicOutcomes[0].outcome,'right');
 for(const candidate of [{...state,classTopics:[...state.classTopics,...state.classTopics]},{...state,classTopics:[{...state.classTopics[0],subjectId:'other'}]},{...state,exams:[{...state.exams[0],sittings:[{...state.exams[0].sittings[0],result:null}]}]}])assert.ok('error' in applyTopicOutcomeCommand(candidate,cmd,today));
 assert.ok('error' in applyTopicOutcomeCommand(state,{...cmd,topicId:'unknown'},today));
});

test('assessment removal retains other exams and logged work and removes only uniquely linked supervised blocks',()=>{
 const study={id:'linked',examPeriodId:'t',type:'study',studyKind:'supervised',skippable:false},other={id:'other',type:'study',examPeriodId:'e'};
 const state={...snapshot,events:[study,other],classTopics:[{id:'a',rating:'good'}]};
 const removed=deleteAssessment(state,'t',today).snapshot;
 assert.deepEqual(removed.exams,state.exams.slice(1));assert.deepEqual(removed.events,[other]);assert.deepEqual(removed.classTopics,state.classTopics);
 assert.deepEqual(removed.studyPlans[today].blocks[0].items,[{logged:true}]);assert.deepEqual(removed.studyPlans['2026-12-07'],state.studyPlans['2026-12-07']);
 assert.ok('error' in deleteAssessment({...state,events:[{...study,type:'class'}]},'t',today));
 assert.ok('error' in deleteAssessment({...state,events:[study,study]},'t',today));
 assert.ok('error' in deleteAssessment({...state,exams:[...state.exams,state.exams[0]]},'t',today));
 assert.ok('error' in deleteAssessment(state,'unknown',today));assert.equal(state.exams.length,4);
});

test('shared grade validation accepts fractional marks below the next grade threshold',()=>{
 const lc=(band,percent)=>({markingType:'lc',level:'H',band,percent,notes:''});
 const jc=(jcGrade,percent)=>({markingType:'jc',jcGrade,percent,notes:''});
 for(const [band,p] of [[1,100],[2,89.999],[3,79.5],[8,29.9],[8,0]])assert.equal(validateResult(lc(band,p)),null);
 for(const [band,p] of [[2,90],[3,80],[8,30],[1,100.1]])assert.ok(validateResult(lc(band,p)));
 for(const [grade,p] of [['higherMerit',84.99],['merit',69.5],['notGraded',19.99],['distinction',100]])assert.equal(validateResult(jc(grade,p)),null);
 for(const [grade,p] of [['higherMerit',85],['merit',70],['notGraded',20]])assert.ok(validateResult(jc(grade,p)));
 const old={markingType:'letter',letter:'A',custom:'preserve',notes:'Old'};
 const prepared=prepareRecordedResult(old,{...lc(2,89.5),notes:'  Note  '},today);
 assert.deepEqual(prepared.result,{markingType:'lc',level:'H',band:2,percent:89.5,notes:'Note',custom:'preserve',percentUnknown:false,recordedDate:today});
 assert.equal(old.letter,'A');
 assert.ok(prepareRecordedResult(old,lc(2,89.5),'invalid').error);
});

test('a result and its selected topic outcomes are confirmed together or rejected together',()=>{
 const state={...snapshot,classTopics:[{id:'a',subjectId:'m',label:'Algebra',rating:'ok'}]};
 const command={examId:'t',subjectId:'m',result:{markingType:'letter',letter:'B',percent:80,notes:''},topicOutcomes:[{topicId:'a',outcome:'wrong'}]};
 const saved=applyResultCommand(state,command,today);
 assert.equal(saved.snapshot.exams[0].sittings[0].result.letter,'B');
 assert.deepEqual(saved.snapshot.exams[0].sittings[0].topicResults,{a:'wrong'});
 assert.equal(saved.snapshot.classTopics[0].rating,'bad');
 const invalid={...command,topicOutcomes:[...command.topicOutcomes,{topicId:'unavailable',outcome:'right'}]};
 assert.ok('error' in applyResultCommand(state,invalid,today));
 assert.equal(state.exams[0].sittings[0].result.letter,'A');
 assert.equal(state.classTopics[0].rating,'ok');
});
