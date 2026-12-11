import assert from 'node:assert/strict';
import test from 'node:test';
import {pageQuestionHeadings,combineArchiveHeadings,scanArchiveHeadings} from '../preview/src/features/learning/archive-heading-scan.ts';
const paper={id:'jc/maths/2025/paper.pdf',cycle:'jc',subjectId:'maths',subjectName:'Mathematics',year:2025,label:'Higher Level',language:'english-version',kind:'paper',level:'higher',bytes:1};
const scheme={...paper,id:'jc/maths/2025/scheme.pdf',kind:'scheme',label:'Higher Level Marking Scheme'};
test('only explicit heading lines are recognised; incidental references and incomplete text are not inferred',()=>{
 assert.deepEqual(pageQuestionHeadings('Question 2 (Suggested maximum time: 10 minutes)\nUse question 3 above.\nQuesƟon 4\nQuestion 5 continues on the next page.',7,'paper'),[{number:2,page:7},{number:4,page:7}]);
 assert.deepEqual(pageQuestionHeadings('Q2 Model Solution – 15 marks Marking Notes\n2(a) (i)\nQ3 Model Solution – 20 marks\nAnswer to question 7.',8,'scheme'),[{number:2,page:8,marks:15},{number:3,page:8,marks:20}]);
 assert.deepEqual(pageQuestionHeadings('Question 0\nQuestion 41\nQuestion 1',0,'paper'),[]);
 assert.deepEqual(pageQuestionHeadings('Question 1\n'+'x'.repeat(28000),1,'paper'),[]);
});
test('repeated or inconsistent headings remain ambiguous; missing scheme marks are never guessed',()=>{
 const p=[{number:1,page:3},{number:2,page:4},{number:2,page:5},{number:3,page:6}];
 const s=[{number:1,page:6,marks:10},{number:2,page:7,marks:15},{number:2,page:8,marks:20},{number:4,page:9,marks:30}];
 assert.deepEqual(combineArchiveHeadings(p,s),[
  {reference:'Question 1',paperStarts:[3],schemeStarts:[6],marks:10},
  {reference:'Question 2',paperStarts:[4,5],schemeStarts:[7,8]},
  {reference:'Question 3',paperStarts:[6],schemeStarts:[]}
 ]);
});
test('scan opens each selected document once, cleans up pages and rejects incompatible or oversized pairs',async()=>{
 const opened=[],cleaned=[],destroyed=[];
 const open=async(doc)=>{opened.push(doc.id);return {numPages:2,getPage:async n=>({getTextContent:async()=>({items:[{str:doc.kind==='paper'?'Question '+n:'Q'+n+' Model Solution – 10 marks',hasEOL:true}]}),cleanup:()=>cleaned.push(doc.id+':'+n)}),destroy:async()=>destroyed.push(doc.id)};};
 const result=await scanArchiveHeadings(paper,scheme,new AbortController().signal,open);
 assert.deepEqual(opened,[paper.id,scheme.id]);assert.equal(cleaned.length,4);assert.deepEqual(destroyed,opened);
 assert.equal(result.candidates.length,2);assert.equal(result.candidates[0].marks,10);
 await assert.rejects(scanArchiveHeadings(paper,{...scheme,subjectId:'physics'},new AbortController().signal,open),/compatible/);
 let released=false;
 await assert.rejects(scanArchiveHeadings(paper,scheme,new AbortController().signal,async()=>({numPages:61,destroy:async()=>{released=true;}})),/60 pages/);
 assert.equal(released,true);
 const controller=new AbortController();let cancelledCleanup=0;
 await assert.rejects(scanArchiveHeadings(paper,scheme,controller.signal,async()=>({numPages:2,getPage:async()=>({getTextContent:async()=>{controller.abort();return {items:[]};},cleanup:()=>cancelledCleanup++}),destroy:async()=>{}})),/cancelled/);
 assert.equal(cancelledCleanup,1);
});
