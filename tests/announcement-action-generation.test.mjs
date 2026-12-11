import test from 'node:test';
import assert from 'node:assert/strict';
import {suggestAnnouncementActions} from '../preview/src/features/account/announcement-action-generation.ts';
test('only the supplied description goes to the AI and generated choices are validated drafts',async()=>{
 const signal=new AbortController().signal;let calls=0;
 const request=async(body,decode,actual)=>{calls++;assert.equal(actual,signal);assert.deepEqual(JSON.parse(body.text),{description:'Offer dark mode'});assert.match(body.system,/untrusted/);assert.equal(decode({buttons:[{label:'Bad',settings:{admin:true}}]}),undefined);return {status:'ready',value:decode({buttons:[{label:'Dark',settings:{theme:'dark'}}]})};};
 const result=await suggestAnnouncementActions(' Offer dark mode ',request,signal);
 assert.deepEqual(result,{status:'ready',value:{buttons:[{label:'Dark',settings:{theme:'dark'}}]}});
 assert.equal((await suggestAnnouncementActions('',request,signal)).status,'invalid-request');
 assert.equal((await suggestAnnouncementActions('x'.repeat(1001),request,signal)).status,'invalid-request');
 const cancelled=new AbortController();cancelled.abort();
 assert.equal((await suggestAnnouncementActions('Offer dark mode',request,cancelled.signal)).status,'cancelled');assert.equal(calls,1);
});
