import test from 'node:test';
import assert from 'node:assert/strict';
import {splitOneShotExam,composeOneShotText,generateOneShotExam,renderOneShotResponse} from '../preview/src/features/papers/one-shot-exam.ts';
import {createAiPaperCloud} from '../preview/src/features/papers/generated-exam-cloud.ts';
import {readOneShotDraft,saveOneShotDraft,discardOneShotDraft} from '../preview/src/features/papers/one-shot-draft-store.ts';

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
test('one-shot generation attaches three matching paper and scheme pairs plus the specification and calls the provider once',async t=>{
 const doc=(year,kind)=>({id:'jc/science/'+year+'/'+kind+'.pdf',cycle:'jc',subjectId:'science',subjectName:'Science',year,label:'Common Level Written'+(kind==='scheme'?' Marking Scheme':''),language:'English',kind,level:'common',bytes:100});
 const paper=doc(2026,'paper'),docs=[paper,doc(2026,'scheme'),doc(2025,'paper'),doc(2025,'scheme'),doc(2024,'paper'),doc(2024,'scheme')],pdf=new TextEncoder().encode('%PDF-1.4\nreference fixture');
 t.mock.method(globalThis,'fetch',async()=>new Response(pdf));
 const previous=globalThis.document;globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({measureText:t=>({width:t.length*6})})})};
 const calls=[];
 try{
  const result=await generateOneShotExam({paper,docs,signal:new AbortController().signal,loadCurriculum:async()=>pdf,progress:()=>{},call:async body=>{calls.push(body);return response;}});
  assert.equal(calls.length,1);assert.equal(calls[0].format,'one-shot-quality-v3');assert.equal(calls[0].stage,'generate');
  assert.deepEqual(calls[0].sources.map(s=>s.label),['Primary question paper','Primary marking scheme','Second question paper','Second marking scheme','Third question paper','Third marking scheme','Official course specification']);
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

test('provider result is captured before its polling receipt is released',async t=>{
 const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),storage=new Map();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
 const original=setTimeout;t.mock.method(globalThis,'setTimeout',(fn,ms,...args)=>original(fn,ms===8000?0:ms,...args));
 const stages=[];
 const cloud=createAiPaperCloud({functions:{invoke:async(_name,{body})=>{stages.push(body.stage);return {data:body.stage==='generate'?{status:'pending',ticket:'test-ticket'}:{status:'completed',result:response},error:null};}}},{getSnapshot:()=>({status:'account',accountId:'capture-test'})},'capture-test');
 const body={format:'one-shot-v1',stage:'generate',identity:'test',sources:[]};
 try{
  await assert.rejects(cloud.generateWhole(body,new AbortController().signal,undefined,undefined,async raw=>{assert.equal(raw,response);assert.equal(storage.size,1);throw Error('Storage interrupted');}),/Storage interrupted/);
  assert.equal(storage.size,1);
  const completed=await cloud.generateWhole(body,new AbortController().signal,undefined,undefined,async raw=>{assert.equal(raw,response);assert.equal(storage.size,1);});
  assert.equal(completed,response);assert.equal(storage.size,0);assert.deepEqual(stages,['generate','poll','poll']);
 }finally{if(prior)Object.defineProperty(globalThis,'localStorage',prior);else delete globalThis.localStorage;}
});
test('failed conversion retains the raw text and a later attempt does not call Gemini again',async()=>{
 const scope='draft-test',paper={id:'lc/economics/2026/paper.pdf'};
 await saveOneShotDraft(scope,paper.id,'Question paper only: Explain scarcity.');
 const input={paper,scope,docs:[],signal:new AbortController().signal,loadCurriculum:async()=>{throw Error('must not fetch references');},progress:()=>{},call:async()=>{throw Error('must not call provider');}};
 try{
  await assert.rejects(generateOneShotExam(input),/original AI response has been retained/);
  assert.equal((await readOneShotDraft(scope,paper.id)).raw,'Question paper only: Explain scarcity.');
  assert.equal(await readOneShotDraft('different-account',paper.id),null);
  await saveOneShotDraft(scope,paper.id,response);
  const previous=globalThis.document;globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({measureText:t=>({width:t.length*6})})})};
  try{const pair=await generateOneShotExam(input);assert.ok(pair.paperPdf.size>0&&pair.schemePdf.size>0);await pair.complete();assert.equal(await readOneShotDraft(scope,paper.id),null);}
  finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
 }finally{await discardOneShotDraft(scope,paper.id);}
});
test('explicit separators take priority over ordinary headings inside the paper',()=>{
 const split=splitOneShotExam('=== QUESTION PAPER ===\n# Question paper\n## Marking scheme\nRefer to the separate document.\n=== MARKING SCHEME ===\nAnswer 1.\n=== END ===');
 assert.match(split.paper,/Refer to the separate/);assert.equal(split.scheme,'Answer 1.');
});

