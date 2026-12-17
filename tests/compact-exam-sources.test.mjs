import test from 'node:test';
import assert from 'node:assert/strict';
import {examPageText,extractExamSourceText,compactExamSources,loadCompactExamSources,prepareCompactExamSources,compactDocumentLimit,compactSourceLimit} from '../preview/src/features/papers/compact-exam-sources.ts';
const labels=['Primary question paper','Primary marking scheme','Second question paper','Second marking scheme','Official course specification'];
const bytes=new TextEncoder().encode('%PDF-1.4\nreference fixture');
const base64=Buffer.from(bytes).toString('base64');
const sources=labels.map(label=>({label,data:base64}));
const signal=new AbortController().signal;
const sentence='Candidates should explain the relationship between the demand for goods and the available income. Marks are allocated for accurate explanations, relevant examples and correct reasoning.';
function fakePdf(pages,counters){
 return async data=>{
  assert.deepEqual(data,bytes);
  counters.open++;
  return {numPages:pages.length,getPage:async n=>({getTextContent:async()=>({items:pages[n-1]}),cleanup:()=>counters.clean++}),destroy:async()=>{counters.destroy++;}};
 };
}
test('compact page extraction preserves Unicode, meaningful line breaks and readable source content',()=>{
 assert.equal(examPageText([{str:'Price  (€)',hasEOL:true},{str:'Q = 5'},{str:'P = 10',hasEOL:true},{str:'x² − y'},{foo:'ignored'}]),'Price (€)\nQ = 5 P = 10\nx² − y');
});
test('all five original sources and page boundaries survive local extraction without AI requests',async()=>{
 const counters={open:0,clean:0,destroy:0};
 const data=await compactExamSources(sources,signal,()=>{},fakePdf([[{str:sentence}],[{str:'Distinct final page: '+sentence}]],counters));
 assert.deepEqual(data.map(x=>x.label),labels);
 assert.ok(data.every(x=>x.data.startsWith('[Source page 1 of 2]\n')&&x.data.includes('[Source page 2 of 2]')&&x.data.includes('Distinct final page: ')));
 assert.deepEqual(counters,{open:5,clean:10,destroy:5});
});
test('unreadable and oversized sources fail before generation rather than being silently truncated',async()=>{
 const counters={open:0,clean:0,destroy:0};
 await assert.rejects(extractExamSourceText(sources[0],signal,fakePdf([[]],counters)),/insufficient readable text/);
 assert.equal(counters.destroy,1);
 await assert.rejects(extractExamSourceText(sources[0],signal,fakePdf([[{str:'x'.repeat(compactDocumentLimit+1)}]],counters)),/compact text limit/);
 assert.equal(counters.destroy,2);
 await assert.rejects(compactExamSources(sources,signal,()=>{},fakePdf([[{str:'x'.repeat(Math.floor(compactSourceLimit/5))}]],counters)),/five source texts exceed/);
 assert.equal(counters.destroy,2+sources.length);
});
test('compact loader selects two matching years and the full specification using the existing source matcher',async t=>{
 const doc=(year,kind)=>({id:'jc/science/'+year+'/'+kind+'.pdf',cycle:'jc',subjectId:'science',subjectName:'Science',year,label:'Common Level Written'+(kind==='scheme'?' Marking Scheme':''),language:'English',kind,level:'common',bytes:100});
 const paper=doc(2026,'paper'),docs=[paper,doc(2026,'scheme'),doc(2025,'paper'),doc(2025,'scheme'),doc(2024,'paper'),doc(2024,'scheme')];
 const fetched=[];
 t.mock.method(globalThis,'fetch',async url=>{fetched.push(String(url));return new Response(bytes);});
 const counters={open:0,clean:0,destroy:0};
 const result=await loadCompactExamSources({paper,docs,signal,loadCurriculum:async()=>bytes,call:async()=>{throw Error('No AI call during extraction');},progress:()=>{}},fakePdf([[{str:sentence}]],counters));
 assert.deepEqual(JSON.parse(result.identity).referenceYears,[2026,2025]);
 assert.deepEqual(result.sources.map(x=>x.label),labels);
 assert.equal(counters.open,5);assert.equal(counters.destroy,5);assert.equal(fetched.length,4);
 assert.ok(fetched.every(url=>!url.includes('/2024/')));
 assert.ok(result.sources.every(x=>x.data.includes(sentence)));
});

test('oversize or unreadable text switches to the identical complete PDFs before any provider request',async()=>{
 const counters={open:0,clean:0,destroy:0},messages=[];
 const fallback=await prepareCompactExamSources(sources,signal,m=>messages.push(m),fakePdf([[{str:'x'.repeat(compactDocumentLimit+1)}]],counters));
 assert.equal(fallback.compact,false);assert.deepEqual(fallback.sources,sources);
 assert.match(fallback.reason,/compact text limit/);assert.ok(messages.some(m=>m.includes('complete original PDFs')));
 assert.equal(counters.destroy,1);
 const small=await prepareCompactExamSources(sources,signal,()=>{},fakePdf([[{str:sentence}]],counters));
 assert.equal(small.compact,true);assert.ok(small.sources.every(s=>s.data.includes(sentence)));
});
