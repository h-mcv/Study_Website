import assert from 'node:assert/strict';
import test from 'node:test';
import {requestPracticeMark,validateMarkInput} from '../preview/src/features/papers/practice-marking.ts';
const questionImage={mimeType:'image/jpeg',data:'/9j/AAAA'};
const answerImage={mimeType:'image/jpeg',data:'/9j/BBBB'};
const base={question:'Find the gradient from the graph.',scheme:'Award 2 marks for the slope.',max:2,answer:'The gradient is 4.'};
const raw={points:[{criterion:'Slope',awarded:2,available:2,feedback:'Correct'}],workedAnswer:'Calculate rise over run.',next:'Practise another graph.',mistakeType:'other'};
test('visual marking sends the source first and answer second with explicit roles',async()=>{
 let call;
 const request=async(input,decode)=>{call=input;return {status:'ready',value:decode(raw)};};
 const result=await requestPracticeMark({...base,answer:'',questionImage,image:answerImage},request,new AbortController().signal);
 assert.equal(result.status,'ready');
 assert.deepEqual(call.images,[questionImage,answerImage]);assert.equal(call.image,undefined);
 assert.deepEqual(JSON.parse(call.text).imageOrder,['original question reference page','student answer']);
 assert.match(call.system,/not student work/);assert.match(call.system,/Never award marks/);
});
test('typed answers and original single-image marking remain compatible',async()=>{
 const calls=[];const request=async(input,decode)=>{calls.push(input);return {status:'ready',value:decode(raw)};};
 await requestPracticeMark({...base,questionImage},request,new AbortController().signal);
 await requestPracticeMark({...base,answer:'',image:answerImage},request,new AbortController().signal);
 await requestPracticeMark(base,request,new AbortController().signal);
 assert.deepEqual(calls[0].images,[questionImage]);
 assert.deepEqual(JSON.parse(calls[0].text).imageOrder,['original question reference page']);
 assert.equal(calls[1].image,answerImage);assert.equal(calls[1].images,undefined);
 assert.equal(calls[2].image,undefined);assert.equal(calls[2].images,undefined);
});
test('a reference alone is not an answer; invalid images and oversized combined payloads are refused',async()=>{
 assert.ok(validateMarkInput({...base,answer:'',questionImage}));
 assert.ok(validateMarkInput({...base,questionImage:{mimeType:'image/jpeg'}}));
 const big={mimeType:'image/jpeg',data:'/9j/'+'A'.repeat(80000)};
 let calls=0;
 const result=await requestPracticeMark({...base,questionImage:big,image:big},async()=>{calls++;},new AbortController().signal);
 assert.equal(result.status,'invalid');assert.equal(calls,0);
});
test('an illegible or mismatched visual reference returns no marks',async()=>{
 const result=await requestPracticeMark({...base,questionImage},async(input,decode)=>({status:'ready',value:decode({error:'Required graph is unreadable.'})}),new AbortController().signal);
 assert.equal(result.status,'invalid');assert.equal(result.message,'Required graph is unreadable.');
});
