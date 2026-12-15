import test from 'node:test';
import assert from 'node:assert/strict';
import {readLegacyStudyStorage} from '../preview/src/data/legacy-storage.ts';
import {createHash} from 'node:crypto';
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

const existingDeck={id:'cloud-deck',subjectId:'maths',topic:'Keep current',cards:[{id:'cloud-card',front:'Current',back:'Answer'}]};
const missingDeck={id:'local-deck',subjectId:'maths',topic:'Missing deck',cards:[{id:'local-card',front:'Local',back:'Answer',unknown:42}]};
function deckReconciliationFixture(guest=false){
 const env=reconciliationFixture({guest});
 const snapshot={...original,subjects:[{id:'maths',name:'Maths'}],flashcardDecks:[existingDeck],flashcardDeckTombstones:{removed:1}};
 env.change({...env.session.getSnapshot(),cloud:{...env.session.getSnapshot().cloud,snapshot}});
 const local={...snapshot,flashcardDecks:[{...existingDeck,topic:'Conflicting edit'},missingDeck,
   {...missingDeck,id:'removed',topic:'Previously removed',cards:[{id:'removed-card',front:'Old',back:'Old'}]},
   {...missingDeck,id:'different-subject',subjectId:'other',topic:'Other subject',cards:[{id:'other-card',front:'Other',back:'Other'}]}],
   settings:{theme:'dark'},localOnly:true};
 env.values.set('simple-study-v1',JSON.stringify(local));
 return {...env,snapshot,local};
}
test('recover selected browser decks through exact revision CAS without replacing existing account records',async()=>{
 for(const guest of [false,true]){
  const env=deckReconciliationFixture(guest);
  const review=env.writer.reviewLocalCopy();
  assert.deepEqual(review.independentDecks,[{id:missingDeck.id,topic:missingDeck.topic}]);
  assert.equal((await env.writer.recoverLocalDecks(review,['removed'])).status,'rejected');
  assert.equal((await env.writer.recoverLocalDecks(review,[missingDeck.id,missingDeck.id])).status,'rejected');
  assert.equal(env.writes.length,0);
  assert.equal((await env.writer.recoverLocalDecks(review,[missingDeck.id])).status,'saved');
  assert.equal(env.writes[0].p_expected_updated_at,first);
  assert.deepEqual(env.writes[0].p_state,{...env.snapshot,flashcardDecks:[existingDeck,{...missingDeck,isPrivate:true}]});
  assert.equal(env.values.get('simple-study-v1'),JSON.stringify(env.local));
  assert.equal((await env.writer.recoverLocalDecks(review,[missingDeck.id])).status,'superseded');
  env.respond({data:later,error:null});
  assert.equal((await env.writer.commit(next,snapshot=>({snapshot:{...snapshot,newWork:true}}))).status,'saved');
 }
});
test('browser recovery never accepts an altered review or changed device copy',async()=>{
 const env=deckReconciliationFixture();
 const review=env.writer.reviewLocalCopy();
 assert.equal((await env.writer.recoverLocalDecks({...review},[missingDeck.id])).status,'superseded');
 env.values.set('simple-study-v1',JSON.stringify({...env.local,changed:true}));
 assert.equal((await env.writer.recoverLocalDecks(review,[missingDeck.id])).status,'superseded');
 assert.equal(env.writes.length,0);
});
test('conflicted or uncertain browser deck recovery does not approve the local baseline or retry',async()=>{
 for(const response of [{data:null,error:null},{data:null,error:'Lost receipt'}]){
  const env=deckReconciliationFixture();
  const review=env.writer.reviewLocalCopy();
  env.respond(response);
  assert.equal((await env.writer.recoverLocalDecks(review,[missingDeck.id])).status,response.error?'unconfirmed':'conflict');
  assert.equal((await env.writer.recoverLocalDecks(review,[missingDeck.id])).status,'reload');
  assert.equal(env.writes.length,1);
  assert.deepEqual(env.session.getSnapshot().cloud.snapshot,env.snapshot);
  assert.equal(await createLegacyCacheBaseline(env.storage).verify(env.session.getSnapshot().cloud),false);
  assert.equal(env.values.get('simple-study-v1'),JSON.stringify(env.local));
 }
});