test('only an explicit final completion marker ends the scheme; ordinary End headings preserve all content',()=>{
 const split=splitOneShotExam('=== QUESTION PAPER ===\nQuestion\n=== MARKING SCHEME ===\nAnswer 1\n# End\nAdditional accepted responses\n=== END ===');
 assert.match(split.scheme,/Additional accepted responses/);assert.equal(split.ended,true);
 const noMarker=splitOneShotExam('=== QUESTION PAPER ===\nQuestion\n=== MARKING SCHEME ===\nAnswer\nEnd\nMore guidance');
 assert.match(noMarker.scheme,/More guidance/);assert.equal(noMarker.ended,false);
});
test('partial provider output is recoverable text, not a publishable exam',async()=>{
 await assert.rejects(renderOneShotResponse('=== PROVIDER INCOMPLETE ===\n'+response,new AbortController().signal),/generation limit/);
});

test('balanced generator submits exactly two reference pairs and preserves the full specification',async t=>{
 const doc=(year,kind)=>({id:'jc/science/'+year+'/'+kind+'.pdf',cycle:'jc',subjectId:'science',subjectName:'Science',year,label:'Common Level Written'+(kind==='scheme'?' Marking Scheme':''),language:'English',kind,level:'common',bytes:100});
 const paper=doc(2026,'paper'),docs=[paper,doc(2026,'scheme'),doc(2025,'paper'),doc(2025,'scheme'),doc(2024,'paper'),doc(2024,'scheme')],pdf=new TextEncoder().encode('%PDF-1.4\\nreference fixture');
 t.mock.method(globalThis,'fetch',async()=>new Response(pdf));
 const previous=globalThis.document;globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({measureText:t=>({width:t.length*6})})})};
 const calls=[];
 try{
  const result=await generateOneShotExam({paper,docs,balanced:true,signal:new AbortController().signal,loadCurriculum:async()=>pdf,progress:()=>{},call:async body=>{calls.push(body);return response;}});
  assert.equal(calls.length,1);assert.equal(calls[0].format,'one-shot-balanced-v4');
  assert.deepEqual(calls[0].sources.map(s=>s.label),['Primary question paper','Primary marking scheme','Second question paper','Second marking scheme','Official course specification']);
  assert.ok(result.paperPdf.size>0&&result.schemePdf.size>0);
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
test('balanced quota failure does not resubmit or switch models',async()=>{
 let count=0;
 const cloud=createAiPaperCloud({functions:{invoke:async()=>({data:{status:'failed',error:'quota exhausted',retryable:true},error:null})}},{getSnapshot:()=>({status:'account',accountId:'balanced-test'})},'balanced-test');
 await assert.rejects(cloud.generateWhole({format:'one-shot-balanced-v4',stage:'generate',identity:'test',sources:[]},new AbortController().signal,()=>count++),/quota exhausted/);
 assert.equal(count,1);
});

test('compact mode backs off after a throttled status check without sending another generation request',async t=>{
 const original=setTimeout,delays=[],stages=[],messages=[];
 t.mock.method(globalThis,'setTimeout',(fn,ms,...args)=>{
  if(ms===60000||ms===120000){delays.push(ms);return original(fn,0,...args);}
  return original(fn,ms,...args);
 });
 let polls=0;
 const cloud=createAiPaperCloud({functions:{invoke:async(_name,{body})=>{
  stages.push(body.stage);
  if(body.stage==='generate')return {data:{status:'pending',ticket:'compact-test-ticket'},error:null};
  polls++;
  return polls===1?{data:{status:'pending',pollAfterMs:120000,notice:'Provider status checks are temporarily limited.'},error:null}:{data:{status:'completed',result:response},error:null};
 }}},{getSnapshot:()=>({status:'account',accountId:'compact-poll-test'})},'compact-poll-test');
 const result=await cloud.generateWhole({format:'one-shot-compact-v5',stage:'generate',identity:'test',sources:[]},new AbortController().signal,undefined,m=>messages.push(m));
 assert.equal(result,response);
 assert.deepEqual(stages,['generate','poll','poll']);
 assert.deepEqual(delays,[60000,120000]);
 assert.ok(messages.some(m=>m.includes('temporarily limited')));
});
test('compact generation quota failure never automatically resubmits',async()=>{
 let count=0;
 const cloud=createAiPaperCloud({functions:{invoke:async()=>({data:{status:'failed',error:'quota exhausted',retryable:true},error:null})}},{getSnapshot:()=>({status:'account',accountId:'compact-quota-test'})},'compact-quota-test');
 await assert.rejects(cloud.generateWhole({format:'one-shot-compact-v5',stage:'generate',identity:'test',sources:[]},new AbortController().signal,()=>count++),/quota exhausted/);
 assert.equal(count,1);
});
