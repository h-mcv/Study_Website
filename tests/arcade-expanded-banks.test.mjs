import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDLE_ANSWERS, WORDLE_GUESSES, CONNECTIONS_PUZZLES, CROSSWORD_BANK } from '../preview/src/features/games/word-puzzle-data.ts';
import { WORDASSOC_CLASSIC_LEVELS, WORDASSOC_SUBJECTS } from '../preview/src/features/games/association-data.ts';
import { generateCrossword, crossCells, startConnections, connectionGroups, submitConnections, startWordGame, submitWord } from '../preview/src/features/games/word-puzzle-model.ts';
import { startAssociation, sortAssociation, associationComplete } from '../preview/src/features/games/association-model.ts';
const seeded=(seed)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
test('Wordle answer pool is unique, valid and accepted',()=>{
 const allowed=new Set(WORDLE_GUESSES);
 assert.ok(WORDLE_ANSWERS.length>=2365);
 assert.equal(new Set(WORDLE_ANSWERS).size,WORDLE_ANSWERS.length);
 for(const word of WORDLE_ANSWERS){assert.match(word,/^[A-Z]{5}$/);assert.ok(allowed.has(word),word);}
 for(let i=0;i<40;i++){const state=startWordGame(seeded(i+1));assert.equal(submitWord(state,state.answer).status,'won');}
});
test('Every Connections puzzle has four disjoint groups of four and can be completed',()=>{
 assert.ok(CONNECTIONS_PUZZLES.length>=32);
 CONNECTIONS_PUZZLES.forEach((p,index)=>{
  assert.equal(p.groups.length,4);
  const words=p.groups.flatMap(g=>{assert.equal(g.words.length,4);assert.ok(g.name);return g.words;});
  assert.equal(new Set(words).size,16);
  let state=startConnections(()=>((index+.5)/CONNECTIONS_PUZZLES.length));
  assert.equal(state.puzzle,index);
  for(const g of connectionGroups(state))state=submitConnections(state,g.words);
  assert.equal(state.status,'won');
 });
});
test('Crossword bank is unique and seeded boards have internally consistent crossings',()=>{
 assert.ok(CROSSWORD_BANK.length>=261);
 assert.equal(new Set(CROSSWORD_BANK.map(e=>e.word)).size,CROSSWORD_BANK.length);
 for(const e of CROSSWORD_BANK){assert.match(e.word,/^[A-Z]+$/);assert.ok(e.clue.trim());}
 for(let i=1;i<=30;i++){
  const puzzle=generateCrossword(seeded(i));assert.ok(puzzle,'seed '+i);
  assert.ok(puzzle.words.length>=9);assert.ok(puzzle.width<=16&&puzzle.height<=16);
  const occupied=new Set();for(const word of puzzle.words)crossCells(word).forEach((key,j)=>{assert.equal(puzzle.solution.get(key),word.word[j]);const id=word.dir+':'+key;assert.ok(!occupied.has(id),'Same-direction overlapping clue');occupied.add(id);});
 }
});
test('New association levels have stable IDs, distinct cards and are playable to completion',()=>{
 const levels=[...WORDASSOC_CLASSIC_LEVELS,...WORDASSOC_SUBJECTS.flatMap(s=>s.levels)];
 assert.equal(new Set(levels.map(l=>l.id)).size,levels.length);
 const fresh=levels.filter(l=>l.id.startsWith('extra-'));assert.equal(fresh.length,26);
 for(const level of fresh){
  assert.equal(level.categories.length,4);
  const words=level.categories.flatMap(c=>c.words.map(w=>typeof w==='string'?w:w[0]));
  assert.equal(new Set(words).size,words.length);
  let state=startAssociation(level,seeded(10));
  for(let i=0;i<words.length;i++){const p=state.piles.findIndex(p=>p.length>0);assert.ok(p>=0);const card=state.piles[p].at(-1);state=sortAssociation(state,p,card.category);}
  assert.equal(associationComplete(state),true);
 }
});
