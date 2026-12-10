import test from 'node:test';
import assert from 'node:assert/strict';
import {adminPatchKeys,reviewAdminPatch,validAdminPatch,validAdminRevision} from '../preview/src/data/admin-state-patch.ts';
import {adminMutationBody} from '../preview/src/data/admin-reader.ts';
const revision='2026-12-10T17:35:12.123456+00:00';
const state={settings:{theme:'light'},tasks:[{id:'one'}],total:0};
test('review retains exact microsecond revision and validates one existing field',()=>{
 assert.deepEqual(adminPatchKeys(state),['settings','tasks','total']);
 const result=reviewAdminPatch(state,revision,'settings','{"theme":"dark"}');
 assert.equal(result.status,'ready');
 assert.deepEqual(result.review.patch,{settings:{theme:'dark'}});
 assert.equal(result.review.revision,revision);
 assert.deepEqual(state.settings,{theme:'light'});
 assert.deepEqual(adminMutationBody({action:'patch-state-verified',userId:'other',expectedRevision:revision,patch:result.review.patch},'owner'),{action:'patch-state-verified',userId:'other',expectedRevision:revision,patch:{settings:{theme:'dark'}}});
 assert.equal(adminMutationBody({action:'patch-state-verified',userId:'owner',expectedRevision:revision,patch:result.review.patch},'owner'),null);
});
test('refuse invalid revision, no-op, incorrect shape, overflow, nested dangerous keys and unknown field',()=>{
 for(const [key,json,rev] of [['tasks','{}',revision],['unknown','[]',revision],['settings','{"theme":"light"}',revision],['settings','{"theme":"dark"}','bad'],['total','1e309',revision],['settings','{"__proto__":{"bad":true}}',revision]]){
  assert.equal(reviewAdminPatch(state,rev,key,json).status,'invalid');
 }
 assert.equal(validAdminRevision(revision),true);
 assert.equal(validAdminPatch({settings:{},tasks:[]}),false);
 assert.equal(validAdminPatch({total:Infinity}),false);
 assert.equal(validAdminPatch(JSON.parse('{"__proto__":{}}')),false);
});
