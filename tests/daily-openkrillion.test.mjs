import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyGame,dailyPrefix,dailyPhase,dailyRemaining} from '../preview/src/features/games/daily-openkrillion.ts';
import {BANK} from '../openkrillion/bank.js';
test('daily game persists original-compatible scores, deterministic resume, and paused time',async()=>{
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};let time=Date.parse('2026-12-09T12:00:00Z');
 const game=dailyGame(storage,'ok:',()=>time);assert.equal(await game.resume(),null);
 let run=await game.start();assert.equal(dailyPhase(run,time),'preview');assert.equal(dailyRemaining(run,time),25);assert.equal((await game.start()).runId,run.runId);
 run=await game.pause(run,true);time+=60000;assert.equal(dailyPhase(run,time),'paused');run=await game.pause(run,false);time=run.roundStart;
 for(let i=0;i<7;i++){const prompt=BANK.find(p=>p.id===run.prompts[i].id);run=(await game.answer(run,prompt.answers[0].answer,false,true)).state;assert.ok(run);if(i<6){run=await game.next(run);time=run.roundStart;}}
 assert.equal(run.completed,true);assert.equal(run.results.length,7);assert.equal(JSON.parse(values.get('ok:local-runs'))[run.runId].mode,'daily');
 assert.equal((await dailyGame(storage,'ok:',()=>time).resume()).score,run.score);assert.equal((await game.review(run)).prompts.length,7);
 assert.equal(dailyPrefix('https://studylc.vercel.app','lc'),'ok:');assert.notEqual(dailyPrefix('https://preview.example.test','lc'),'ok:');
 time+=86400000;assert.equal(await game.resume(),null);
});
test('malformed legacy storage is never overwritten',async()=>{let writes=0;const game=dailyGame({getItem:()=>'{ "broken": true }',setItem:()=>writes++},'ok:');await assert.rejects(game.start());assert.equal(writes,0);});
