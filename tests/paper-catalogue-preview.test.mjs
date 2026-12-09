import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readPaperCatalogue,schemeCandidates,matchingScheme,documentUrl,archiveRoot} from '../preview/src/features/papers/paper-catalogue.ts';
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

test('scheme matching separates Paper One and Paper Two without guessing a generic combined scheme',()=>{
 const paperOne={...base,label:'Paper One / Higher Level'};
 const paperTwo={...base,label:'Paper Two / Higher Level',file:'lc/maths/2025/paper-two.pdf'};
 const generic={...base,label:'Marking Scheme - Higher Level',file:'lc/maths/2025/scheme.pdf'};
 const schemeOne={...generic,label:'Marking Scheme - Higher Level, Paper 1',file:'lc/maths/2025/scheme-one.pdf'};
 const schemeTwo={...generic,label:'Marking Scheme - Higher Level, Paper 2',file:'lc/maths/2025/scheme-two.pdf'};
 const docs=readPaperCatalogue([paperOne,paperTwo,generic,schemeOne,schemeTwo],'lc').documents;
 const one=docs.find(doc=>doc.id===paperOne.file),two=docs.find(doc=>doc.id===paperTwo.file);
 assert.equal(matchingScheme(one,docs).id,schemeOne.file);
 assert.equal(matchingScheme(two,docs).id,schemeTwo.file);
 assert.ok(!schemeCandidates(one,docs).some(doc=>doc.id===schemeTwo.file));
 assert.equal(matchingScheme(one,docs.filter(doc=>doc.id!==schemeOne.file)),null);
 const explicit=readPaperCatalogue([{...paperOne,markingSchemeFile:generic.file},generic,schemeOne],'lc').documents;
 assert.equal(matchingScheme(explicit.find(doc=>doc.kind==='paper'),explicit).id,generic.file);
});