function foreignFixture(empty=false){
 const env=reconciliationFixture({empty});
 env.values.set('simple-study-v1:userId','other-owner');
 env.values.set('simple-study-v1','unreadable private data');
 const reads=[];
 const storage={getItem(key){reads.push(key);if(key==='simple-study-v1')throw Error('Foreign snapshot must never be read');return env.values.get(key)??null;},setItem:(key,value)=>env.values.set(key,value)};
 const writer=createAccountStudyWriter({async rpc(name,input){env.writes.push(input);return {data:next,error:null};}},env.session,storage,createLegacyCacheBaseline(storage));
 return {...env,storage,writer,reads};
}
test('reviewing a foreign cache exposes no data or owner identity and permits only explicitly approved cloud edits',async()=>{
 const env=foreignFixture();
 const before=new Map(env.values);
 const mutate=snapshot=>({snapshot:{...snapshot,myWork:true}});
 assert.equal((await env.writer.commit(first,mutate)).status,'rejected');
 assert.equal(env.writer.reviewLocalCopy(),null);
 const review=env.writer.reviewForeignCache();
 assert.deepEqual(review,{destination:'existing'});
 assert.equal((await env.writer.retainForeignCache({...review})).status,'superseded');
 assert.equal((await env.writer.retainForeignCache(review)).status,'retained');
 assert.equal((await env.writer.commit(first,mutate)).status,'saved');
 assert.deepEqual(env.writes[0].p_state,{...original,myWork:true});
 for(const [key,value] of before)assert.equal(env.values.get(key),value);
 assert.equal(env.reads.includes('simple-study-v1'),false);
 const baseline=createLegacyCacheBaseline(env.storage);
 assert.equal(await baseline.verify(env.session.getSnapshot().cloud),true);
 assert.equal(await baseline.verify({...env.session.getSnapshot().cloud,ownerId:'another-target'}),false);
 env.values.set('simple-study-v1:userId','changed-owner');
 assert.equal(await baseline.verify(env.session.getSnapshot().cloud),false);
 assert.equal(env.reads.includes('simple-study-v1'),false);
});
test('a reviewed separate empty account is created insert-only and cannot skip a same-owner recovery backup',async()=>{
 const env=foreignFixture(true);
 assert.equal((await env.writer.initialize()).status,'rejected');
 const review=env.writer.reviewForeignCache();
 assert.deepEqual(review,{destination:'empty'});
 env.values.set('simple-study-v1:recovery:account-a','{}');
 assert.equal((await env.writer.retainForeignCache(review)).status,'rejected');
 assert.equal(env.writes.length,0);
 env.values.delete('simple-study-v1:recovery:account-a');
 assert.equal((await env.writer.retainForeignCache(review)).status,'saved');
 assert.equal(env.writes.length,1);
 assert.equal(env.writes[0].p_expected_updated_at,null);
 assert.deepEqual(env.writes[0].p_state,{settings:{},subjects:[],events:[],tasks:[],holidays:[],exams:[],reminders:[],flashcardDecks:[]});
 assert.equal(env.values.get('simple-study-v1'),'unreadable private data');
 assert.equal(env.reads.includes('simple-study-v1'),false);
 assert.equal(await createLegacyCacheBaseline(env.storage).verify(env.session.getSnapshot().cloud),true);
});
test('foreign retention approval fails on ownership and account changes before use',async()=>{
 const env=foreignFixture();
 const review=env.writer.reviewForeignCache();
 env.values.set('simple-study-v1:userId','changed-owner');
 assert.equal((await env.writer.retainForeignCache(review)).status,'superseded');
 const changed=env.writer.reviewForeignCache();
 env.change({...env.session.getSnapshot(),accountId:'other-target'});
 assert.equal((await env.writer.retainForeignCache(changed)).status,'superseded');
 assert.equal(env.writes.length,0);
 assert.equal(env.reads.includes('simple-study-v1'),false);
});

