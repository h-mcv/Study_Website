import test from 'node:test';
import assert from 'node:assert/strict';
import {renderGeneratedPdf} from '../preview/src/features/papers/generated-exam-pdf.ts';
import {generatedPaperDocuments,validAiPaper} from '../preview/src/features/papers/generated-exam-store.ts';
import {validPaperIdentity,suggestedScheme,schemeMatches,documentUrl} from '../preview/src/features/papers/paper-catalogue.ts';

const source={id:'lc/maths/2026/paper.pdf',cycle:'lc',subjectId:'maths',subjectName:'Mathematics',year:2026,label:'Higher Level Paper 1',language:'English',kind:'paper',level:'higher',bytes:100};
const exam={plan:{minutes:120,total:10,instructions:'Answer every question.',sections:[{title:'Section A',instructions:'Answer question 1.',choose:1,questions:[{id:'1',marks:10,style:'Calculation'}]}]},questions:[{id:'1',topic:'Algebra',outcome:'Solve equations',stimulus:'A model is given below.',parts:[{label:'(a)',prompt:'Find the value of x.',marks:10,answer:'The answer is 42.',criteria:[{marks:10,description:'Correct result'}]}]}],sources:[],specSource:'Test fixture',sampled:false};
test('native PDF pair has a valid cross-reference table, A4 pages and real answer lines',async()=>{
 const saved=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({font:'',measureText:text=>({width:text.length*6})})})};
 try{
  for(const scheme of [false,true]){
   const blob=renderGeneratedPdf(exam,source,scheme);
   assert.equal(blob.type,'application/pdf');
   const pdf=await blob.text();
   assert.ok(pdf.startsWith('%PDF-1.4'));
   const xref=Number(/startxref\n(\d+)/.exec(pdf)[1]);
   assert.equal(pdf.slice(xref,xref+4),'xref');
   const entries=pdf.slice(xref).split('\n').slice(3).filter(line=>/^\d{10} 00000 n/.test(line));
   entries.forEach((entry,i)=>assert.ok(pdf.slice(Number(entry.slice(0,10))).startsWith((i+1)+' 0 obj')));
   assert.ok(pdf.includes('/MediaBox [0 0 595.28 841.89]'));
   assert.ok(pdf.includes('/Type /Pages /Count 2'));
   assert.equal(pdf.includes('0.45 w 0.55 G'),!scheme);
   assert.equal(pdf.includes(Buffer.from('The answer is 42.').toString('hex')),scheme);
  }
 }finally{if(saved===undefined)delete globalThis.document;else globalThis.document=saved;}
});
test('AI papers have a private unique identity and their own exact marking scheme',()=>{
 const pair=generatedPaperDocuments(source,'11111111-1111-4111-8111-111111111111',Date.UTC(2026,11,15),20,20);
 const other=generatedPaperDocuments(source,'22222222-2222-4222-8222-222222222222',Date.UTC(2026,11,15),20,20);
 const officialScheme={...source,kind:'scheme',id:'lc/maths/2026/scheme.pdf',label:'Higher Level Paper 1 Marking Scheme'};
 const catalogue=[source,officialScheme,pair.paper,pair.scheme,other.paper,other.scheme];
 assert.ok(validPaperIdentity(pair.paper));
 assert.notEqual(pair.paper.id,other.paper.id);
 assert.equal(suggestedScheme(pair.paper,catalogue)?.id,pair.scheme.id);
 assert.equal(suggestedScheme(source,catalogue)?.id,officialScheme.id);
 assert.equal(schemeMatches(pair.paper,catalogue).length,1);
 assert.throws(()=>documentUrl(pair.paper));
 const blob=new Blob(['12345678901234567890'],{type:'application/pdf'});
 const row={...pair,id:pair.paper.id,scope:'live:lc:owner1',createdAt:Date.UTC(2026,11,15),paperPdf:blob,schemePdf:blob};
 assert.ok(validAiPaper(row,'live:lc:owner1'));
 assert.equal(validAiPaper(row,'live:lc:owner2'),false);
 assert.equal(validAiPaper({...row,scheme:other.scheme},row.scope),false);
});
