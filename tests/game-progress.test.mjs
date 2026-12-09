import test from 'node:test';
import assert from 'node:assert/strict';
import {applyGameProgressCommand,readGameProgress} from '../preview/src/features/games/game-progress.ts';
const base={settings:{gameLbHidden:true},gameHighScores:{snake:20,unknown:99},gameWins:{wordassoc:3,tictactoe:4,unknown:17},gameSettings:{snake:{speed:'fast',walls:'solid',future:true},wordassoc:{completed:['classic-1','future-level'],future:'keep'},other:{a:1}},unrelated:{keep:true}};
test('game record commands retain legacy keys and never lower high scores',()=>{
 const next=applyGameProgressCommand(base,{gameId:'snake',score:40,preferences:{walls:'wrap'},expectedPreferences:{walls:'solid'}}).snapshot;
 assert.deepEqual(next.gameHighScores,{snake:40,unknown:99});
 assert.deepEqual(next.gameSettings,{...base.gameSettings,snake:{speed:'fast',walls:'wrap',future:true}});
 assert.equal(applyGameProgressCommand(next,{gameId:'snake',score:30}).snapshot,next);
 assert.deepEqual(next.settings,base.settings);assert.deepEqual(next.unrelated,base.unrelated);
 assert.ok(applyGameProgressCommand(next,{gameId:'snake',preferences:{walls:'solid'},expectedPreferences:{walls:'solid'}}).error);
 assert.ok(applyGameProgressCommand(base,{gameId:'snake',score:-1}).error);
 assert.ok(applyGameProgressCommand(base,{gameId:'snake',preferences:{speed:'evil'},expectedPreferences:{speed:'fast'}}).error);
 assert.ok(applyGameProgressCommand(base,{gameId:'wordle',score:9}).error);
 assert.ok(applyGameProgressCommand({...base,gameHighScores:[]},{gameId:'snake',score:40}).error);
});
test('win increments reject stale or duplicate submissions; unique level completions merge',()=>{
 const command={gameId:'tictactoe',expectedWins:4,addWins:2};
 const next=applyGameProgressCommand(base,command).snapshot;
 assert.equal(next.gameWins.tictactoe,6);assert.ok(applyGameProgressCommand(next,command).error);
 const levels=applyGameProgressCommand(next,{gameId:'wordassoc',completedLevels:['classic-1','classic-2','classic-3']}).snapshot;
 assert.deepEqual(levels.gameSettings.wordassoc,{completed:['classic-1','future-level','classic-2','classic-3'],future:'keep'});
 assert.equal(levels.gameWins.wordassoc,4);
 assert.equal(applyGameProgressCommand(levels,{gameId:'wordassoc',completedLevels:['classic-2']}).snapshot,levels);
 assert.equal(readGameProgress(levels,'wordassoc').completedLevels.length,4);
 assert.ok(applyGameProgressCommand(base,{gameId:'wordassoc',addWins:1,expectedWins:3}).error);
 assert.equal(base.gameWins.tictactoe,4);
});
