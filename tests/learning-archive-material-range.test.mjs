import assert from 'node:assert/strict';
import test from 'node:test';
import {readArchiveMaterialPage,readArchiveMaterialRange} from '../preview/src/features/learning/archive-material.ts';
const paper={id:'jc/maths/2025/paper.pdf',cycle:'jc',subjectId:'maths',subjectName:'Mathematics',year:2025,label:'Higher Level',language:'english-version',kind:'paper',level:'higher',bytes:1};
function reader({pages=20,blank=0,large=0,onRead=()=>{}}={}){
 let opened=0,destroyed=0;const cleaned=[];
 const open=async()=>{opened++;return {numPages:pages,destroy:async()=>{destroyed++;},getPage:async n=>({cleanup:()=>cleaned.push(n),getTextContent:async()=>{onRead(n);return {items:n===blank?[]:[{str:n===large?'x'.repeat(14001):'Page '+n,hasEOL:true}]};}})};};
 return {open,stats:()=>({opened,destroyed,cleaned})};
}
test('multi-page read opens a single PDF and retains every physical page',async()=>{
 const r=reader(),signal=new AbortController().signal;
 assert.deepEqual(await readArchiveMaterialRange(paper,3,5,signal,r.open),[{page:3,text:'Page 3'},{page:4,text:'Page 4'},{page:5,text:'Page 5'}]);
 assert.deepEqual(r.stats(),{opened:1,destroyed:1,cleaned:[3,4,5]});
 const s=reader();assert.deepEqual(await readArchiveMaterialPage(paper,7,signal,s.open),{page:7,text:'Page 7'});
 assert.deepEqual(s.stats(),{opened:1,destroyed:1,cleaned:[7]});
});
test('incomplete ranges and cancellation clean up without returning partial text',async()=>{
 const signal=new AbortController().signal;
 const r=reader({blank:4});
 await assert.rejects(readArchiveMaterialRange(paper,3,5,signal,r.open),/no readable text/);
 assert.deepEqual(r.stats(),{opened:1,destroyed:1,cleaned:[3,4]});
 const big=reader({large:4});
 await assert.rejects(readArchiveMaterialRange(paper,3,5,signal,big.open),/too long/);
 assert.deepEqual(big.stats(),{opened:1,destroyed:1,cleaned:[3,4]});
 const missing=reader({pages:4});await assert.rejects(readArchiveMaterialRange(paper,3,5,signal,missing.open),/unavailable/);
 assert.deepEqual(missing.stats(),{opened:1,destroyed:1,cleaned:[]});
 const invalid=reader();await assert.rejects(readArchiveMaterialRange(paper,3,9,signal,invalid.open),/six/);
 assert.equal(invalid.stats().opened,0);
 const cancel=new AbortController(),c=reader({onRead:n=>{if(n===4)cancel.abort();}});
 await assert.rejects(readArchiveMaterialRange(paper,3,5,cancel.signal,c.open),/cancelled/);
 assert.deepEqual(c.stats(),{opened:1,destroyed:1,cleaned:[3,4]});
});
