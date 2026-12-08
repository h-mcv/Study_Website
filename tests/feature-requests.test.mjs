import test from 'node:test';
import assert from 'node:assert/strict';
import {createFeatureRequests,featureRequestText,readFeatureIdeas} from '../preview/src/data/feature-requests.ts';
const id='11111111-1111-1111-1111-111111111111',row={id,title:'More practice',detail:'Add more practice questions.',votes:2,voted:false,owner_id:'private'};
test('feature requests expose only moderated public fields and reject malformed rows',()=>{
 assert.deepEqual(readFeatureIdeas([row]),[{id,title:row.title,detail:row.detail,votes:2,voted:false}]);assert.equal(readFeatureIdeas([row,row]),null);assert.equal(readFeatureIdeas([{...row,votes:-1}]),null);assert.equal(featureRequestText('bad','bad'),null);
});
test('guest reads, account-only writes, exact reviewed vote and account change isolation',async()=>{
 let snapshot={status:'guest'},calls=[],deferred;
 const session={getSnapshot:()=>snapshot,subscribe:()=>()=>{}};
 const client={rpc(name,args){calls.push([name,args]);if(name==='list_study_feature_requests')return Promise.resolve({data:[row],error:null});if(deferred)return deferred;return Promise.resolve({data:null,error:null});}};
 const service=createFeatureRequests(client,session);const guest=await service.list();assert.equal(guest.status,'ready');
 assert.equal((await service.submit(row.title,row.detail)).status,'unavailable');
 snapshot={status:'account',accountId:'user'};
 assert.equal((await service.vote(guest.ideas[0],true)).status,'unavailable');
 const account=await service.list();assert.equal((await service.vote({...account.ideas[0]},true)).status,'unavailable');
 assert.equal((await service.vote(account.ideas[0],true)).status,'saved');assert.deepEqual(calls.at(-1),['set_study_feature_vote',{p_id:id,p_voted:true}]);
 assert.equal((await service.vote(account.ideas[0],true)).status,'unavailable');
 assert.equal((await service.submit('  New tool  ','  Add a study tool.  ')).status,'saved');assert.deepEqual(calls.at(-1),['submit_study_feature_request',{p_title:'New tool',p_detail:'Add a study tool.'}]);
 let resolve;deferred=new Promise(r=>resolve=r);const pending=service.submit(row.title,row.detail);snapshot={status:'guest'};resolve({data:null,error:null});assert.equal((await pending).status,'cancelled');
});