const oldDigest=value=>createHash('sha256').update(value).digest('hex');
test('earlier reviewed owner and guest approval fingerprints remain valid only for the exact unchanged source',async()=>{
 for(const guest of [false,true]){
  const {storage,values,cloud}=setup();
  values.set('simple-study-v1:dirty','1');
  if(guest){values.delete('simple-study-v1:userId');values.delete('simple-study-v1:cloudRevision');}
  const local=readLegacyStudyStorage(storage,guest?null:cloud.ownerId);assert.equal(local.status,'ready');
  const key='studylc-react:retained-legacy-copy:'+cloud.ownerId;
  const proof=JSON.stringify({owner:cloud.ownerId,revision:first,digest:oldDigest(JSON.stringify([guest?'guest':'owned',JSON.stringify([local.sync,local.snapshot])]))});
  values.set(key,proof);
  const policy=createLegacyCacheBaseline(storage);
  assert.equal(await policy.verify({...cloud,revision:next}),true);
  assert.equal(values.get(key),proof);
  values.set('simple-study-v1',JSON.stringify({...original,changed:true}));
  assert.equal(await policy.verify({...cloud,revision:next}),false);
  values.set('simple-study-v1',JSON.stringify(original));
  values.set('simple-study-v1:userId','other-owner');
  assert.equal(await policy.verify({...cloud,revision:next}),false);
 }
});
test('earlier foreign approval checks only the exact owner marker and never reads private content',async()=>{
 const env=foreignFixture();
 const key='studylc-react:retained-legacy-copy:account-a';
 const proof=JSON.stringify({owner:'account-a',revision:first,digest:oldDigest(JSON.stringify(['foreign','other-owner']))});
 env.values.set(key,proof);
 const cloud=env.session.getSnapshot().cloud,policy=createLegacyCacheBaseline(env.storage);
 assert.equal(await policy.verify({...cloud,revision:next}),true);
 assert.equal(env.values.get(key),proof);
 env.values.set('simple-study-v1:userId','changed-owner');
 assert.equal(await policy.verify({...cloud,revision:next}),false);
 assert.equal(env.reads.includes('simple-study-v1'),false);
});


