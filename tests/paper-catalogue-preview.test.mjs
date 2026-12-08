import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readPaperCatalogue,schemeCandidates,documentUrl,archiveRoot} from '../preview/src/features/papers/paper-catalogue.ts';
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
