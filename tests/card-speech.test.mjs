import test from 'node:test';
import assert from 'node:assert/strict';
import {speakLocalTerm} from '../preview/src/features/flashcards/card-speech.ts';
test('term speech selects a local voice only and never forwards text to a remote voice',()=>{
 const local={localService:true,default:false,lang:'en-IE'},remote={localService:false,default:true,lang:'en-US'};
 const spoken=[];let cancels=0;
 const engine={getVoices:()=>[remote,local],speak:u=>spoken.push(u),cancel:()=>cancels++};
 assert.equal(speakLocalTerm('  Two plus two  ',engine,text=>({text})),true);
 assert.deepEqual(spoken,[{text:'Two plus two',voice:local,lang:'en-IE'}]);assert.equal(cancels,1);
 assert.equal(speakLocalTerm('private card',{...engine,getVoices:()=>[remote]},text=>({text})),false);
 assert.equal(speakLocalTerm('x'.repeat(501),engine,text=>({text})),false);
 assert.equal(speakLocalTerm('',engine,text=>({text})),false);
 assert.equal(spoken.length,1);
});
