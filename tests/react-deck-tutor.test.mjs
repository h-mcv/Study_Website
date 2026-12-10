import test from 'node:test';
import assert from 'node:assert/strict';
import {askDeckTutor,buildDeckTutorContext,decodeTutorAnswer} from '../preview/src/features/flashcards/deck-tutor.ts';
const card={id:'private-id',front:'Question',back:'Answer',answer:{kind:'music',audioPath:'private-owner/file.mp3'},reviewHistory:{score:1}};
test('bounded source uses only selected text excerpts, never identity or recordings',()=>{
 const context=buildDeckTutorContext({topic:'Algebra',subject:'Maths'},Array.from({length:60},(_,i)=>({...card,front:'Question '+i})));
 assert.equal(context.cards.length,40);assert.equal(context.total,60);assert.equal(context.truncated,true);assert.ok(!JSON.stringify(context).includes('private'));
 assert.ok(JSON.stringify(context).length<13000);
 const long=buildDeckTutorContext({topic:'Algebra',subject:'Maths'},Array.from({length:60},()=>({...card,back:'a'.repeat(5000)})));
 assert.ok(long.cards.length<40);assert.ok(long.truncated);assert.ok(JSON.stringify(long.cards).length<=12000);
});
test('tutor request uses recent text only and response cannot trigger writes',async()=>{
 const context=buildDeckTutorContext({topic:'Maths',subject:'Maths'},[card]);const signal=new AbortController().signal;
 const request=async(input,decode,actual)=>{assert.equal(actual,signal);assert.equal(JSON.parse(input.text).source.cards[0].answer,'Answer');assert.equal(JSON.parse(input.text).recent.length,2);assert.match(input.system,/untrusted/);return {status:'ready',value:decode({reply:'Explain the card',proposal:{kind:'delete-deck'}})};};
 const result=await askDeckTutor(context,'Explain',Array.from({length:5},()=>({question:'Q',reply:'A'})),request,signal);
 assert.deepEqual(result,{status:'ready',value:'Explain the card'});assert.equal(decodeTutorAnswer({reply:''}),undefined);
});
