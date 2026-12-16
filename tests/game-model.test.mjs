import test from 'node:test';
import assert from 'node:assert/strict';
import {ticWinner,ticComputer,freshDeck,startHigherLower,guessCard,start2048,move2048,plan2048,slideRow,canMove2048,startMines,revealMine,flagMine,chordMine,mineNeighbours,startSnake,snakeDirection,tickSnake,startMole,showMole,hideMole,hitMole,finishMole,startBlocks,blockShapes,canPlaceBlock,canPlaceAnyBlock,placeBlock} from '../preview/src/features/games/game-model.ts';
const random=()=>.2;
test('tic-tac-toe computer wins or blocks using the original priority',()=>{
 assert.equal(ticWinner(['X','X','X',null,null,null,null,null,null]),'X');
 assert.equal(ticComputer(['X','X',null,null,'O',null,null,null,null])[2],'O');
 assert.equal(ticComputer(['O','O',null,'X','X',null,null,null,null])[2],'O');
 assert.equal(ticComputer(Array(9).fill(null))[4],'O');
});
test('higher-lower deck identity, tie and correct guesses',()=>{
 assert.equal(new Set(freshDeck().map(c=>c.suit+c.rank)).size,52);
 assert.equal(startHigherLower(random).deck.length,51);
 const state={current:{rank:'A',value:1,suit:'♠'},deck:[{rank:'2',value:2,suit:'♥'},{rank:'A',value:1,suit:'♥'}],streak:0,status:'playing',message:''};
 const tie=guessCard(state,'higher');assert.equal(tie.streak,0);assert.equal(tie.status,'playing');
 const next=guessCard(tie,'higher');assert.equal(next.streak,1);assert.equal(next.status,'complete');assert.equal(state.deck.length,2);
});
test('2048 merges each tile at most once and adds a tile only on valid moves',()=>{
 assert.deepEqual(slideRow([2,2,2,2]),{row:[4,4,0,0],points:8});
 assert.deepEqual(slideRow([4,4,8,0]),{row:[8,8,0,0],points:8});
 const state={tiles:[2,2,0,0,...Array(12).fill(0)],score:0};
 const next=move2048(state,'left',random);assert.equal(next.score,4);assert.equal(next.tiles[0],4);
 assert.equal(next.tiles.filter(Boolean).length,2);assert.equal(state.tiles[0],2);
 const fixed={tiles:[2,0,0,0,...Array(12).fill(0)],score:0};
 assert.equal(move2048(fixed,'left',()=>{throw Error('Unexpected spawn');}),fixed);
 assert.equal(start2048(random).tiles.filter(Boolean).length,2);
 assert.equal(canMove2048(Array.from({length:16},(_,i)=>((i+Math.floor(i/4))%2)?2:4)),false);
});
test('minesweeper preserves first-click safety and flag state',()=>{
 const empty=startMines(),flagged=flagMine(empty,40);
 assert.equal(revealMine(flagged,40,random),flagged);
 const state=revealMine(empty,40,random);
 assert.equal(state.mines.length,10);assert.ok(state.revealed.includes(40));
 assert.ok(![40,...mineNeighbours(40)].some(n=>state.mines.includes(n)));
 assert.equal(revealMine(state,state.mines[0],random).status,'lost');
 assert.deepEqual(empty.mines,[]);
});

test('Snake preserves original settings, blocks reversal and distinguishes solid from wrap walls',()=>{
 const initial=startSnake(12,random);
 assert.equal(initial.body.length,3);assert.equal(initial.size,12);assert.ok(!initial.body.includes(initial.food));
 assert.equal(snakeDirection('right','left'),'right');
 const edge={...initial,body:[11,10,9],food:40};
 assert.equal(tickSnake(edge,'right',false,random).status,'lost');
 assert.equal(tickSnake(edge,'right',true,random).body[0],0);
 assert.equal(tickSnake({...initial,body:[13,12,24,25,26],direction:'right'},'down',false,random).status,'lost');
 assert.throws(()=>startSnake(10),/Invalid/);
});
test('Snake grows on food, keeps its old state intact and wins on a full board',()=>{
 const initial=startSnake(12,random);
 const eating={...initial,food:initial.body[0]+1};
 const next=tickSnake(eating,'right',false,random);
 assert.equal(next.body.length,4);assert.equal(next.score,1);assert.ok(!next.body.includes(next.food));assert.equal(eating.body.length,3);
 const almost={size:12,body:[142,...Array.from({length:142},(_,i)=>i)],direction:'right',food:143,score:140,status:'playing'};
 const win=tickSnake(almost,'right',false,()=>{throw Error('No empty cells');});
 assert.equal(win.status,'won');assert.equal(win.food,null);assert.equal(win.body.length,144);
 assert.equal(tickSnake(win,'right',false,random),win);
});
test('Whack-a-Mole scores only the active hole once, clears misses and ignores finished rounds',()=>{
 const waiting=startMole(),visible=showMole(waiting,()=>.99);
 assert.equal(visible.hole,8);assert.equal(hitMole(visible,0),visible);
 const hit=hitMole(visible,8);assert.equal(hit.score,1);assert.equal(hit.hole,null);assert.equal(hitMole(hit,8),hit);
 const missed=hideMole(showMole(hit,random));assert.equal(missed.score,1);assert.equal(missed.phase,'waiting');
 const finished=finishMole(missed);assert.equal(finished.phase,'finished');assert.equal(showMole(finished,random),finished);assert.equal(hitMole(finished,8),finished);
 assert.deepEqual(startMole(),waiting);
});

