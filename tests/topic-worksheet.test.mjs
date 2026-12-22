import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument} from 'pdf-lib';
import {worksheet} from '../preview/src/features/papers/worksheet.ts';
const entries=['a','b'].map(id=>({id:id.repeat(24),cycle:'lc',subject:'mathematics',year:2024,key:'Q1',topics:['Algebra'],level:'higher',paper:'lc/maths/2024/paper.pdf'}));

test('worksheet includes every matched scheme after all questions and keeps solutions out of the editor',async t=>{
 const calls=[];
 t.mock.method(globalThis,'fetch',async url=>{
  calls.push(url.split('/').slice(-2).join('/'));
  const pdf=await PDFDocument.create();
  pdf.addPage([595,842]).drawText(url.endsWith('scheme.pdf')?'Scheme':'Question');
  return new Response(await pdf.save());
 });
 const {combined,questions}=await worksheet(entries,new AbortController().signal,()=>{});
 assert.deepEqual(calls,['question','scheme'].flatMap(kind=>entries.map(r=>r.id+'/'+kind+'.pdf')));
 assert.equal((await PDFDocument.load(await combined.arrayBuffer())).getPageCount(),4);
 assert.equal(questions.length,1);
 assert.equal((await PDFDocument.load(await questions[0].arrayBuffer())).getPageCount(),2);
});

test('missing schemes never produce a partial worksheet',async t=>{
 const pdf=await PDFDocument.create();pdf.addPage().drawText('Question');
 t.mock.method(globalThis,'fetch',async url=>url.endsWith('scheme.pdf')?new Response(null,{status:404}):new Response(await pdf.save()));
 await assert.rejects(worksheet(entries,new AbortController().signal,()=>{}),/Cannot load/);
});
