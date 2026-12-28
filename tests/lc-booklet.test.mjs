import test from 'node:test';
import assert from 'node:assert/strict';
import {bookletTotal,lcBooklet,checkBookletIds,languageReferences,repeatsSection} from '../preview/src/features/papers/lc-booklet.ts';
import {examNotation} from '../preview/src/features/papers/exam-notation.ts';

const paper={cycle:'lc',kind:'paper',year:2026,subjectId:'maths',language:'english-version',level:'higher',label:'Paper One'};
test('LC booklet counts offered questions separately from assessed marks and rejects gaps',()=>{
 const b=lcBooklet(paper);
 assert.equal(bookletTotal(b),300);
 const ids=Array.from({length:10},(_,i)=>i+1);
 checkBookletIds(b,ids,false);
 assert.throws(()=>checkBookletIds(b,[1,...ids.slice(0,9)],true),/Marking scheme/);
 assert.throws(()=>checkBookletIds(b,ids.slice(1),false),/Question paper/);
 for(const change of [{year:2023},{generated:true},{cycle:'jc'},{language:'irish-version'},{level:'ordinary'}])assert.equal(lcBooklet({...paper,...change}),undefined);
 const foundation=lcBooklet({...paper,level:'foundation',label:'Foundation Level'});
 assert.equal(bookletTotal(foundation),300);
 assert.deepEqual(foundation.groups.map(g=>g[1]),[8,3]);
});
test('scheme-only practice requires distinct compatible years and preserves language boundaries',()=>{
 const scheme=year=>({...paper,year,kind:'scheme',subjectId:'polish',id:'lc/polish/'+year+'/sec-marking-schemes/LC123ALP000EV.pdf'});
 const refs=languageReferences([scheme(2025),scheme(2025),scheme(2024),{...scheme(2026),generated:true},{...scheme(2026),cycle:'jc'}],'polish');
 assert.deepEqual(refs.map(d=>d.year),[2025,2024]);
 assert.equal(bookletTotal(lcBooklet(refs[0])),180);
 assert.equal(lcBooklet({...refs[0],subjectId:'history'}),undefined);
});
test('common maths notation prints as unicode without treating dollar prices as formulas',()=>{
 assert.equal(examNotation('$\\pi \\times 2$'),'π × 2');
 assert.equal(examNotation('$12 and $15'),'$12 and $15');
});

test('Technology practice sends one reference pair even when an earlier year exists',async t=>{
 const doc=(year,kind,file)=>({id:'lc/technology/'+year+'/'+file,cycle:'lc',subjectId:'technology',subjectName:'Technology',year,label:'Higher Level'+(kind==='scheme'?' Marking Scheme':''),language:'english-version',kind,level:'higher',bytes:100});
 const docs=[2026,2025].flatMap(year=>[doc(year,'paper','paper-official-lc065alp014ev.pdf'),doc(year,'scheme','sec-marking-schemes/LC065ALP000EV.pdf'),doc(year,'paper','paper-official-lc065alp039ev.pdf')]);
 t.mock.method(globalThis,'fetch',async()=>new Response('%PDF-1.4\nreference'));
 const pdf=new TextEncoder().encode('%PDF-1.4\nspecification');
 const {sources,identity}=await loadWholeExamSources({paper:docs[0],docs,signal:new AbortController().signal,loadCurriculum:async()=>pdf,progress:()=>{},call:async()=>{}},2,async source=>source);
 assert.deepEqual(sources.map(s=>s.label),['Primary question paper','Primary marking scheme','Official course specification']);
 assert.deepEqual(JSON.parse(identity).referenceYears,[2026]);
});

import {loadWholeExamSources} from '../preview/src/features/papers/whole-exam-generator.ts';

test('a section heading the reply already wrote is not printed a second time',()=>{
 for(const [heading,title] of [['Section A · Today’s world','A · Today’s world'],['SECTION 1 (120 marks)','1 · Financial accounting'],['Section B : Production Écrite Obligatoire (60 points)','B · Production écrite obligatoire'],['Cuid II · An Cheapadóireacht (100 marc)','II · An Cheapadóireacht'],['Part one · Short answers','Part one · Short answers']])
  assert.equal(repeatsSection(heading,title),true,heading);
 for(const [heading,title] of [['Section A (100 marks)','B · Extended questions'],['Part 1: People in Business','1 · Short questions'],['Curriculum Evidence Appendix','A'],['(a) System Architecture','A · Short questions'],['Section Aims','A'],['','Translation']])
  assert.equal(repeatsSection(heading,title),false,heading);
});
