import test from 'node:test';
import assert from 'node:assert/strict';
import {SOUND_CUES} from '../preview/src/features/games/krillion-sound.ts';
import {SOUND_CUES as oldSound} from '../openkrillion/sound.js';
import {DROP_MS,easeInOut} from '../preview/src/features/games/krillion-motion.ts';
import {DROP_MS as oldDrop,easeInOut as oldEase} from '../openkrillion/presentation.js';
test('typed presentation keeps every original audio cue and motion parameter',()=>{
 assert.deepEqual(SOUND_CUES,oldSound);assert.deepEqual(DROP_MS,oldDrop);
 for(let i=0;i<=100;i++)assert.equal(easeInOut(i/100),oldEase(i/100));
});
