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
 assert.deepEqual(fieldsForFile(questions[0]).map(f=>f.page),['pdf-1','pdf-2']);
 assert.equal((await PDFDocument.load(await questions[0].arrayBuffer())).getPageCount(),2);
});

test('missing schemes never produce a partial worksheet',async t=>{
 const pdf=await PDFDocument.create();pdf.addPage().drawText('Question');
 t.mock.method(globalThis,'fetch',async url=>url.endsWith('scheme.pdf')?new Response(null,{status:404}):new Response(await pdf.save()));
 await assert.rejects(worksheet(entries,new AbortController().signal,()=>{}),/Cannot load/);
});

import {attachFields,sourceFields,placeFields,fieldsForFile} from '../preview/src/features/papers/source-fields.ts';
import {scanPaperAnswerFields} from '../preview/src/features/papers/paper-field-detection.ts';
import index from '../preview/src/features/papers/source-fields.json' with {type:'json'};

test('source layout is bounded, file-specific and usable before any canvas is visible',async()=>{
 for(const id of Object.keys(index)){
  const fields=await sourceFields(id);
  for(const field of fields){
   assert.match(field.page,/^pdf-[1-9]\d*$/);
   assert.ok(field.x>=0&&field.y>=0&&field.w>0&&field.h>0&&field.x+field.w<=100.001&&field.y+field.h<=100.001,id);
  }
 }
 const field={type:'text',x:10,y:15,w:45,h:35,lh:20,page:'pdf-2'};
 const file=attachFields(new File([],'question.pdf'),[field]);
 assert.equal(fieldsForFile(new File([],'question.pdf')),undefined);
 const result=await scanPaperAnswerFields({kind:'paper',generated:true},[1,2],new AbortController().signal,undefined,file);
 assert.deepEqual(result.fields,[field]);
 assert.deepEqual(result.scanned,[1,2]);
 assert.deepEqual(placeFields([field],2,5,40,142,400,200),[
  {...field,page:'pdf-5',x:8000/595,y:53000/842,w:18000/595,h:7000/842}
 ]);
});

test('a failed download stops the others and reports no further progress',async t=>{
 const rows=Array.from({length:8},(_,i)=>({...entries[0],id:String(i).repeat(24)}));
 const pdf=await PDFDocument.create();pdf.addPage().drawText('page');const bytes=await pdf.save();
 const late=[];
 t.mock.method(globalThis,'fetch',(url,{signal})=>{
  if(url.includes(rows[0].id))return Promise.resolve(new Response(null,{status:404}));
  return new Promise((resolve,reject)=>{
   late.push({signal,finish:()=>resolve(new Response(bytes))});
   signal.addEventListener('abort',()=>reject(signal.reason));
  });
 });
 let reports=0;
 await assert.rejects(worksheet(rows,new AbortController().signal,()=>reports++),/Cannot load/);
 assert.ok(late.length>0);
 assert.ok(late.every(job=>job.signal.aborted));
 for(const job of late)job.finish();
 await new Promise(resolve=>setTimeout(resolve,20));
 assert.equal(reports,0);
});

test('saved answers get a new identity only when the page layout changed',async t=>{
 const known=Object.entries(index).find(([,rows])=>rows.length)[0];
 t.mock.method(globalThis,'fetch',async()=>{const pdf=await PDFDocument.create();pdf.addPage([595,842]).drawText('page');return new Response(await pdf.save());});
 const signal=new AbortController().signal;
 assert.equal((await worksheet(entries,signal,()=>{})).layout,'worksheet-v2');
 assert.equal((await worksheet([{...entries[0],id:known}],signal,()=>{})).layout,'worksheet-v3:1');
});

test('a question with printed answer areas gets no extra writing box, and one failed download is retried',async t=>{
 const known=Object.entries(index).find(([,rows])=>rows.length)[0];
 let attempts=0;
 t.mock.method(globalThis,'fetch',async url=>{
  if(url.endsWith('question.pdf')&&!attempts++)return new Response(null,{status:503});
  const pdf=await PDFDocument.create();pdf.addPage([595,842]).drawText('page');
  return new Response(await pdf.save());
 });
 const {questions}=await worksheet([{...entries[0],id:known}],new AbortController().signal,()=>{});
 const expected=(await sourceFields(known)).filter(f=>f.page==='pdf-1').length;
 assert.equal(fieldsForFile(questions[0]).length,expected);
 assert.equal(attempts,2);
});

