import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectCommunitySnapshot,importCommunityDeck,publicDeckDraft,setDeckCommunityVisibility,compareOwnCommunityDeck,restoreOwnCommunityDeck} from '../preview/src/features/flashcards/community-model.ts';
import {createStudyCommunity} from '../preview/src/data/study-community.ts';

const source={sections:[{id:'s',name:'Algebra',subs:[{id:'sub',name:'Roots'}]}],cards:[{id:'external-card',front:'What is x?',back:'2',secId:'s',subId:'sub',owner_id:'foreign',learning:{score:1}},{front:'List',back:'One, two',type:'list',data:{items:['One','Two'],ordered:true}}]};
const account={subjects:[{id:'maths',name:'Maths'}],flashcardDecks:[{id:'old',topic:'Old',subjectId:'maths',cards:[{id:'oldcard',front:'Old',back:'Old'}]}],flashcardDeckTombstones:{deleted:100},settings:{communityPublishedIds:['old']}};
test('copies are private, independent and preserve existing data',()=>{
 const review=inspectCommunitySnapshot(source);assert.ok(review.snapshot);assert.equal(review.total,2);
 const result=importCommunityDeck(account,review.snapshot,'Imported','maths',1234);assert.ok(result.snapshot);
 const deck=result.snapshot.flashcardDecks.at(-1);assert.equal(deck.isPrivate,true);assert.equal(deck.subjectId,'maths');assert.equal(deck.topic,'Imported');
 assert.equal(deck.cards[0].secId,deck.sections[0].id);assert.equal(deck.cards[0].subId,deck.sections[0].subs[0].id);
 assert.notEqual(deck.sections[0].id,'s');assert.notEqual(deck.cards[0].id,'external-card');assert.equal(deck.cards[0].owner_id,undefined);assert.equal(deck.cards[0].learning,undefined);
 assert.deepEqual(result.snapshot.flashcardDecks[0],account.flashcardDecks[0]);assert.deepEqual(result.snapshot.settings,account.settings);
 assert.ok(importCommunityDeck(result.snapshot,review.snapshot,'imported','maths').error);
 assert.ok(importCommunityDeck(account,review.snapshot,'Imported','missing').error);
 assert.equal(account.flashcardDecks.length,1);
});
test('unknown card types and external recordings block the entire import',()=>{
 for(const card of [{front:'x',back:'y',type:'music-extract',data:{audioPath:'foreign/file.mp3'}},{front:'x',back:'y',type:'new-type',data:{}},{front:'x',back:'y',secId:'not-present'},{front:'x',back:'y',type:'graph',data:{board:{shapes:[{t:'image',src:'https://example.com/image.jpg',x:0,y:0,w:10,h:10}]}}}]){
  const review=inspectCommunitySnapshot({...source,cards:[...source.cards,card]});assert.ok(review);assert.equal(review.snapshot,null);
 }
 assert.equal(inspectCommunitySnapshot({cards:[]}),null);
});
test('directory reads metadata first, requires reviewed current-account source before saving',async()=>{
 const row={id:'11111111-1111-1111-1111-111111111111',owner_id:'22222222-2222-2222-2222-222222222222',owner_name:'Author',subject_name:'Maths',topic:'Shared',card_count:2,copies:4,updated_at:'2026-01-01T00:00:00Z',snapshot:source};
 let current={status:'account',accountId:'33333333-3333-3333-3333-333333333333',cloud:{status:'ready',ownerId:'33333333-3333-3333-3333-333333333333',revision:'r1',snapshot:account}};
 const calls=[],writes=[];const listeners=new Set();
 const session={getSnapshot:()=>current,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);}};
 const client={from(table){calls.push(table);return {select(cols){calls.push(cols);return this;},order(){return this;},limit(){return this;},eq(col,val){calls.push([col,val]);return this;},abortSignal(){return this;},maybeSingle(){return Promise.resolve({data:row,error:null});},then(resolve){return Promise.resolve({data:[row],error:null}).then(resolve);}};}};
 const writer={async commit(rev,change){writes.push(rev);const res=change(account);return res.snapshot?{status:'saved',revision:'r2',snapshot:res.snapshot}:{status:'rejected',message:res.error};}};
 const service=createStudyCommunity(client,session,writer);
 const list=await service.list('recent');assert.equal(list.status,'ready');assert.equal(list.entries.length,1);assert.equal(calls[1].includes('snapshot'),false);assert.equal(list.entries[0].mine,false);
 assert.equal((await service.inspect({...list.entries[0]})).status,'cancelled');
 const review=await service.inspect(list.entries[0]);assert.equal(review.status,'ready');
 assert.ok(calls.some(v=>typeof v==='string'&&v.endsWith(',snapshot')));
 assert.equal((await service.copy({...review.review},'Copy','maths')).status,'unavailable');
 assert.equal((await service.copy(review.review,'Copy','maths')).status,'saved');assert.deepEqual(writes,['r1']);
 current={...current,accountId:'44444444-4444-4444-4444-444444444444'};for(const listener of listeners)listener();
 assert.equal((await service.copy(review.review,'Copy 2','maths')).status,'unavailable');assert.equal(writes.length,1);
});

