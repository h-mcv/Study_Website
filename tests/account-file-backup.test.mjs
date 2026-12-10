import assert from 'node:assert/strict';
import test from 'node:test';
import {parseStudyBackupFile,maxBackupFileBytes} from '../preview/src/data/study-file-backup.ts';
import {createAccountStudyWriter} from '../preview/src/data/account-study-writer.ts';

const first='2026-01-03T00:00:00.123400Z',next='2026-01-03T00:00:00.123401Z';
const owner='account-a';
const deck={id:'file-deck',topic:'Recovered terms',subjectId:'maths',cards:[{id:'file-card',front:'Question',back:'Answer',unknown:42}]};
const source={settings:{onboarded:true},subjects:[{id:'maths'}],events:[],tasks:[],flashcardDecks:[deck],unknown:{keep:true}};
const existing={settings:{theme:'dark'},subjects:[{id:'maths'}],events:[{id:'current-event'}],tasks:[],flashcardDecks:[],unknown:{current:true}};
function fixture(empty=false){
 let state={status:'account',accountId:owner,cloud:empty?{status:'absent'}:{status:'ready',ownerId:owner,revision:first,snapshot:existing}};
 const calls=[],values=new Map();
 let receipt={data:next,error:null};
 const session={getSnapshot:()=>state,refreshAccount:()=>true,acceptConfirmedWrite(previous,snapshot,revision){
  if(previous!==state)return false;
  state={...state,cloud:{status:'ready',ownerId:owner,revision,snapshot}};
  return true;
 }};
 const writer=createAccountStudyWriter({async rpc(name,payload){calls.push(payload);return receipt;}},session,{getItem:key=>values.get(key)??null});
 return {writer,session,calls,values,change:value=>state=value,respond:value=>receipt=value,
  review:()=>writer.reviewFileBackup(JSON.stringify(source),session.getSnapshot())};
}
test('file parser preserves valid legacy fields, rejects dangerous keys and excessive input',()=>{
 assert.deepEqual(parseStudyBackupFile(JSON.stringify(source)),{snapshot:source,full:true});
 assert.equal(parseStudyBackupFile('not JSON'),null);
 assert.equal(parseStudyBackupFile('{"settings":{"__proto__":{}}}'),null);
 assert.equal(parseStudyBackupFile('{"settings":{"constructor":{}}}'),null);
 assert.equal(parseStudyBackupFile('{"settings":{},"nested":'+'['.repeat(90)+'null'+']'.repeat(90)+'}'),null);
 assert.equal(parseStudyBackupFile('x'.repeat(maxBackupFileBytes+1)),null);
 assert.equal(parseStudyBackupFile('{"settings":{},"events":[],"tasks":{} }').full,false);
});
test('full file import into empty account is insert-only and preserves complete snapshot',async()=>{
 const env=fixture(true);
 const review=env.review();
 assert.equal(review.full,true);
 assert.equal(review.destination,'empty');
 assert.equal((await env.writer.restoreFileBackup({...review})).status,'superseded');
 assert.equal((await env.writer.restoreFileBackup(review)).status,'saved');
 assert.deepEqual(env.calls,[{p_user_id:owner,p_expected_updated_at:null,p_state:source}]);
 assert.deepEqual(env.session.getSnapshot().cloud.snapshot,source);
 assert.equal((await env.writer.restoreFileBackup(review)).status,'superseded');
});
test('file restore never skips existing device work or incomplete backup',async()=>{
 const env=fixture(true);
 const review=env.review();
 env.values.set('simple-study-v1:recovery:'+owner,JSON.stringify(source));
 assert.equal((await env.writer.restoreFileBackup(review)).status,'rejected');
 env.values.clear();
 env.values.set('simple-study-v1',JSON.stringify(source));
 assert.equal((await env.writer.restoreFileBackup(review)).status,'rejected');
 env.values.clear();
 const incomplete=env.writer.reviewFileBackup('{"settings":{},"flashcardDecks":[]}',env.session.getSnapshot());
 assert.equal((await env.writer.restoreFileBackup(incomplete)).status,'rejected');
 assert.equal(env.calls.length,0);
});
test('existing account file recovery appends selected independent private decks only',async()=>{
 const env=fixture();
 const review=env.review();
 assert.deepEqual(review.independentDecks,[{id:deck.id,topic:deck.topic}]);
 assert.equal((await env.writer.restoreFileBackup(review)).status,'rejected');
 assert.equal((await env.writer.restoreFileBackup(review,[deck.id,deck.id])).status,'rejected');
 assert.equal((await env.writer.restoreFileBackup(review,[deck.id])).status,'saved');
 assert.deepEqual(env.calls,[{p_user_id:owner,p_expected_updated_at:first,p_state:{...existing,flashcardDecks:[{...deck,isPrivate:true}]}}]);
});
test('stale reviews and unconfirmed receipts never dispatch automatic retries',async()=>{
 const env=fixture(true);
 const review=env.review();
 env.change({...env.session.getSnapshot()});
 assert.equal((await env.writer.restoreFileBackup(review)).status,'superseded');
 const current=env.review();
 env.respond({data:null,error:'Lost receipt'});
 assert.equal((await env.writer.restoreFileBackup(current)).status,'unconfirmed');
 assert.equal((await env.writer.restoreFileBackup(current)).status,'reload');
 assert.equal(env.calls.length,1);
});
