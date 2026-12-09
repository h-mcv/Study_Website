import test from 'node:test';
import assert from 'node:assert/strict';
import {createLegacyCacheBaseline} from '../preview/src/data/legacy-cache-baseline.ts';
import {createAccountStudyWriter} from '../preview/src/data/account-study-writer.ts';

const first='2027-01-03T11:00:00.123400+00:00',next='2027-01-03T11:00:00.123401+00:00',later='2027-01-03T11:00:00.123402+00:00';
const original={settings:{},subjects:[],flashcardDecks:[],keep:{unknown:true}};
function setup(){
 const values=new Map(Object.entries({'simple-study-v1':JSON.stringify(original),'simple-study-v1:userId':'account-a','simple-study-v1:updatedAt':String(Date.parse(first)),'simple-study-v1:cloudRevision':first,'simple-study-v1:dirty':'0'}));
 const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const cloud={status:'ready',ownerId:'account-a',revision:first,snapshot:original};
 return {storage,values,cloud};
}
test('exact verified clean cache becomes a durable read-only backup proof, including same-millisecond revisions',async()=>{
 const {storage,values,cloud}=setup();
 const old=new Map(values);
 const policy=createLegacyCacheBaseline(storage);
 const changed={...cloud,revision:next,snapshot:{...original,added:true}};
 assert.equal(await policy.verify(changed),false);
 assert.equal(await policy.verify(cloud),true);
 assert.equal(await policy.verify(changed),true);
 assert.equal(await createLegacyCacheBaseline(storage).verify(changed),true);
 assert.equal(await policy.verify({...cloud,snapshot:changed.snapshot}),false);
 for(const [key,value] of old)assert.equal(values.get(key),value);
 values.set('simple-study-v1:dirty','1');
 assert.equal(await policy.verify(changed),false);
 values.set('simple-study-v1:dirty','0');
 values.set('simple-study-v1',JSON.stringify({...original,unsynced:true}));
 assert.equal(await policy.verify(changed),false);
 values.set('simple-study-v1',JSON.stringify(original));
 values.set('simple-study-v1:userId','account-b');
 assert.equal(await policy.verify(changed),false);
});
test('a changing browser copy during fingerprinting is never accepted',async()=>{
 const {storage,values,cloud}=setup();
 let release;
 const policy=createLegacyCacheBaseline(storage,()=>new Promise(resolve=>{release=resolve;}));
 const pending=policy.verify(cloud);
 values.set('simple-study-v1:dirty','1');
 release('a'.repeat(64));
 assert.equal(await pending,false);
 assert.equal([...values.keys()].some(k=>k.startsWith('studylc-react:')),false);
});
test('a shared account writer can perform consecutive guarded writes without touching the old cache',async()=>{
 const {storage,values,cloud}=setup();
 let state={status:'account',accountId:'account-a',cloud};
 const writes=[];
 const session={getSnapshot:()=>state,refreshAccount:()=>true,acceptConfirmedWrite(baseline,snapshot,revision){
   if(baseline!==state)return false;
   state={...state,cloud:{...state.cloud,snapshot,revision}};
   return true;
 }};
 const writer=createAccountStudyWriter({async rpc(name,input){writes.push(input);return {data:writes.length===1?next:later,error:null};}},session,storage,createLegacyCacheBaseline(storage));
 assert.equal((await writer.commit(first,snapshot=>({snapshot:{...snapshot,a:1}}))).status,'saved');
 assert.equal((await writer.commit(next,snapshot=>({snapshot:{...snapshot,b:2}}))).status,'saved');
 assert.deepEqual(writes.map(input=>input.p_expected_updated_at),[first,next]);
 assert.equal(state.cloud.snapshot.a,1);
 assert.equal(state.cloud.snapshot.b,2);
 assert.equal(values.get('simple-study-v1'),JSON.stringify(original));
 assert.equal(values.get('simple-study-v1:cloudRevision'),first);
});

test('reviewed dirty or guest copies can be retained without changing legacy bytes; changed copies require another review',async()=>{
 const {storage,values,cloud}=setup();
 values.set('simple-study-v1:dirty','1');
 const originalValues=new Map(values),policy=createLegacyCacheBaseline(storage);
 assert.equal(await policy.verify(cloud),false);
 const review=policy.review(cloud);
 assert.equal(review.kind,'owned');
 assert.equal(await policy.retain(review,cloud,()=>true),false);
 assert.equal(policy.export({...review},cloud),null);
 assert.equal(policy.export(review,cloud),JSON.stringify(original));
 assert.equal(await policy.retain(review,cloud,()=>false),false);
 assert.equal(await policy.retain(review,cloud,()=>true),true);
 assert.equal(await createLegacyCacheBaseline(storage).verify({...cloud,revision:next}),true);
 for(const [key,value] of originalValues)assert.equal(values.get(key),value);
 values.set('simple-study-v1',JSON.stringify({...original,changed:true}));
 assert.equal(await policy.verify({...cloud,revision:next}),false);
 values.delete('simple-study-v1:userId');values.delete('simple-study-v1:cloudRevision');
 const guest=policy.review(cloud);
 assert.equal(guest.kind,'guest');
 assert.ok(policy.export(guest,cloud));
 assert.equal(await policy.retain(guest,cloud,()=>true),true);
 assert.equal(await policy.verify(cloud),true);
});
test('foreign cache review never reads its study contents',async()=>{
 const {values,cloud}=setup();values.set('simple-study-v1:userId','other-owner');
 const storage={getItem(key){assert.notEqual(key,'simple-study-v1');return values.get(key)??null;},setItem:(key,value)=>values.set(key,value)};
 const policy=createLegacyCacheBaseline(storage);
 const review=policy.review(cloud);
 assert.equal(review.kind,'foreign');
 assert.equal(review.deckCount,null);
 assert.equal(policy.export(review,cloud),null);
 assert.equal(await policy.retain(review,cloud,()=>true),true);
 assert.equal(await policy.verify({...cloud,revision:next}),true);
 values.set('simple-study-v1:userId','different-owner');
 assert.equal(await policy.verify(cloud),false);
});
