import assert from 'node:assert/strict';
import test from 'node:test';
import {archiveSubjectKeys,archiveSubjectCompatible} from '../preview/src/features/learning/archive-subject-scope.ts';
import {indexedSectionSuggestions,fullyCoveredIndexedSuggestion} from '../preview/src/features/learning/indexed-section-suggestions.ts';
const chapter=(id,subjectId,sections)=>({id,subjectId,title:id,book:'book',edition:'2025',sections});
const section=(id,title,status='covered')=>({id,title,status});
test('index suggestions stay within subject, match exact normalized section titles and retain unknown coverage',()=>{
 const coverage={version:1,links:[],chapters:[chapter('motion','p',[section('a','Coulomb’s law','unseen'),section('b','Standing waves','in-progress'),section('c','Graph analysis'),section('d','Sound waves')]),chapter('other','p',[section('e','Graph analysis','unseen')]),chapter('foreign','m',[section('f','Critical angle')])]};
 const result=indexedSectionSuggestions({topics:["Coulomb's law","Standing-waves","Graph analysis","Critical angle","Sound"]},coverage,'p');
 assert.deepEqual(result.uniqueSectionIds,['a','b']);
 assert.deepEqual(result.unmatched,['Critical angle','Sound']);
 assert.deepEqual(result.ambiguous,['Graph analysis']);
 assert.equal(result.matches[0].candidates[0].status,'unseen');
 assert.equal(result.matches[1].candidates[0].status,'in-progress');
 assert.deepEqual(result.matches[2].candidates.map(s=>s.id),['c','e']);
 assert.deepEqual(indexedSectionSuggestions({topics:['Sound']},null,'p').uniqueSectionIds,[]);
 assert.deepEqual(indexedSectionSuggestions({topics:['Sound waves']},coverage,'p').uniqueSectionIds,['d']);
 assert.equal(coverage.chapters[0].sections[0].status,'unseen');
});

test('archive taxonomy compatibility uses explicit known aliases and preserves custom subjects',()=>{
 assert.deepEqual(archiveSubjectKeys('Physics'),['physics']);
 assert.deepEqual(archiveSubjectKeys('Maths'),['maths']);
 assert.equal(archiveSubjectCompatible('maths','Physics'),false);
 assert.equal(archiveSubjectCompatible('physics','My course',{taxonomyId:'physics'}),true);
 assert.equal(archiveSubjectCompatible('history----later-modern','History'),true);
 assert.equal(archiveSubjectCompatible('history--early-modern','History'),true);
 assert.equal(archiveSubjectCompatible('mandarin-chinese','Mandarin Chinese'),true);
 assert.equal(archiveSubjectCompatible('link-modules','LCVP'),true);
 assert.equal(archiveSubjectKeys('Physics',{taxonomyId:''}),undefined);
 assert.equal(archiveSubjectKeys('Physics extension'),undefined);
});

test('reviewed topic labels are reusable suggestions, do not confer coverage, and remain ambiguous when shared',async()=>{
 const {applyClassCoverage,readClassCoverage}=await import('../preview/src/features/learning/class-coverage.ts');
 const {applyPlannerCommand}=await import('../preview/src/features/planner/planner-commands.ts');
 let state={settings:{},subjects:[{id:'p',name:'Physics',active:true},{id:'m',name:'Maths',active:true}]};
 const add=applyClassCoverage(state,{kind:'add-learning-chapter',subjectId:'p',book:'My book',edition:'2025',title:'Motion',sections:['First chapter heading','Speed']});
 state=add.snapshot;
 const c=readClassCoverage(state).chapters[0],s=c.sections[0];
 const cmd={kind:'set-learning-topic-tags',chapterId:c.id,sectionId:s.id,tags:['Linear motion','Speed'],reviewed:true};
 assert.ok(applyClassCoverage(state,{...cmd,reviewed:false}).error);
 assert.ok(applyClassCoverage(state,{...cmd,tags:['Linear motion','linear-motion']}).error);
 assert.ok(applyClassCoverage(state,{...cmd,tags:Array(21).fill('tag')}).error);
 assert.ok(applyClassCoverage(state,{...cmd,sectionId:'wrong'}).error);
 state=applyPlannerCommand(state,cmd,'2026-12-11').snapshot;
 const covered=readClassCoverage(state);
 assert.equal(covered.chapters[0].sections[0].status,'unseen');
 assert.deepEqual(covered.chapters[0].sections[0].topicTags,['Linear motion','Speed']);
 const result=indexedSectionSuggestions({topics:['Linear-motion','Speed','motion']},covered,'p');
 assert.deepEqual(result.uniqueSectionIds,[s.id]);
 assert.deepEqual(result.ambiguous,['Speed']);
 assert.deepEqual(result.unmatched,['motion']);
 assert.equal(result.matches[0].candidates[0].status,'unseen');
 assert.deepEqual(indexedSectionSuggestions({topics:['Linear motion']},covered,'m').uniqueSectionIds,[]);
 const cleared=applyClassCoverage(state,{...cmd,tags:[]}).snapshot;
 assert.equal(readClassCoverage(cleared).chapters[0].sections[0].topicTags,undefined);
 const split=applyClassCoverage(state,{kind:'split-learning-section',chapterId:c.id,sectionId:s.id,sections:['Part one','Part two']}).snapshot;
 assert.deepEqual(indexedSectionSuggestions({topics:['Linear motion']},readClassCoverage(split),'p').uniqueSectionIds,[]);
});

test('covered discovery requires every topic to have a unique covered match in the selected subject',()=>{
 const coverage={version:1,links:[],chapters:[chapter('motion','p',[{...section('a','Motion'),topicTags:['Velocity','Acceleration']},section('b','Forces'),section('c','Energy','in-progress')]),chapter('foreign','m',[section('d','Momentum')])]};
 assert.deepEqual(fullyCoveredIndexedSuggestion({topics:['Velocity','Acceleration','Forces']},coverage,'p'),['a','b']);
 assert.equal(fullyCoveredIndexedSuggestion({topics:['Velocity','Energy']},coverage,'p'),null);
 assert.equal(fullyCoveredIndexedSuggestion({topics:['Velocity','Momentum']},coverage,'p'),null);
 assert.equal(fullyCoveredIndexedSuggestion({topics:[]},coverage,'p'),null);
 const ambiguous=structuredClone(coverage);ambiguous.chapters[0].sections.push(section('x','Velocity','unseen'));
 assert.equal(fullyCoveredIndexedSuggestion({topics:['Velocity']},ambiguous,'p'),null);
});
