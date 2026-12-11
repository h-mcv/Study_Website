import assert from 'node:assert/strict';
import test from 'node:test';
import {decodeExtendedFeedback,validateExtendedResponse,requestExtendedFeedback} from '../preview/src/features/learning/extended-response-feedback.ts';
const input={question:'Explain the effect of a tariff.',reference:'Higher import prices may reduce import demand. Effects depend on elasticity.',answer:'Import prices increase. Imports always fall.'};
const improvement={kind:'improvement',criterion:'Qualification',referenceExcerpt:'Effects depend on elasticity.',answerExcerpt:'Imports always fall.',feedback:'The answer overstates the relationship.',revision:'Explain how elasticity affects the change in quantity.'};
const strength={kind:'strength',criterion:'Price effect',referenceExcerpt:'Higher import prices',answerExcerpt:'Import prices increase.',feedback:'The price mechanism is identified.',revision:'Retain the price mechanism.'};
const good={observations:[strength,improvement],next:'Rewrite the demand explanation.'};
test('qualitative feedback requires real exact reference and answer excerpts and unique criteria',()=>{
 assert.deepEqual(decodeExtendedFeedback(good,input),good);
 for(const bad of [{...strength,referenceExcerpt:'Invented evidence'},{...strength,answerExcerpt:'Invented response'},{...strength,answerExcerpt:''},{...strength,answerExcerpt:' '},{...strength,kind:'grade'}]){
  assert.equal(decodeExtendedFeedback({...good,observations:[bad]},input),undefined);
 }
 assert.equal(decodeExtendedFeedback({...good,observations:[strength,{...improvement,criterion:' price   effect '}]},input),undefined);
 assert.equal(decodeExtendedFeedback({...good,observations:[]},input),undefined);
 assert.equal(decodeExtendedFeedback({...good,observations:Array(7).fill(improvement)},input),undefined);
 assert.ok(decodeExtendedFeedback({...good,observations:[{...improvement,answerExcerpt:''}]},input));
 assert.deepEqual(decodeExtendedFeedback({error:'Missing information'},input),{error:'Missing information'});
});
test('written feedback is separate from marking and accepts longer typed answers within existing request limits',async()=>{
 const answer=input.answer+' '+'x'.repeat(5000),long={...input,answer};
 assert.equal(validateExtendedResponse(long),null);
 assert.ok(validateExtendedResponse({...input,answer:'x'.repeat(10001)}));
 assert.ok(validateExtendedResponse({...input,reference:''}));
 let calls=0;
 const provider=async(body,decode,signal)=>{
  calls++;assert.equal(JSON.parse(body.text).answer,answer);assert.match(body.system,/do not invent an official rubric/);
  assert.equal(body.image,undefined);assert.equal(signal.aborted,false);
  const value=decode(good);return {status:'ready',value};
 };
 const result=await requestExtendedFeedback(long,provider,new AbortController().signal);
 assert.equal(result.status,'ready');assert.deepEqual(result.feedback,good);
 assert.equal('earned' in result.feedback,false);
 const invalid=await requestExtendedFeedback({...long,reference:''},provider,new AbortController().signal);
 assert.equal(invalid.status,'invalid');assert.equal(calls,1);
});