test('publish review strips private data and explicit visibility preserves cards and recovery markers',()=>{
 const deck={id:'private',topic:'Algebra',subjectId:'maths',isPrivate:true,communitySig:'old',_syncUpdatedAt:1234,cards:[{id:'one',front:'Question',back:'Answer',learning:{score:1},owner_id:'private-id'}]};
 const state={...account,flashcardDecks:[deck],settings:{communityPublishedIds:['private']}};
 const draft=publicDeckDraft(state,'private',' Student ');
 assert.ok(draft);assert.equal(draft.author,'Student');assert.equal(draft.subject,'Maths');
 assert.equal(draft.deck.snapshot.cards[0].id,undefined);assert.equal(draft.deck.snapshot.cards[0].learning,undefined);
 const publicState=setDeckCommunityVisibility(state,'private',false,1000).snapshot;
 assert.equal(publicState.flashcardDecks[0].isPrivate,false);assert.equal(publicState.flashcardDecks[0]._syncUpdatedAt,1235);assert.deepEqual(publicState.flashcardDecks[0].cards,deck.cards);
 assert.equal(state.flashcardDecks[0].isPrivate,true);
 const privateState=setDeckCommunityVisibility(publicState,'private',true).snapshot;
 assert.deepEqual(privateState.settings.communityPublishedIds,['private']);assert.equal(privateState.flashcardDecks[0].isPrivate,true);
 assert.equal(publicDeckDraft({...state,flashcardDecks:[{...deck,cards:[]}]},'private','Student'),null);
 assert.ok('error' in setDeckCommunityVisibility({...state,flashcardDecks:[deck,deck]},'private',false));
});

