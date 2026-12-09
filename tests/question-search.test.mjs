import test from 'node:test';
import assert from 'node:assert/strict';
import {pageMatch,pageExcerpt,addPracticePage,practiceList} from '../preview/src/features/papers/question-search.ts';
import {scanQuestions} from '../preview/src/features/papers/pdf-question-search.ts';
const paper={id:'lc/maths/2026/paper.pdf',cycle:'lc',kind:'paper',subjectId:'maths',subjectName:'Maths',year:2026,label:'Paper 1 Higher Level',language:'english',level:'higher',bytes:1000};
test('question matching normalises accents and spacing without substring false positives',()=>{
 assert.equal(pageMatch('Calculate the rate of change.','rate of change','phrase'),true);
 assert.equal(pageMatch('Révise les verbes.','revise','phrase'),true);
 assert.equal(pageMatch('Differentiate the function.','differentiate function','words'),true);
 assert.equal(pageMatch('Integral','integrate','words'),false);
 assert.equal(pageMatch('rate of change','change rate','phrase'),false);
 assert.equal(pageMatch('text',' ','phrase'),false);
 assert.ok(pageExcerpt('A '.repeat(400)+'target '+ 'B '.repeat(400),'target').length<=182);
});
test('practice list retains exact source links and rejects duplicates and unknown papers',()=>{
 const hit={file:paper.id,page:2,snippet:'Find the gradient.'};
 const added=addPracticePage([],hit,[paper]);
 assert.equal(addPracticePage(added,hit,[paper]).length,1);
 assert.equal(addPracticePage(added,{...hit,file:'https://untrusted.test/'},[paper]).length,1);
 assert.match(practiceList(added,[paper]),/paper\.pdf#page=2/);
});
test('bounded scanning reports full, unreadable and unavailable documents separately',async()=>{
 const failed={...paper,id:'lc/maths/2025/failed.pdf'};
 let destroyed=0,cleaned=0;
 const result=await scanQuestions([paper,failed],'rate of change','phrase',new AbortController().signal,()=>{},async doc=>{
  if(doc===failed)throw Error('not available');
  return {numPages:3,async getPage(page){return {async getTextContent(){return {items:page===1?[{str:'rate of'},{str:'change'}]:page===2?[]:[{str:'unrelated'}]};},cleanup(){cleaned++;}};},async destroy(){destroyed++;}};
 });
 assert.deepEqual(result.hits.map(hit=>[hit.file,hit.page]),[[paper.id,1]]);
 assert.equal(result.scanned,1);assert.equal(result.failed,1);assert.equal(result.emptyPages,1);assert.equal(destroyed,1);assert.equal(cleaned,3);
 await assert.rejects(scanQuestions([paper,paper],'rate','phrase',new AbortController().signal,()=>{}));
});

test('print plan preserves page order and bounds source PDFs',async()=>{
 const {printPlan}=await import('../preview/src/features/papers/practice-print.ts');
 const another={...paper,id:'lc/maths/2025/paper.pdf',year:2025};
 const hits=[{file:another.id,page:3,snippet:''},{file:paper.id,page:1,snippet:''},{file:another.id,page:2,snippet:''}];
 assert.deepEqual(printPlan(hits,[paper,another]).map(row=>[row.paper.id,row.hit.page]),hits.map(hit=>[hit.file,hit.page]));
 assert.throws(()=>printPlan([hits[0],hits[0]],[paper,another]));
 assert.throws(()=>printPlan([{...hits[0],page:0}],[paper,another]));
 assert.throws(()=>printPlan(hits,[paper]));
 assert.throws(()=>printPlan(hits,[paper,{...another,bytes:33*1024*1024}]));
 assert.throws(()=>printPlan([], [paper]));
});

test('native answer box resizing and deletion retain other records and original metadata',async()=>{
 const {createPaperDraft,appendPaperAnswer,resizePaperAnswer,removePaperAnswer,requestedAnswerPage}=await import('../preview/src/features/papers/paper-workspace.ts');
 let draft=appendPaperAnswer(createPaperDraft(3,1),'pdf-2','text',2);
 draft=appendPaperAnswer(draft,'pdf-1','checkbox',3);
 const [first,second]=draft.data.boxes;
 draft={...draft,data:{...draft.data,boxes:[{...first,customMetadata:'keep'},second]}};
 const resized=resizePaperAnswer(draft,first.id,50,4);
 assert.equal(resized.data.boxes[0].w,50);
 assert.equal(resized.data.boxes[0].customMetadata,'keep');
 assert.deepEqual(resized.data.boxes[1],second);
 assert.throws(()=>resizePaperAnswer(draft,first.id,95,4));
 assert.throws(()=>resizePaperAnswer(draft,second.id,20,4));
 assert.throws(()=>removePaperAnswer(draft,'missing',4));
 assert.deepEqual(removePaperAnswer(resized,first.id,5).data.boxes,[second]);
 assert.equal(requestedAnswerPage(draft,2),'pdf-2');
 assert.equal(requestedAnswerPage(draft,99),'pdf-1');
 assert.equal(requestedAnswerPage(draft),'pdf-1');
});
