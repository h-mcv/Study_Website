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

test('scheme range is independently validated and preserved in indexed batches',()=>{
 const j={...paper,id:'jc/maths/2025/paper-higher-level-ev.pdf',cycle:'jc',subjectId:'maths',subjectName:'Mathematics'};
 const s={...scheme,id:'jc/maths/2025/sec-marking-schemes/JC003ALP000EV.pdf',cycle:'jc',subjectId:'maths',subjectName:'Mathematics'};
 const [draft]=prepareIndexedBatch(['jc-maths-2025-h-q7'],[j,s],[],['maths']);
 const reviewed={...draft,reviewed:true,source:{...draft.source,row:{...draft.source.row,prompt:'Reviewed complete question'}}};
 const result=reviewedIndexedBatch([reviewed],'source',[],[]);
 assert.equal(result[0].archive.schemeEndPage,16);
 assert.equal(reviewedIndexedBatch([{...reviewed,source:{...reviewed.source,archive:{...reviewed.source.archive,schemeEndPage:undefined}}}],'source',[],[]),null);
 for(const end of [13,14,20,1001,15.5])assert.equal(archiveSelection(j,s,14,14,16,end),null);
 assert.equal(archiveSelection(j,s,14,14,16,19).schemeEndPage,19);
 assert.equal(archiveSelection(j,s,14,14,16,undefined).schemeEndPage,undefined);
});
