import test from 'node:test';
import assert from 'node:assert/strict';
import {splitOneShotExam,composeOneShotText,generateOneShotExam} from '../preview/src/features/papers/one-shot-exam.ts';
import {createAiPaperCloud} from '../preview/src/features/papers/generated-exam-cloud.ts';

const response='=== QUESTION PAPER ===\n# Economics\n## Question 1\nExplain scarcity. [10 marks]\n[ANSWER LINES: 5]\n[PAGE BREAK]\n## Question 2\nExplain opportunity cost.\n=== MARKING SCHEME ===\n# Economics marking scheme\nAward ten marks for a correct explanation.\n=== END ===';
test('one-shot documents split without a JSON or marks contract',()=>{
 const split=splitOneShotExam(response);
 assert.match(split.paper,/Explain scarcity/);
 assert.doesNotMatch(split.paper,/Award ten marks/);
 assert.match(split.scheme,/Award ten marks/);
 assert.equal(split.ended,true);
 assert.equal(splitOneShotExam('# Practice exam\nQuestion 1\n# Marking scheme\nAnswer 1').ended,false);
 assert.throws(()=>splitOneShotExam('Only the question paper'),/separate marking scheme/);
});
test('one-shot composition preserves diagram whitespace and answer lines, wraps and paginates locally',()=>{
 const measure=(b,t)=>t.length*b.size*.6;
 const pages=composeOneShotText(splitOneShotExam(response).paper,measure);
 assert.equal(pages.length,2);
 assert.equal(pages[0].blocks.filter(b=>b.type==='line').length,5);
 const diagram=composeOneShotText('\x60\x60\x60text\n  A   B\n    C\n\x60\x60\x60',measure);
 assert.ok(diagram[0].blocks.some(b=>b.type==='text'&&b.text==='  A   B'));
 const long=composeOneShotText('Long stimulus '.repeat(4000),measure);
 assert.ok(long.length>1);
 assert.ok(long.every(p=>p.blocks.every(b=>b.type!=='text'||b.y+b.height<=p.height)));
});
test('one-shot generation attaches three complete PDFs, calls the provider once and saves two PDF blobs',async t=>{
 const doc=(year,kind)=>({id:'jc/science/'+year+'/'+kind+'.pdf',cycle:'jc',subjectId:'science',subjectName:'Science',year,label:'Common Level Written'+(kind==='scheme'?' Marking Scheme':''),language:'English',kind,level:'common',bytes:100});
 const paper=doc(2026,'paper'),docs=[paper,doc(2026,'scheme'),doc(2025,'paper'),doc(2025,'scheme')],pdf=new TextEncoder().encode('%PDF-1.4\nreference fixture');
 t.mock.method(globalThis,'fetch',async()=>new Response(pdf));
 const previous=globalThis.document;globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({measureText:t=>({width:t.length*6})})})};
 const calls=[];
 try{
  const result=await generateOneShotExam({paper,docs,signal:new AbortController().signal,loadCurriculum:async()=>pdf,progress:()=>{},call:async body=>{calls.push(body);return response;}});
  assert.equal(calls.length,1);assert.equal(calls[0].format,'one-shot-v1');assert.equal(calls[0].stage,'generate');
  assert.deepEqual(calls[0].sources.map(s=>s.label),['Primary question paper','Primary marking scheme','Official course specification']);
  assert.ok(calls[0].sources.every(s=>s.data.startsWith('JVBERi0')));
  assert.ok(Buffer.from(await result.paperPdf.arrayBuffer()).toString('ascii').startsWith('%PDF-1.4'));
  assert.ok(Buffer.from(await result.schemePdf.arrayBuffer()).toString('ascii').startsWith('%PDF-1.4'));
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
test('one-shot provider terminal failure does not submit an alternative model',async()=>{
 let count=0;
 const cloud=createAiPaperCloud({functions:{invoke:async()=>({data:{status:'failed',error:'provider failed',retryable:true},error:null})}},{getSnapshot:()=>({status:'account',accountId:'one-shot-owner'})},'one-shot-owner');
 await assert.rejects(cloud.generateWhole({format:'one-shot-v1',stage:'generate',identity:'test',sources:[]},new AbortController().signal,()=>count++),/provider failed/);
 assert.equal(count,1);
});
test('one-shot provider uses text output and binds output mode to the signed polling ticket',async()=>{
 const {readFile}=await import('node:fs/promises');
 const code=await readFile(new URL('../supabase/functions/whole-exam-background/index.ts',import.meta.url),'utf8');
 assert.match(code,/oneShot\?\{\}:\{response_format:/);
 assert.match(code,/outputReply\(await res\.json\(\),job\.oneShot\)/);
 assert.match(code,/issueTicket\(result\.id,user\.id,service,oneShot\)/);
 assert.match(code,/if\(oneShot\)return reply\(\{status:'completed',result:output\}\)/);
});
