import test from 'node:test';
import assert from 'node:assert/strict';
import {ticWinner,ticComputer,freshDeck,startHigherLower,guessCard,start2048,move2048,slideRow,canMove2048,startMines,revealMine,flagMine,mineNeighbours} from '../preview/src/features/games/game-model.ts';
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
