import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalGameApi as legacy} from '../openkrillion/backend.js';
import {BANK as oldBank} from '../openkrillion/bank.js';
import * as oldRules from '../openkrillion/rules.js';
import {createLocalGameApi,remainingDiveSeconds} from '../preview/src/features/games/krillion-backend.ts';
import {BANK} from '../preview/src/features/games/krillion-bank.ts';
import * as rules from '../preview/src/features/games/krillion-rules.ts';
function fixture(){const values=new Map();let time=Date.parse('2026-12-10T12:00:00Z');return {values,storage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},now:()=>time,advance:v=>time=v};}
test('native bank and daily seed preserve the legacy data and score rules',async()=>{
 assert.deepEqual(BANK,oldBank);assert.deepEqual(rules.TIERS,oldRules.TIERS);assert.deepEqual(rules.BANDS,oldRules.BANDS);
 const f=fixture(),old=legacy(f.storage,'ok:',true,f.now),native=createLocalGameApi(f.storage,'ok:',f.now);
 for(const date of ['2026-03-08T12:00:00Z','2026-11-01T12:00:00Z','2026-12-10T12:00:00Z']){
  f.advance(Date.parse(date));assert.deepEqual(await native('today'),await old('today'));
 }
 for(const p of BANK)for(const a of p.answers){
  assert.deepEqual(rules.matchAnswer(a.answer,p.answers),oldRules.matchAnswer(a.answer,p.answers));
 }
});
test('existing legacy daily and practice runs resume in native engine and remain readable after rollback',async()=>{
 const f=fixture(),old=legacy(f.storage,'ok:',true,f.now),native=createLocalGameApi(f.storage,'ok:',f.now);
 const daily=await old('start',{practice:false}),practice=await old('start',{practice:true});
 assert.deepEqual(await native('resume'),daily);
 assert.deepEqual(await native('state?run='+practice.runId),practice);
 let run=await native('pause',{runId:daily.runId,paused:true});
 assert.equal(remainingDiveSeconds(run,f.now()+100000),25);
 f.advance(f.now()+60000);run=await native('pause',{runId:daily.runId,paused:false});
 assert.equal(run.roundStart,f.now()+3000);
 for(let i=0;i<7;i++){
  f.advance(run.roundStart);
  const prompt=BANK.find(p=>p.id===run.prompts[i].id);
  const answer=prompt.answers[0].answer;
  const result=await native('answer',{runId:run.runId,round:i,answer,confirm:true});
  assert.equal(result.state.round,i+1);
  assert.deepEqual(await old('state?run='+run.runId),result.state);
  run=result.state;
  if(i<6)run=await native('next',{runId:run.runId});
 }
 assert.deepEqual(await native('review?run='+run.runId),await old('review?run='+run.runId));
 assert.equal(rules.shareText(run.dayNumber,run.results),oldRules.shareText(run.dayNumber,run.results));
 assert.equal(run.completed,true);
});
test('malformed legacy storage and missing write confirmation fail closed',async()=>{
 for(const raw of ['{broken','[]','{"unknown":true}']){
  let writes=0;const api=createLocalGameApi({getItem:()=>raw,setItem:()=>writes++});
  await assert.rejects(api('start',{practice:false}));assert.equal(writes,0);
 }
 const api=createLocalGameApi({getItem:()=>null,setItem:()=>{}});
 await assert.rejects(api('start',{practice:true}),/could not be verified/);
});
test('preview, paused and expired countdowns clamp to the original 25 seconds',()=>{
 assert.equal(remainingDiveSeconds(null,1000),25);
 assert.equal(remainingDiveSeconds({roundStart:4000,pausedAt:null},1000),25);
 assert.equal(remainingDiveSeconds({roundStart:4000,pausedAt:9000},100000),20);
 assert.equal(remainingDiveSeconds({roundStart:4000,pausedAt:null},30000),0);
});
