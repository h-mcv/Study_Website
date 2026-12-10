import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyPreviewLink} from '../preview/src/ui/legacy-preview-link.ts';
test('only an isolated preview may link to the matching old canonical site',()=>{
 for(const site of ['studylc','studyjc','speedystudy']){
  const origin='https://'+site+'.vercel.app';
  assert.equal(legacyPreviewLink(origin+'/maths-helper','http://127.0.0.1:4173'),origin+'/maths-helper');
  assert.equal(legacyPreviewLink(origin+'/maths-helper',origin),null);
  assert.equal(legacyPreviewLink(origin+'/maths-helper','https://studyjc.vercel.app'),null);
 }
 for(const target of ['http://studylc.vercel.app','https://evil.example/','javascript:alert(1)','https://user:pass@studylc.vercel.app/','/relative'])assert.equal(legacyPreviewLink(target,'http://127.0.0.1:4173'),null);
 assert.equal(legacyPreviewLink('https://studylc.vercel.app'),null);
});
