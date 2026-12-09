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

function reconciliationFixture({empty=false,guest=false}={}){
 const {storage,values,cloud}=setup();
 if(guest){values.delete('simple-study-v1:userId');values.delete('simple-study-v1:cloudRevision');}
 values.set('simple-study-v1:dirty','1');
 let state={status:'account',accountId:'account-a',cloud:empty?{status:'absent'}:cloud};
 const writes=[];
 let reply={data:next,error:null};
 const client={async rpc(name,input){writes.push(input);return reply;}};
 const session={getSnapshot:()=>state,refreshAccount:()=>true,acceptConfirmedWrite(baseline,snapshot,revision){
   if(baseline!==state)return false;
   state={...state,cloud:{status:'ready',ownerId:state.accountId,snapshot,revision}};
   return true;
 }};
 const writer=createAccountStudyWriter(client,session,storage,createLegacyCacheBaseline(storage));
 return {storage,values,writer,session,writes,change:value=>{state=value;},respond:value=>{reply=value;}};
}

test('explicit reviewed guest retention permits writes only for the reviewed owner and unchanged device data',async()=>{
 const {writer,values,writes,session,storage}=reconciliationFixture({guest:true});
 const legacy=new Map(values);
 const mutate=snapshot=>({snapshot:{...snapshot,newWork:true}});
 assert.equal((await writer.commit(first,mutate)).status,'rejected');
 const review=writer.reviewLocalCopy();
 assert.equal(review.kind,'guest');
 assert.equal(review.destination,'existing');
 assert.equal(writer.exportLocalCopy({...review}),null);
 assert.deepEqual(JSON.parse(writer.exportLocalCopy(review)),original);
 assert.equal((await writer.retainLocalCopy(review)).status,'retained');
 assert.equal((await writer.commit(first,mutate)).status,'saved');
 assert.equal(writes.length,1);
 for(const [key,value] of legacy)assert.equal(values.get(key),value);
 const policy=createLegacyCacheBaseline(storage);
 assert.equal(await policy.verify(session.getSnapshot().cloud),true);
 assert.equal(await policy.verify({...session.getSnapshot().cloud,ownerId:'account-b'}),false);
 values.set('simple-study-v1',JSON.stringify({...original,changed:true}));
 assert.equal(await policy.verify(session.getSnapshot().cloud),false);
 assert.equal((await writer.commit(next,mutate)).status,'rejected');
 assert.equal(writes.length,1);
});

test('reviewed guest import is insert-only, preserves the device copy and supports a later CAS write',async()=>{
 const {writer,values,writes,session,respond}=reconciliationFixture({empty:true,guest:true});
 const legacy=new Map(values);
 assert.equal((await writer.initialize()).status,'rejected');
 const review=writer.reviewLocalCopy();
 assert.equal(review.destination,'empty');
 assert.equal((await writer.importLocalCopy(review)).status,'saved');
 assert.equal(writes[0].p_expected_updated_at,null);
 assert.equal(writes[0].p_user_id,'account-a');
 assert.deepEqual(writes[0].p_state,original);
 assert.equal(session.getSnapshot().cloud.revision,next);
 for(const [key,value] of legacy)assert.equal(values.get(key),value);
 assert.equal((await writer.importLocalCopy(review)).status,'superseded');
 respond({data:later,error:null});
 assert.equal((await writer.commit(next,snapshot=>({snapshot:{...snapshot,afterImport:true}}))).status,'saved');
 assert.equal(writes[1].p_expected_updated_at,next);
 assert.equal(session.getSnapshot().cloud.snapshot.afterImport,true);
});

test('review handles cannot survive local data changes, foreign ownership or session switches',async()=>{
 const {writer,values,session,change,writes}=reconciliationFixture({empty:true,guest:true});
 const review=writer.reviewLocalCopy();
 values.set('simple-study-v1',JSON.stringify({...original,changed:true}));
 assert.equal(writer.exportLocalCopy(review),null);
 assert.equal((await writer.importLocalCopy(review)).status,'superseded');
 const fresh=writer.reviewLocalCopy();
 values.set('simple-study-v1:userId','account-b');
 assert.equal(writer.reviewLocalCopy(),null);
 assert.equal((await writer.importLocalCopy(fresh)).status,'superseded');
 values.delete('simple-study-v1:userId');
 const latest=writer.reviewLocalCopy();
 change({...session.getSnapshot(),accountId:'account-b'});
 assert.equal(writer.exportLocalCopy(latest),null);
 assert.equal((await writer.importLocalCopy(latest)).status,'superseded');
 assert.equal(writes.length,0);
});

test('existing account data is never replaced by a reviewed browser copy and uncertain inserts do not retry',async()=>{
 const owned=reconciliationFixture();
 const review=owned.writer.reviewLocalCopy();
 assert.equal(review.kind,'account');
 assert.equal((await owned.writer.importLocalCopy(review)).status,'unavailable');
 assert.equal(owned.writes.length,0);
 const empty=reconciliationFixture({empty:true,guest:true});
 const guest=empty.writer.reviewLocalCopy();
 empty.respond({data:null,error:'receipt unavailable'});
 assert.equal((await empty.writer.importLocalCopy(guest)).status,'unconfirmed');
 assert.equal((await empty.writer.importLocalCopy(guest)).status,'reload');
 assert.equal(empty.writes.length,1);
});

test('a changing device copy during explicit retention fingerprinting is never approved',async()=>{
 const {storage,values,cloud}=setup();
 values.set('simple-study-v1:dirty','1');
 let release;
 const policy=createLegacyCacheBaseline(storage,()=>new Promise(resolve=>{release=resolve;}));
 const state={status:'account',accountId:'account-a',cloud};
 const writer=createAccountStudyWriter({rpc(){throw Error('must not dispatch');}},
  {getSnapshot:()=>state,refreshAccount:()=>true,acceptConfirmedWrite:()=>false},storage,policy);
 const review=writer.reviewLocalCopy();
 const pending=writer.retainLocalCopy(review);
 values.set('simple-study-v1',JSON.stringify({...original,changed:true}));
 release('a'.repeat(64));
 assert.equal((await pending).status,'superseded');
 assert.equal([...values.keys()].some(key=>key.startsWith('studylc-react:retained-')),false);
});