test('Block Blast preserves all original shapes and rejects occupied or out-of-bounds placements',()=>{
 assert.equal(blockShapes.length,16);
 const state=startBlocks(()=>0);
 assert.equal(state.pieces.length,3);assert.equal(state.grid.length,64);
 assert.equal(canPlaceBlock(state.grid,[[0,0],[0,1]],0,7),false);
 assert.equal(canPlaceBlock(state.grid,[[0,0]],-1,0),false);
 const next=placeBlock(state,0,0,0,()=>0);
 assert.equal(next.grid[0],0);assert.equal(next.score,1);assert.equal(next.pieces[0].used,true);
 assert.equal(placeBlock(next,1,0,0),next);assert.equal(state.grid[0],null);
});
test('Block Blast clears simultaneous rows and columns, scores both, and refills after three placements',()=>{
 const state=startBlocks(()=>0),grid=state.grid.map((_,i)=>i!==0&&(i<8||i%8===0)?1:null);
 const next=placeBlock({...state,grid},0,0,0,()=>0);
 assert.equal(next.score,17);assert.ok(next.grid.every(v=>v===null));
 const second=placeBlock(next,1,1,1,()=>0),third=placeBlock(second,2,2,2,()=>0);
 assert.ok(third.pieces.every(p=>!p.used));assert.equal(third.score,19);
 assert.equal(canPlaceAnyBlock(Array(64).fill(0),third.pieces),false);
});
test('Block Blast stops when all remaining pieces are blocked',()=>{
 const base=startBlocks(()=>0),grid=Array.from({length:64},(_,i)=>(i+Math.floor(i/8))%2===0?0:null);
 const piece={shape:[[0,0],[0,1]],color:2,used:false};
 const state={...base,grid,pieces:[base.pieces[0],piece,piece]};
 const next=placeBlock(state,0,0,1,()=>0);
 assert.equal(next.over,true);assert.equal(next.score,1);
 assert.equal(placeBlock(next,1,0,3),next);
});

test('Snake can enter its departing tail, but not another body segment',()=>{
 const state={size:12,body:[13,14,26,25],direction:'left',food:80,score:1,status:'playing'};
 const next=tickSnake(state,'down',false,()=>.2);assert.equal(next.status,'playing');assert.deepEqual(next.body,[25,13,14,26]);
 assert.equal(tickSnake({...state,body:[13,14,26,25,24]},'down',false,()=>.2).status,'lost');
});
test('Minesweeper chording requires matching flag count',()=>{
 const state={mines:[0,8,18,19,20,21,22,23,24,25],revealed:[10],flagged:[],status:'playing'};
 assert.equal(chordMine(state,10),state);
 const flagged={...state,flagged:[0,18,19,20]};
 const next=chordMine(flagged,10);assert.ok(next.revealed.length>1);assert.equal(next.status,'playing');
});

test('2048 motion plans conserve source tiles and match moves in every direction',()=>{
 const tiles=[2,2,2,2,0,4,0,4,8,0,8,0,16,16,32,32];
 const left=plan2048(tiles,'left');
 assert.deepEqual(left.tiles.slice(0,4),[4,4,0,0]);
 assert.deepEqual(left.motions.slice(0,4),[{from:0,to:0,value:2},{from:1,to:0,value:2},{from:2,to:1,value:2},{from:3,to:1,value:2}]);
 for(const direction of ['left','right','up','down']){
  const plan=plan2048(tiles,direction),sources=plan.motions.map(m=>m.from);
  assert.deepEqual(sources.slice().sort((a,b)=>a-b),tiles.flatMap((v,i)=>v?[i]:[]));
  const reconstructed=Array(16).fill(0);for(const m of plan.motions)reconstructed[m.to]+=m.value;
  assert.deepEqual(reconstructed,plan.tiles);
  assert.equal(plan.points,plan.merged.reduce((sum,i)=>sum+plan.tiles[i],0));
  const next=move2048({tiles,score:10},direction,()=>.2);
  assert.equal(next.score,10+plan.points);assert.equal(next.tiles.reduce((a,b)=>a+b,0),tiles.reduce((a,b)=>a+b,0)+2);
 }
 assert.equal(plan2048([2,...Array(15).fill(0)],'left').changed,false);
});