test('community publication is owner- and revision-scoped, confirms remote writes and reports partial failures',async()=>{
 const owner='33333333-3333-3333-3333-333333333333',id='11111111-1111-1111-1111-111111111111';
 let snapshot={...account,flashcardDecks:[{id:'private',topic:'Algebra',subjectId:'maths',isPrivate:true,cards:[{id:'c',front:'Question',back:'Answer',learning:{score:1}}]}]};
 let current={status:'account',accountId:owner,cloud:{status:'ready',ownerId:owner,revision:'r1',snapshot}},row=null,fail=false,revision=1;
 const listeners=new Set(),calls=[];
 const session={getSnapshot:()=>current,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);}};
 const client={from(table){assert.equal(table,'community_decks');let action='read',payload,filters=[];const q={select(){return q;},eq(col,val){filters.push([col,val]);return q;},abortSignal(){return q;},order(){return q;},limit(){return q;},insert(value){action='insert';payload=value;return q;},update(value){action='update';payload=value;return q;},delete(){action='delete';return q;},async maybeSingle(){calls.push({action,filters,payload});if(action==='read')return {data:row,error:null};if(fail)return {data:null,error:'failed'};if(action==='delete'){const prior=row;row=null;return {data:prior,error:null};}row={...payload,id,copies:row?.copies??0};return {data:row,error:null};},then(resolve){return Promise.resolve({data:row?[row]:[],error:null}).then(resolve);}};return q;}};
 const writer={async commit(expected,change){assert.equal(expected,current.cloud.revision);const changed=change(snapshot);if('error' in changed)return {status:'rejected',message:changed.error};snapshot=changed.snapshot;current={...current,cloud:{...current.cloud,revision:'r'+(++revision),snapshot}};for(const listener of listeners)listener();return {status:'saved',revision:current.cloud.revision,snapshot};}};
 const service=createStudyCommunity(client,session,writer);
 const prepared=await service.preparePublish('private','Student');assert.equal(prepared.status,'ready');
 assert.equal((await service.publish({...prepared.review})).status,'cancelled');
 assert.equal((await service.publish(prepared.review)).status,'published');
 assert.equal(row.owner_id,owner);assert.equal(row.deck_id,'private');assert.equal(row.snapshot.cards[0].learning,undefined);
 assert.equal(snapshot.flashcardDecks[0].isPrivate,false);assert.ok(snapshot.settings.communityPublishedIds.includes('private'));
 assert.equal((await service.publish(prepared.review)).status,'cancelled');
 const update=await service.preparePublish('private','New display');assert.equal(update.status,'ready');
 assert.equal((await service.publish(update.review)).status,'published');
 assert.ok(calls.some(c=>c.action==='update'&&c.filters.some(([k,v])=>k==='owner_id'&&v===owner)&&c.filters.some(([k])=>k==='updated_at')));
 const list=await service.list('recent');const review=await service.inspect(list.entries[0]);assert.equal(review.status,'ready');
 fail=true;const partial=await service.unpublish(review.review);assert.equal(partial.status,'partial');assert.equal(snapshot.flashcardDecks[0].isPrivate,true);assert.ok(row);
 fail=false;const reloaded=await service.list('recent');const retry=await service.inspect(reloaded.entries[0]);
 assert.equal((await service.unpublish(retry.review)).status,'unpublished');assert.equal(row,null);
 const next=await service.preparePublish('private','Student');current={...current,accountId:'44444444-4444-4444-4444-444444444444'};assert.equal((await service.publish(next.review)).status,'cancelled');
});


test('copy popularity is updated only after a confirmed foreign-deck copy, without retrying uncertain increments',async()=>{
 const owner='33333333-3333-3333-3333-333333333333',id='11111111-1111-1111-1111-111111111111';
 let current={status:'account',accountId:owner,cloud:{status:'ready',ownerId:owner,revision:'r1',snapshot:account}};
 const row={id,owner_id:'22222222-2222-2222-2222-222222222222',owner_name:'Author',subject_name:'Maths',topic:'Shared',card_count:2,copies:4,updated_at:'2026-01-01T00:00:00Z',snapshot:source};
 const counts=[],listeners=new Set();let fail=true;
 const session={getSnapshot:()=>current,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);}};
 const client={rpc(name,args){counts.push([name,args]);return Promise.reject(new Error('uncertain'));},from(){const q={select(){return q;},order(){return q;},limit(){return q;},eq(){return q;},abortSignal(){return q;},maybeSingle(){return Promise.resolve({data:row,error:null});},then(resolve){return Promise.resolve({data:[row],error:null}).then(resolve);}};return q;}};
 const writer={async commit(rev,change){if(fail)return {status:'rejected',message:'bad title'};const res=change(current.cloud.snapshot);if(res.error)return {status:'rejected',message:res.error};current={...current,cloud:{...current.cloud,revision:rev+'next',snapshot:res.snapshot}};return {status:'saved',revision:current.cloud.revision,snapshot:res.snapshot};}};
 const service=createStudyCommunity(client,session,writer);
 const list=await service.list('recent');const reviewed=await service.inspect(list.entries[0]);
 assert.equal((await service.copy(reviewed.review,'Copy','maths')).status,'rejected');assert.deepEqual(counts,[]);
 fail=false;assert.equal((await service.copy(reviewed.review,'Copy','maths')).status,'saved');assert.deepEqual(counts,[['increment_community_copies',{p_id:id}]]);
 assert.equal((await service.copy(reviewed.review,'Again','maths')).status,'unavailable');assert.equal(counts.length,1);
 row.owner_id=owner;const mine=await service.list('recent');const own=await service.inspect(mine.entries[0]);assert.equal((await service.copy(own.review,'Own copy','maths')).status,'saved');assert.equal(counts.length,1);
});

