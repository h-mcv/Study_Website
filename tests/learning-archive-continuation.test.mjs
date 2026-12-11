import assert from 'node:assert/strict';
import test from 'node:test';
import {readArchive,archiveSelection} from '../preview/src/features/learning/exam-evidence.ts';
import {resolveArchiveQuestionPaper} from '../preview/src/features/learning/archive-question-paper.ts';
import {prepareIndexedBatch,reviewedIndexedBatch} from '../preview/src/features/learning/indexed-batch.ts';
const paper={id:'lc/applied-maths/2025/paper-higher-level-ev.pdf',cycle:'lc',subjectId:'applied-maths',subjectName:'Applied Mathematics',year:2025,label:'Higher Level',language:'english-version',kind:'paper',level:'higher',bytes:1};
const scheme={...paper,id:'lc/applied-maths/2025/sec-marking-schemes/LC020ALP000EV.pdf',kind:'scheme',label:'Higher Level Marking Scheme'};
test('continuation ranges survive validated archive provenance and old single-page records are unchanged',()=>{
 const single=archiveSelection(paper,scheme,6,3);
 assert.equal(single.paperEndPage,undefined);
 const multi=archiveSelection(paper,scheme,7,6,9);
 assert.equal(multi.paperEndPage,9);
 assert.deepEqual(readArchive(multi,'applied-maths'),multi);
 assert.equal(resolveArchiveQuestionPaper(multi,[paper,scheme]).page,6);
 for(const bad of [5,6,12,1001,7.5,'9'])assert.equal(archiveSelection(paper,scheme,7,6,bad),null);
 assert.equal(archiveSelection(paper,scheme,7,undefined,9),null);
 assert.equal(archiveSelection(paper,scheme,7,6,11).paperEndPage,11);
 assert.equal(readArchive({...multi,paperEndPage:null},'applied-maths'),null);
});
test('batch review cannot silently shorten a multi-page question',()=>{
 const [draft]=prepareIndexedBatch(['lc-applied-maths-2025-h-q2'],[paper,scheme],[],['applied-maths']);
 const reviewed={...draft,reviewed:true,source:{...draft.source,row:{...draft.source.row,prompt:'Reviewed complete question'}}};
 assert.equal(reviewedIndexedBatch([reviewed],'source',[],[])[0].archive.paperEndPage,9);
 assert.equal(reviewedIndexedBatch([{...reviewed,source:{...reviewed.source,archive:{...reviewed.source.archive,paperEndPage:undefined}}}],'source',[],[]),null);
});