test('a file the CDN refuses is fetched from the same revision on GitHub',async t=>{
 const hosts=[];
 t.mock.method(globalThis,'fetch',async url=>{
  hosts.push(new URL(url).hostname);
  if(url.includes('jsdelivr'))return new Response(null,{status:403});
  assert.match(url,/\/5b02d6c3b9dd1aca4aca76f1a0b0e1bd57e7111b\/questions-v1\/aa\/a{24}\/question\.pdf$/);
  return new Response('%PDF-1.7');
 });
 await snippet(entries[0],false,new AbortController().signal);
 assert.deepEqual(hosts,['cdn.jsdelivr.net','raw.githubusercontent.com']);
});

import {snippet} from '../preview/src/features/papers/topic-data.ts';

test('filters only offer choices that the earlier filters can match',()=>{
 const rows=[{cycle:'lc',subject:'mathematics'},{cycle:'lc',subject:'irish'},{cycle:'jc',subject:'irish'}];
 const pool=(filters,key)=>filterPool(rows,filters,key).map(r=>r.cycle+' '+r.subject);
 assert.deepEqual(pool({cycle:'jc',subject:''},'subject'),['jc irish']);
 assert.deepEqual(pool({cycle:'lc',subject:'irish'},'topic'),['lc irish']);
 assert.deepEqual(pool({cycle:'jc',subject:'irish'},'cycle').length,3);
});
import {filterPool} from '../preview/src/features/papers/topic-data.ts';

test('a link or subject page opens on its own subject and topic, or says there are none',()=>{
 const row=(cycle,subject,chapters,topics=Object.keys(chapters))=>({cycle,subject,chapters,topics});
 const rows=[row('lc','mathematics',{Algebra:''}),row('lc','economics',{Markets:'Elasticity'}),row('jc','irish',{Reading:''},['Section A'])];
 const open=(subject,topic,cycle='lc')=>openingFilters(rows,cycle,subject,topic);
 assert.equal(open('maths','Algebra').filters.subject,'mathematics');
 assert.deepEqual([open('economics','Elasticity').filters.topic,open('economics','Elasticity').filters.detail],['Markets','Elasticity']);
 assert.equal(open('maths','Markets').filters.topic,'');
 assert.equal(open('irish-t1','Section A','jc').filters.topic,'Reading');
 assert.deepEqual([open('geography','Algebra').missing,open('geography','Algebra').filters.topic],['geography','']);
 assert.deepEqual([open('maths','Algebra','jc').filters.subject,open('maths','','jc').missing],['','mathematics']);
 assert.equal(open('','').missing,'');
});
import {openingFilters} from '../preview/src/features/papers/topic-data.ts';

import {fullPaperUrl,materialNote} from '../preview/src/features/papers/topic-data.ts';
import chapters from '../preview/src/features/papers/chapters.json' with {type:'json'};
import corrections from '../scripts/exam-crops/topic-corrections.json' with {type:'json'};
test('hand-checked topic labels are the ones shown',()=>{
 for(const [id,labels] of Object.entries(corrections))assert.deepEqual(chapters[id],labels,id);
});
test('a question links to its page in the full paper and says when something is missing',()=>{
 const row={id:'a'.repeat(24),cycle:'lc',subject:'spanish',key:'Q2A',paper:'lc/spanish/2025/paper-higher-level.pdf',questionPages:[14,15]};
 assert.equal(fullPaperUrl(row),'https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/lc/spanish/2025/paper-higher-level.pdf#page=14');
 assert.ok(!fullPaperUrl({...row,questionPages:undefined}).includes('#'));
 assert.match(materialNote(row),/separate sheet/);
 assert.equal(materialNote({...row,key:'Q2E'}),'');
 assert.equal(materialNote({...row,cycle:'jc'}),'');
});