// Production enables automatic recovery; the conservative staging policy
// remains covered by the explicit-review tests above.
function automaticFixture({empty=false}={}){
 const env=reconciliationFixture({empty});
 const writer=createAccountStudyWriter({async rpc(name,input){
   env.writes.push(input);return {data:later,error:null};
 }},env.session,env.storage,createLegacyCacheBaseline(env.storage),true);
 return {...env,writer};
}
test('automatic production recovery leaves foreign browser data untouched and never reads it',async()=>{
 const env=foreignFixture();
 const writer=createAccountStudyWriter({async rpc(name,input){env.writes.push(input);return {data:next,error:null};}},env.session,env.storage,createLegacyCacheBaseline(env.storage),true);
 assert.equal((await writer.commit(first,snapshot=>({snapshot:{...snapshot,myWork:true}}))).status,'saved');
 assert.deepEqual(env.writes[0].p_state,{...original,myWork:true});
 assert.equal(env.values.get('simple-study-v1'),'unreadable private data');
 assert.equal(env.reads.includes('simple-study-v1'),false);
});
test('automatic production recovery accepts matching owned data despite a stale dirty flag',async()=>{
 const env=automaticFixture();
 assert.equal((await env.writer.commit(first,snapshot=>({snapshot:{...snapshot,myWork:true}}))).status,'saved');
 assert.equal(env.values.get('simple-study-v1'),JSON.stringify(original));
 assert.equal(env.writes[0].p_expected_updated_at,first);
 assert.equal(await createLegacyCacheBaseline(env.storage).verify(env.session.getSnapshot().cloud),true);
});
test('a clean older owned browser copy is retained while the latest cloud snapshot is edited',async()=>{
 const env=automaticFixture();
 env.values.set('simple-study-v1:dirty','0');
 const newer='2027-01-03T11:00:02.000000+00:00';
 const current={...original,addedByAnotherDevice:true};
 env.change({...env.session.getSnapshot(),cloud:{status:'ready',ownerId:'account-a',revision:newer,snapshot:current}});
 const writer=createAccountStudyWriter({async rpc(name,input){env.writes.push(input);return {data:'2027-01-03T11:00:03.000000+00:00',error:null};}},env.session,env.storage,createLegacyCacheBaseline(env.storage),true);
 assert.equal((await writer.commit(newer,snapshot=>({snapshot:{...snapshot,myWork:true}}))).status,'saved');
 assert.deepEqual(env.writes[0].p_state,{...current,myWork:true});
 assert.equal(env.values.get('simple-study-v1'),JSON.stringify(original));
});
test('same-revision owned offline changes merge with an independent new mutation in one guarded save',async()=>{
 const env=automaticFixture();
 const local={...original,settings:{theme:'dark'},localWork:true};
 env.values.set('simple-study-v1',JSON.stringify(local));
 const result=await env.writer.commit(first,snapshot=>({snapshot:{...snapshot,settings:{...snapshot.settings,weekStarts:'monday'},newWork:true}}));
 assert.equal(result.status,'saved');
 assert.deepEqual(env.writes[0].p_state,{...original,settings:{theme:'dark',weekStarts:'monday'},localWork:true,newWork:true});
 assert.equal(env.writes[0].p_expected_updated_at,first);
 assert.equal(env.values.get('simple-study-v1'),JSON.stringify(local));
 assert.equal(await createLegacyCacheBaseline(env.storage).verify(env.session.getSnapshot().cloud),true);
});
test('automatic recovery refuses overlapping changes, missing domains, unsigned guests and dirty divergent revisions',async()=>{
 for(const kind of ['overlap','missing','guest','diverged']){
   const env=automaticFixture();
   const local={...original,settings:{theme:'dark'}};
   if(kind==='missing')delete local.keep;
   if(kind==='guest'){env.values.delete('simple-study-v1:userId');env.values.delete('simple-study-v1:cloudRevision');}
   if(kind==='diverged')env.values.set('simple-study-v1:cloudRevision','2027-01-03T10:00:00.000000+00:00');
   env.values.set('simple-study-v1',JSON.stringify(local));
   const result=await env.writer.commit(first,snapshot=>({snapshot:{...snapshot,settings:{theme:'light'}}}));
   assert.equal(result.status,'rejected',kind);
   assert.equal(env.writes.length,0,kind);
   assert.equal(env.values.get('simple-study-v1'),JSON.stringify(local),kind);
 }
});
test('automatic merge preserves device data and never retries an uncertain server receipt',async()=>{
 const env=automaticFixture();
 const local={...original,settings:{theme:'dark'}};
 env.values.set('simple-study-v1',JSON.stringify(local));
 const writer=createAccountStudyWriter({async rpc(name,input){env.writes.push(input);return {data:null,error:'receipt lost'};}},env.session,env.storage,createLegacyCacheBaseline(env.storage),true);
 const mutate=snapshot=>({snapshot:{...snapshot,myWork:true}});
 assert.equal((await writer.commit(first,mutate)).status,'unconfirmed');
 assert.equal((await writer.commit(first,mutate)).status,'reload');
 assert.equal(env.writes.length,1);
 assert.equal(env.values.get('simple-study-v1'),JSON.stringify(local));
 assert.equal(await createLegacyCacheBaseline(env.storage).verify(env.session.getSnapshot().cloud),false);
});
test('a separate empty account can initialize without reading foreign data but cannot skip its own recovery backup',async()=>{
 const env=foreignFixture(true);
 const writer=createAccountStudyWriter({async rpc(name,input){env.writes.push(input);return {data:next,error:null};}},env.session,env.storage,createLegacyCacheBaseline(env.storage),true);
 env.values.set('simple-study-v1:recovery:account-a','{}');
 assert.equal((await writer.initialize()).status,'rejected');
 env.values.delete('simple-study-v1:recovery:account-a');
 assert.equal((await writer.initialize()).status,'saved');
 assert.equal(env.writes[0].p_expected_updated_at,null);
 assert.equal(env.reads.includes('simple-study-v1'),false);
 assert.equal(env.values.get('simple-study-v1'),'unreadable private data');
});
