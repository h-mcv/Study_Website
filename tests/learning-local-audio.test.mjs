import assert from 'node:assert/strict';
import test from 'node:test';
import {MAX_LOCAL_AUDIO_BYTES,validateLocalAudio,audioPracticeMethod} from '../preview/src/features/learning/local-practice-audio.ts';
test('only bounded supported local audio recordings enter the player',()=>{
 const valid={name:'recording.mp3',type:'audio/mpeg',size:1024};
 assert.equal(validateLocalAudio(valid),null);
 assert.equal(validateLocalAudio({...valid,name:'lesson.M4A',type:''}),null);
 assert.equal(validateLocalAudio({...valid,name:'lesson.wav',type:'application/octet-stream'}),null);
 assert.ok(validateLocalAudio({...valid,size:0}));
 assert.ok(validateLocalAudio({...valid,size:MAX_LOCAL_AUDIO_BYTES+1}));
 assert.ok(validateLocalAudio({...valid,size:NaN}));
 assert.ok(validateLocalAudio({...valid,type:'text/html'}));
 assert.ok(validateLocalAudio({...valid,type:'',name:'lesson.html'}));
 assert.equal(audioPracticeMethod('listening'),true);
 assert.equal(audioPracticeMethod('music-listening'),true);
 assert.equal(audioPracticeMethod('speaking'),false);
});
