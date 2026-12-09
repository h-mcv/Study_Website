import test from 'node:test';
import assert from 'node:assert/strict';
import {WORDASSOC_CLASSIC_LEVELS,WORDASSOC_SUBJECTS} from '../preview/src/features/games/association-data.ts';
import {startAssociation,sortAssociation,undoAssociation,associationComplete,startUltimate,ultimateLegalBoards,ultimateMove,ultimateWinner} from '../preview/src/features/games/association-model.ts';
test('all original association levels can be solved without dropping cards',()=>{
 for(const level of [...WORDASSOC_CLASSIC_LEVELS,...WORDASSOC_SUBJECTS.flatMap(s=>s.levels)]){
  let state=startAssociation(level,()=>.4);
  const total=level.categories.reduce((n,c)=>n+c.words.length,0);
  assert.equal(state.stock.length+state.piles.flat().length,total);
  for(let i=0;i<total;i++){const pile=state.piles.findIndex(p=>p.length),card=state.piles[pile].at(-1);assert.equal(sortAssociation(state,pile,(card.category+1)%level.categories.length),state);const next=sortAssociation(state,pile,card.category);assert.deepEqual(undoAssociation(next),state);state=next;}
  assert.ok(associationComplete(state));assert.equal(state.moves,total);
 }
});
test('ultimate forces the destination board, refuses illegal moves and finds a winner',()=>{
 let s=startUltimate();assert.equal(ultimateLegalBoards(s).length,9);
 s=ultimateMove(s,0,4);assert.deepEqual(ultimateLegalBoards(s),[4]);assert.equal(s.turn,'O');
 assert.equal(ultimateMove(s,1,1),s);
 s=ultimateMove(s,4,0);assert.deepEqual(ultimateLegalBoards(s),[0]);
 assert.equal(ultimateMove(s,0,4),s);
 const cells=startUltimate().cells;
 for(let big=0;big<3;big++)for(let i=0;i<3;i++)cells[big*9+i]='X';
 assert.equal(ultimateWinner(cells),'X');assert.deepEqual(ultimateLegalBoards({...s,cells}),[]);
});