test('own deck comparison and restoration preserve identities, structured data and local-only cards',()=>{
 const target={deckId:'old',title:'Old',subject:'Maths'};
 const local={...account,flashcardDecks:[{...account.flashcardDecks[0],isPrivate:false,sections:[{id:'ls',name:'Algebra',subs:[{id:'lu',name:'Roots'}],extra:'keep'}],cards:[{id:'existing',front:'What is x?',back:'2',secId:'ls',subId:'lu',learning:{score:1}},{id:'unique',front:'Local only',back:'Keep'}]}]};
 const shared=inspectCommunitySnapshot(source).snapshot;
 const diff=compareOwnCommunityDeck(local,target,shared);assert.equal(diff.missing,1);assert.equal(diff.localOnly,1);assert.equal(diff.title,'Old');assert.equal(diff.canRestore,true);assert.equal(diff.missingPreview[0].front,'List');
 const next=restoreOwnCommunityDeck(local,target,shared,1000).snapshot;
 assert.deepEqual(next.flashcardDecks[0].cards.slice(0,2),local.flashcardDecks[0].cards);
 assert.equal(next.flashcardDecks[0].cards[2].type,'list');assert.equal(next.flashcardDecks[0].isPrivate,false);
 assert.equal(next.flashcardDecks[0].sections[0].extra,'keep');assert.deepEqual(next.settings,local.settings);
 assert.equal(compareOwnCommunityDeck(next,target,shared).canRestore,false);
 assert.ok(restoreOwnCommunityDeck({...local,flashcardDeckTombstones:{old:1}},target,shared).error);
});
test('report is scoped to reviewed foreign row and original verified identity, never retried automatically',async()=>{
 const owner='33333333-3333-3333-3333-333333333333';
 const row={id:'11111111-1111-1111-1111-111111111111',owner_id:'22222222-2222-2222-2222-222222222222',owner_name:'Author',subject_name:'Maths',topic:'Shared',card_count:2,copies:4,updated_at:'2026-01-01T00:00:00Z',snapshot:source};
 const writes=[];let current={status:'account',accountId:owner,cloud:{status:'ready',ownerId:owner,revision:'r1',snapshot:account}};
 const session={getSnapshot:()=>current,subscribe:()=>()=>{}};
 const client={from(table){if(table==='community_reports')return {insert(payload){writes.push(payload);return Promise.resolve({data:null,error:null});}};const q={select(){return q;},order(){return q;},limit(){return q;},eq(){return q;},abortSignal(){return q;},maybeSingle(){return Promise.resolve({data:row,error:null});},then(resolve){return Promise.resolve({data:[row],error:null}).then(resolve);}};return q;}};
 const service=createStudyCommunity(client,session,{commit(){throw Error('No account mutation for reporting');}});
 const list=await service.list('recent');const review=(await service.inspect(list.entries[0])).review;
 assert.equal((await service.report({...review})).status,'unavailable');
 assert.equal((await service.report(review)).status,'submitted');assert.deepEqual(writes,[{reporter_id:owner,deck_row_id:row.id}]);
 assert.equal((await service.report(review)).status,'already-submitted');assert.equal(writes.length,1);
 current={...current,accountId:'44444444-4444-4444-4444-444444444444'};assert.equal((await service.report(review)).status,'unavailable');
});

test('server search uses a bounded punctuation-safe filter and explicit owner scope',async()=>{
 const owner='33333333-3333-3333-3333-333333333333',state={status:'account',accountId:owner,cloud:{status:'ready',ownerId:owner,revision:'r1',snapshot:account}};
 const calls=[];const q={select(){return q;},or(value){calls.push(value);return q;},eq(col,val){calls.push([col,val]);return q;},order(){return q;},limit(n){calls.push(n);return q;},abortSignal(){return q;},then(resolve){return Promise.resolve({data:[],error:null}).then(resolve);}};
 const service=createStudyCommunity({from:()=>q},{getSnapshot:()=>state,subscribe:()=>()=>{}},{commit(){throw Error('read only');}});
 await service.list('recent',undefined,'Économie,)(* %',true);
 assert.deepEqual(calls,['topic.ilike.%Économie%,subject_name.ilike.%Économie%,owner_name.ilike.%Économie%',['owner_id',owner],60]);
});
