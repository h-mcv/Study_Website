import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerMatches, conjugateIrish, conjugateSpanish, irishChoices } from '../preview/src/features/tools/conjugation.ts';

test('Irish irregular base forms and exact accent-aware checking',()=>{
  assert.equal(irishChoices.length,11);
  assert.deepEqual(conjugateIrish(' BÍ ').map(x=>x.answer),['bhí','tá','beidh']);
  for(const verb of irishChoices)assert.equal(conjugateIrish(verb).length,3);
  assert.throws(()=>conjugateIrish('unknown'));
  assert.equal(answerMatches('BI\u0301','bí'),true);
  assert.equal(answerMatches('bi','bí'),false);
  assert.equal(answerMatches("d'ith",'d’ith'),true);
});
test('Spanish supported regular and irregular examples retain accents',()=>{
  assert.deepEqual(conjugateSpanish('hablar','present').map(x=>x.answer),['hablo','hablas','habla','hablamos','habláis','hablan']);
  assert.equal(conjugateSpanish('tener','present')[0].answer,'tengo');
  assert.equal(conjugateSpanish('ir','preterite')[0].answer,'fui');
  assert.equal(conjugateSpanish('ser','imperfect')[3].answer,'éramos');
  assert.equal(conjugateSpanish('hacer','future')[0].answer,'haré');
  assert.equal(conjugateSpanish('comer','preterite')[0].answer,'comí');
  assert.throws(()=>conjugateSpanish('tener','preterite'));
  assert.throws(()=>conjugateSpanish('inventar','future'));
  assert.equal(conjugateSpanish('inventar','future',true)[0].answer,'inventaré');
  assert.throws(()=>conjugateSpanish('ar','present',true));
  assert.throws(()=>conjugateSpanish('hola','present'));
  assert.equal(answerMatches('hablais','habláis'),false);
});
