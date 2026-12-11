import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateWord,startWordGame,submitWord,candidateWords,wordSuggestions,wordEntropy,wordGuessRating,wordleBotAnalysis,startConnections,connectionGroups,submitConnections,generateCrossword,crossCells} from '../preview/src/features/games/word-puzzle-model.ts';
test('Wordle accounts for repeated letters and validates guesses',()=>{
 assert.deepEqual(evaluateWord('ALLEY','APPLE'),['correct','present','absent','present','absent']);
 const start=startWordGame(()=>0);
 assert.throws(()=>submitWord(start,'ZZZZZ'));
 const win=submitWord(start,start.answer);
 assert.equal(win.status,'won');assert.equal(start.guesses.length,0);
 assert.deepEqual(candidateWords(win.guesses),[start.answer]);
 assert.equal(wordSuggestions(['APPLE','ALLEY','AMPLE']).length,3);
 let lost={...start,answer:'APPLE'};
 for(let i=0;i<6;i++)lost=submitWord(lost,'ALLEY');
 assert.equal(lost.status,'lost');
});
test('Connections preserves the four groups and four mistake limit',()=>{
 let game=startConnections(()=>0);
 assert.equal(new Set(game.tiles).size,16);
 const groups=connectionGroups(game);
 assert.equal(submitConnections(game,game.tiles.slice(0,3)),game);
 for(const group of groups)game=submitConnections(game,group.words);
 assert.equal(game.status,'won');assert.deepEqual(game.tiles,[]);
 let lost=startConnections(()=>0);
 const incorrect=connectionGroups(lost).map(g=>g.words[0]);
 for(let i=0;i<4;i++)lost=submitConnections(lost,incorrect);
 assert.equal(lost.status,'lost');
});
test('crossword generates a bounded connected grid with consistent intersections',()=>{
 let seed=814;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<4;i++){
  const p=generateCrossword(random);assert.ok(p);
  assert.ok(p.width<=16&&p.height<=16&&p.words.length>=9);
  for(const w of p.words)assert.equal(crossCells(w).map(k=>p.solution.get(k)).join(''),w.word);
  const remaining=new Set(p.words.slice(1)),connected=new Set(crossCells(p.words[0]));
  let progress=true;
  while(progress){progress=false;for(const w of remaining){if(crossCells(w).some(k=>connected.has(k))){crossCells(w).forEach(k=>connected.add(k));remaining.delete(w);progress=true;}}}
  assert.equal(remaining.size,0);
 }
});

test('Wordle Bot restores original guess ratings using candidates before each guess',()=>{
 const answers=['APPLE','AMPLE','ALLEY','ANGLE'],pool=[...answers,'CRANE'];
 const first={word:'ALLEY',result:evaluateWord('ALLEY','APPLE')};
 const second={word:'APPLE',result:evaluateWord('APPLE','APPLE')};
 const result=wordleBotAnalysis([first,second],answers,pool);
 assert.equal(result.reviews[0].before,4);
 assert.equal(result.reviews[0].bits,wordEntropy('ALLEY',answers));
 assert.equal(result.reviews[0].bestBits,wordSuggestions(answers,pool)[0].bits);
 assert.equal(result.reviews[1].before,result.reviews[0].after);
 assert.equal(result.reviews[1].rating,'Correct!');
 assert.deepEqual(result.candidates,['APPLE']);
 assert.equal(wordGuessRating(0,0,false),'Forced');
 assert.equal(wordGuessRating(9.8,10,false),'Best');
 assert.equal(wordGuessRating(8,10,false),'Great');
 assert.equal(wordGuessRating(5.5,10,false),'Good');
 assert.equal(wordGuessRating(3,10,false),'OK');
 assert.equal(wordGuessRating(2,10,false),'Weak');
 assert.equal(wordEntropy('ALLEY',['APPLE']),0);
});
