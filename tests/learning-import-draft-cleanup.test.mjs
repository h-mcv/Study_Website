import assert from 'node:assert/strict';
import test from 'node:test';
import {clearImportDrafts} from '../preview/src/features/learning/import-draft-cleanup.ts';
const storage=keys=>{const map=new Set(keys);return {get length(){return map.size;},key:i=>[...map][i]??null,removeItem:k=>map.delete(k),map};};
test('source removal clears only its three import draft keys, including escaped material IDs',()=>{
 const owner='study-mode-checkpoint-v1:lc:account-one',foreign='study-mode-checkpoint-v1:jc:account-one';
 const keys=[owner+':indexed-import-v1:a%2Fb',owner+':private-import-v1:a%2Fb',owner+':question-import-v1:a%2Fb',owner+':private-import-v1:other',owner+':answer-draft-v1',foreign+':question-import-v1:a%2Fb'];
 const s=storage(keys);assert.equal(clearImportDrafts(s,owner,'a/b'),true);
 assert.deepEqual([...s.map],keys.slice(3));
 assert.equal(clearImportDrafts(s,owner),true);
 assert.deepEqual([...s.map],keys.slice(4));
});
test('failed cleanup reports failure and still tries other keys',()=>{
 const owner='owner',keys=[owner+':indexed-import-v1:a',owner+':private-import-v1:a',owner+':question-import-v1:a'];
 const s=storage(keys),remove=s.removeItem;s.removeItem=k=>{if(k===keys[1])throw Error('blocked');return remove(k);};
 assert.equal(clearImportDrafts(s,owner),false);
 assert.deepEqual([...s.map],[keys[1]]);
});
