import assert from 'node:assert/strict';
import test from 'node:test';
import {archiveSubjectKeys,archiveSubjectCompatible} from '../preview/src/features/learning/archive-subject-scope.ts';
import {indexedSectionSuggestions} from '../preview/src/features/learning/indexed-section-suggestions.ts';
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
