import assert from 'node:assert/strict';
import {test} from 'node:test';
import {browseSubjectId,readPaperCatalogue,schemeCandidates,schemeMatches,suggestedScheme,documentUrl,archiveRoot} from '../preview/src/features/papers/paper-catalogue.ts';
const base={level:'lc',subjectId:'maths',subjectName:'Mathematics',year:2025,label:'Higher Level, Paper 1',language:'english-version',file:'lc/maths/2025/paper-one.pdf',bytes:1000};
test('catalogue validates paths, separates cycles and preserves distinct paper/scheme identities',()=>{
 const scheme={...base,label:'Marking Scheme - Higher Level',file:'lc/maths/2025/sec-marking-schemes/scheme.pdf'};
 const rows=[base,scheme,{...scheme,file:'lc/maths/2025/other-scheme.pdf',language:'irish-version'},{...base,level:'jc',file:'jc/maths/2025/paper.pdf'},{...base,file:'lc/maths/2025/../secret.pdf'},{...base,file:'https://example.test/evil.pdf'},base];
 const result=readPaperCatalogue(rows,'lc');
 assert.equal(result.documents.length,3);assert.equal(result.skipped,3);
 const paper=result.documents.find(x=>x.kind==='paper');
 assert.equal(documentUrl(paper),archiveRoot+base.file);
 assert.equal(schemeCandidates(paper,result.documents).length,1);
 assert.equal(readPaperCatalogue(rows,'jc').documents.length,1);
 assert.throws(()=>readPaperCatalogue({},'lc'));
 assert.throws(()=>documentUrl({...paper,id:'lc/maths/2025/../../evil.pdf'}));
});

test('numbered schemes match written and numeric paper labels, not other papers',()=>{
 const rows=[{...base,label:'Paper One / Higher Level'},
  {...base,label:'Marking Scheme - Higher Level, Paper 1',file:'lc/maths/2025/scheme-one.pdf'},
  {...base,label:'Marking Scheme - Higher Level, Paper 2',file:'lc/maths/2025/scheme-two.pdf'},
  {...base,label:'Marking Scheme - Higher Level',file:'lc/maths/2025/scheme-both.pdf'}];
 const {documents}=readPaperCatalogue(rows,'lc');
 const paper=documents.find(d=>d.kind==='paper');
 assert.deepEqual(schemeCandidates(paper,documents).map(d=>d.id),[rows[1].file,rows[3].file]);
 assert.equal(suggestedScheme(paper,documents)?.id,rows[1].file);
 assert.equal(schemeMatches(paper,documents)[0].part,'same-component');
});
test('generic schemes, alternate editions, ambiguous duplicates and special codes remain distinct',()=>{
 const rows=[base,{...base,label:'Marking Scheme - Higher Level',file:'lc/maths/2025/scheme-both.pdf'}];
 let {documents}=readPaperCatalogue(rows,'lc');
 let paper=documents.find(d=>d.kind==='paper');
 assert.equal(suggestedScheme(paper,documents)?.id,rows[1].file);
 ({documents}=readPaperCatalogue([...rows,{...rows[1],file:'lc/maths/2025/other-scheme.pdf'}],'lc'));
 assert.equal(suggestedScheme(paper,documents),null);
 ({documents}=readPaperCatalogue([base,{...rows[1],language:'irish-version'}],'lc'));
 assert.equal(schemeCandidates(paper,documents).length,1);
 assert.equal(schemeMatches(paper,documents)[0].sameLanguage,false);
 assert.equal(suggestedScheme(paper,documents),null);
 ({documents}=readPaperCatalogue([base,{...rows[1],label:'Marking Scheme - Higher Level (SEC code 014)'}],'lc'));
 assert.equal(suggestedScheme(paper,documents),null);
});
test('component labels prevent aural or differently numbered sections from being suggested',()=>{
 const rows=[{...base,label:'Aural Paper / Higher Level'},
 {...base,label:'Marking Scheme - Higher Level, Paper 1',file:'lc/maths/2025/scheme-one.pdf'},
 {...base,label:'Marking Scheme - Higher Level',file:'lc/maths/2025/scheme-both.pdf'}];
 const {documents}=readPaperCatalogue(rows,'lc');
 const paper=documents.find(d=>d.kind==='paper');
 assert.deepEqual(schemeCandidates(paper,documents).map(d=>d.id),[rows[2].file]);
 assert.equal(schemeMatches(paper,documents)[0].part,'unnumbered');
});

test('validated explicit archive links resolve ambiguous same-edition candidates but cannot override conflicting metadata',()=>{
 const one={...base,label:'Marking Scheme - Higher Level, Paper 1',file:'lc/maths/2025/scheme-one.pdf'};
 const other={...one,file:'lc/maths/2025/scheme-other.pdf'};
 const two={...one,label:'Marking Scheme - Higher Level, Paper 2',file:'lc/maths/2025/scheme-two.pdf'};
 for(const field of [{markingSchemeFile:other.file},{markingSchemeUrl:archiveRoot+other.file}]){
  const {documents}=readPaperCatalogue([{...base,...field},one,other,two],'lc');
  const paper=documents.find(d=>d.kind==='paper');
  assert.equal(paper.schemeFile,other.file);
  assert.equal(suggestedScheme(paper,documents)?.id,other.file);
  assert.equal(schemeMatches(paper,documents)[0].explicit,true);
 }
 for(const field of [{markingSchemeFile:two.file},{markingSchemeUrl:'https://example.test/'+other.file},{markingSchemeFile:'lc/maths/2025/../scheme-other.pdf'},{markingSchemeFile:'jc/maths/2025/scheme-other.pdf'}]){
  const {documents}=readPaperCatalogue([{...base,...field},one,other,two],'lc');
  assert.equal(suggestedScheme(documents.find(d=>d.kind==='paper'),documents),null);
 }
 const {documents}=readPaperCatalogue([{...base,markingSchemeFile:other.file},one,{...other,language:'irish-version'}],'lc');
 assert.equal(suggestedScheme(documents.find(d=>d.kind==='paper'),documents)?.id,one.file);
});
test('a shared unnumbered scheme remains a manual choice when several same-edition papers exist',()=>{
 const other={...base,label:'Higher Level, Paper 2',file:'lc/maths/2025/paper-two.pdf'};
 const scheme={...base,label:'Marking Scheme - Higher Level',file:'lc/maths/2025/scheme.pdf'};
 const {documents}=readPaperCatalogue([base,other,scheme],'lc');
 const paper=documents.find(d=>d.id===base.file);
 assert.equal(schemeCandidates(paper,documents).length,1);
 assert.equal(suggestedScheme(paper,documents),null);
});

test('Mandarin Chinese browses as one subject without changing archive IDs',()=>{
 assert.equal(browseSubjectId('mandarin-chinese'),'mandarin');
 assert.equal(browseSubjectId('mandarin'),'mandarin');
 assert.equal(browseSubjectId('history----later-modern'),'history----later-modern');
});
