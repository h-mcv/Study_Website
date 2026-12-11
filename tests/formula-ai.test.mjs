import test from 'node:test';
import assert from 'node:assert/strict';
import {entries} from '../preview/src/features/formula/formula-catalogue.ts';
import {formulaSearchInput,decodeFormulaMatch,MAX_FORMULA_QUERY} from '../preview/src/features/formula/formula-ai.ts';
test('formula AI accepts only an exact catalogue id or null',()=>{
 for(const entry of entries)assert.equal(decodeFormulaMatch({id:entry.id}),entry);
 assert.equal(decodeFormulaMatch({id:null}),null);
 for(const value of [null,{},'circle-disc',{id:'missing'},{id:'circle-disc',page:999},{id:3},{id:'__proto__'}])assert.equal(decodeFormulaMatch(value),undefined);
});
test('formula AI sends bounded query and public catalogue without account data',()=>{
 assert.equal(formulaSearchInput('   '),undefined);
 assert.equal(formulaSearchInput('x'.repeat(MAX_FORMULA_QUERY+1)),undefined);
 const input=formulaSearchInput('  unfamiliar concept  ');
 const body=JSON.parse(input.text);
 assert.equal(body.query,'unfamiliar concept');
 assert.deepEqual(body.catalogue,entries.map(({id,name,section})=>({id,name,section})));
 assert.ok(input.system.length+input.text.length<=24000);
});
