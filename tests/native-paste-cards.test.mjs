import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePastedCards} from '../preview/src/features/flashcards/paste-cards.ts';
test('earlier supported paste separators remain usable without silently dropping malformed rows',()=>{
 assert.deepEqual(parsePastedCards('one\tone answer\ntwo - two answer\nthree – three answer\nfour,four answer\nfive:five answer').cards.map(c=>c.front),['one','two','three','four','five']);
 assert.deepEqual(parsePastedCards('valid\tanswer\ninvalid\nextra\ttab\there').invalid,[2,3]);
 assert.equal(parsePastedCards(Array.from({length:201},(_,i)=>'Q'+i+'\tA').join('\n')).tooLarge,true);
});
