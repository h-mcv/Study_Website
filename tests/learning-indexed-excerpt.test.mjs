import assert from 'node:assert/strict';
import test from 'node:test';
import {decodeIndexedExcerpt,suggestIndexedExcerpt} from '../preview/src/features/learning/indexed-excerpt.ts';
const input={reference:'Question 2',paper:'Question 1. First.\nQuestion 2. State the principle.\nQuestion 3. Other.',scheme:'Q1: 5 marks.\nQ2: correct principle (7 marks).\nQ3: other.'};
const value={reference:input.reference,question:'Question 2. State the principle.',scheme:'Q2: correct principle (7 marks).'};
test('suggested excerpts must occur literally on the appropriate source page',()=>{
 assert.deepEqual(decodeIndexedExcerpt(value,input),value);
 assert.deepEqual(decodeIndexedExcerpt({...value,scheme:''},input),{...value,scheme:''});
 assert.equal(decodeIndexedExcerpt({...value,reference:'Question 3'},input),undefined);
 assert.equal(decodeIndexedExcerpt({...value,question:'State a different principle.'},input),undefined);
 assert.equal(decodeIndexedExcerpt({...value,scheme:value.question},input),undefined);
 assert.equal(decodeIndexedExcerpt({...value,question:' '},input),undefined);
 assert.equal(decodeIndexedExcerpt({...value,question:'x'.repeat(6001)},input),undefined);
});
test('excerpt requests use bounded selected pages and preserve invalid output',async()=>{
 let calls=0;
 const provider=async(body,decode,signal)=>{calls++;assert.deepEqual(JSON.parse(body.text),input);assert.match(body.system,/Do not repair OCR/);assert.equal(signal.aborted,false);return {status:'ready',value:decode(value)};};
 assert.deepEqual(await suggestIndexedExcerpt(input,provider,new AbortController().signal),{status:'ready',value});
 assert.equal((await suggestIndexedExcerpt({...input,paper:'x'.repeat(24000)},provider,new AbortController().signal)).status,'invalid-request');
 assert.equal((await suggestIndexedExcerpt({...input,scheme:''},provider,new AbortController().signal)).status,'invalid-request');
 assert.equal(calls,1);
});
