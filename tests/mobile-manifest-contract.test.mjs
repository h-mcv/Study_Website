import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { createMobileManifest } from '../preview/mobile/manifest-contract.ts';

const legacy=JSON.parse(fs.readFileSync(new URL('../mobile/manifest.json',import.meta.url),'utf8'));
test('installed app preserves the original PWA ID, start URL and scope for each brand',()=>{
 for(const variant of ['lc','jc']){
  const manifest=createMobileManifest(variant,'installed');
  for(const key of ['id','start_url','scope','display'])assert.equal(manifest[key],legacy[key]);
  assert.equal(manifest.name,variant==='lc'?'StudyLC':'StudyJC');
  assert.equal(manifest.short_name,manifest.name);
  assert.deepEqual(manifest.icons.map(icon=>icon.sizes),['192x192','512x512']);
 }
});
test('preview app identity is separate and does not accidentally replace a legacy installation',()=>{
 const preview=createMobileManifest('lc','preview');
 assert.notEqual(preview.id,legacy.id);
 assert.equal(preview.name,'StudyLC Flashcards Preview');
 assert.equal(preview.start_url,legacy.start_url);
 assert.equal(preview.scope,legacy.scope);
 assert.throws(()=>createMobileManifest('hub','preview'));
 assert.throws(()=>createMobileManifest('lc',undefined));
});
