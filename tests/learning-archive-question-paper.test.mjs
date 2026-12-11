import assert from 'node:assert/strict';
import test from 'node:test';
import {resolveArchiveQuestionPaper} from '../preview/src/features/learning/archive-question-paper.ts';
const paper={id:'lc/physics/2025/paper.pdf',cycle:'lc',subjectId:'physics',subjectName:'Physics',year:2025,label:'Higher Level',language:'english-version',kind:'paper',level:'higher',bytes:1000};
const scheme={...paper,id:'lc/physics/2025/marking-scheme.pdf',kind:'scheme',label:'Higher Level Marking Scheme'};
const archive={paperId:paper.id,schemeId:scheme.id,paperPage:3,schemePage:7,subjectKey:'physics',paperYear:2025};
test('original question viewer resolves the reviewed paper only, never the scheme',()=>{
 assert.deepEqual(resolveArchiveQuestionPaper(archive,[paper,scheme]),{paper,page:3});
 assert.equal(resolveArchiveQuestionPaper({...archive,paperId:scheme.id,schemeId:paper.id},[paper,scheme]),null);
 assert.equal(resolveArchiveQuestionPaper({...archive,paperPage:undefined},[paper,scheme]),null);
 assert.equal(resolveArchiveQuestionPaper({...archive,paperPage:1001},[paper,scheme]),null);
 assert.equal(resolveArchiveQuestionPaper(archive,[paper]),null);
 assert.equal(resolveArchiveQuestionPaper(archive,[paper,paper,scheme]),null);
 assert.equal(resolveArchiveQuestionPaper(archive,[paper,{...scheme,level:'ordinary'}]),null);
 assert.equal(resolveArchiveQuestionPaper({...archive,paperId:'https://example.com/paper.pdf'},[paper,scheme]),null);
});
