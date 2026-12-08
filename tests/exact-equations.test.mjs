import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFraction as f, fractionText,quadratic,simultaneous} from '../preview/src/features/tools/exact-equations.ts';
import {elements,periodicPos} from '../preview/src/features/tools/periodic-data.ts';
const q=(...args)=>quadratic(...args.map(f));
const s=(...args)=>simultaneous(...args.map(f));
test('exact fractions and equations',()=>{assert.equal(fractionText(f('2.5/-3')),'-5/6');assert.throws(()=>f('1/0'));assert.deepEqual(q('1','-5','6').roots.map(r=>r.exact),['3','2']);assert.deepEqual(q('1','0','-2').roots.map(r=>r.exact),['√2','−√2']);assert.deepEqual(q('1','0','1').roots.map(r=>r.exact),['i','−i']);assert.equal(q('0','0','1').kind,'none');assert.equal(q('0','0','0').kind,'all');assert.equal(q('0','2','-1').roots[0].exact,'1/2');assert.equal(q('1','2','1').roots.length,1);const r=s('2','1','5','1','-1','1');assert.equal(fractionText(r.x),'2');assert.equal(fractionText(r.y),'1');assert.equal(s('0','0','1','0','0','2').kind,'none');assert.equal(s('1','2','3','2','4','6').kind,'all');assert.equal(s('1','2','3','2','4','5').kind,'none');});
test('all 118 legacy element positions unique',()=>{assert.equal(elements.length,118);assert.equal(new Set(elements.map(e=>e.sym)).size,118);assert.equal(new Set(elements.map(e=>JSON.stringify(periodicPos(e.z)))).size,118);assert.deepEqual(periodicPos(57),{row:8,col:4});assert.deepEqual(periodicPos(118),{row:7,col:18});});
