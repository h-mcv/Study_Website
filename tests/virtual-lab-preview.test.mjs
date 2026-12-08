import assert from 'node:assert/strict';
import {test} from 'node:test';
import {experimentReading,addLabReading,experimentFit} from '../preview/design-system/subject-models/lab.ts';
test('Hooke readings and fit retain units, sorted distinct values and simulated provenance',()=>{
 let readings=[];
 for(const x of [6,0,2,4,2])readings=addLabReading(readings,experimentReading('spring',50,x));
 assert.deepEqual(readings.map(r=>r.x),[0,2,4,6]);
 assert.deepEqual(readings.map(r=>r.y),[0,.04,.08,.12]);
 assert.ok(readings.every(r=>r.simulated));
 const fit=experimentFit('spring',readings);
 assert.ok(Math.abs(fit.estimate-50)<1e-10);
 assert.ok(Math.abs(fit.slope-.02)<1e-10);
 assert.equal(experimentFit('spring',readings.slice(0,1)),null);
});
test('pendulum uses period squared and reports quantisation-limited estimate',()=>{
 const rows=[.2,.5,1,1.5,2].map(x=>experimentReading('pendulum',9.8,x));
 assert.ok(rows.every(r=>r.transformedY===r.y*r.y));
 assert.ok(Math.abs(experimentFit('pendulum',rows).estimate-9.8)<.2);
 assert.throws(()=>experimentReading('spring',0,2));
 assert.throws(()=>experimentReading('pendulum',9.8,0));
 assert.throws(()=>experimentReading('pendulum',9.8,NaN));
 assert.throws(()=>experimentReading('unknown',50,1));
});
