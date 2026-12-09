import test from 'node:test';
import assert from 'node:assert/strict';
import {startJelly,launchJelly,relaunchJelly,stepJelly,jellyPosition,jellyFront,jellyPathLength,jellyLevels} from '../preview/src/features/games/jelly-model.ts';
test('all original levels contain 1296 valid pixels and six-item queues',()=>{
 assert.equal(jellyLevels.length,5);
 for(let i=0;i<5;i++){
  const state=startJelly(i,()=>.3);
  assert.equal(state.grid.length,1296);
  assert.equal(Object.values(state.counts).reduce((a,b)=>a+b,0),1296);
  assert.ok(state.grid.every(c=>jellyLevels[i].colors[c]));
  assert.equal(state.columns.length,5);
  assert.ok(state.columns.every(q=>q.length===6&&q.every(c=>state.counts[c]>0)));
 }
});
test('launch preserves old state and matching shots remove exposed pixels',()=>{
 const original=startJelly(0,()=>0);
 const state=launchJelly(original,0,()=>0);
 assert.equal(state.units.length,1);assert.equal(original.units.length,0);
 const target=0,color=state.grid[target];
 const next=stepJelly({...state,units:[{...state.units[0],color}],shots:[{target,unit:1,color,x:76,y:30,remaining:.01}]},.02,()=>.1);
 assert.equal(next.grid[target],null);assert.equal(next.score,10);assert.equal(next.units[0].points,19);
 assert.equal(state.grid[target],color);
 assert.equal(jellyFront(next.grid,'top',100,30),36);
});
test('units park and merge with matching colors, while a full bar rejects a sixth color',()=>{
 const initial=startJelly(0,()=>0),color=initial.grid[0];
 const unit=(id,slot,c=color)=>({id,color:c,slot,points:20,distance:jellyPathLength-.1,cooldown:1});
 let state=stepJelly({...initial,units:[unit(1,null)]},.05,()=>0);
 assert.equal(state.units[0].slot,0);
 state=stepJelly({...state,units:[...state.units,unit(2,null)]},.05,()=>0);
 assert.equal(state.units.length,1);assert.equal(state.units[0].points,40);
 assert.equal(relaunchJelly(state,0).units[0].slot,null);
 const colors=Object.keys(initial.counts);
 state=stepJelly({...initial,units:[...colors.slice(0,5).map((c,i)=>unit(i+1,i,c)),unit(6,null,colors[5])]},.05,()=>0);
 assert.equal(state.status,'lost');
 assert.deepEqual(jellyPosition(0),jellyPosition(jellyPathLength));
});
