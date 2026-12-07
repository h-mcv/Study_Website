import assert from 'node:assert/strict';
import {test} from 'node:test';
import {lensDiagram} from '../preview/design-system/subject-models/optics-diagram.ts';
import {solveCircuit} from '../preview/design-system/subject-models/physics.ts';

test('principal rays intersect at the calculated image for converging and diverging lenses',()=>{
 for(const f of [-30,-10,-5,5,10,30])for(const u of [5,6,9,10,11,20,29,30,31,60]){
  const m=lensDiagram({focalLength:f,objectDistance:u,objectHeight:5});
  if(m.image.kind==='at-infinity'){assert.equal(m.parallelSlope,m.centreSlope);continue;}
  const {imageDistance:v,imageHeight:h}=m.image;
  assert.ok(Math.abs(m.parallelAt(v)-h)<1e-10);
  assert.ok(Math.abs(m.centreAt(v)-h)<1e-10);
  assert.equal(m.image.kind,v>0?'real':'virtual');
  assert.equal(m.image.orientation,v>0?'inverted':'upright');
  assert.ok(m.scale>0);
 }
 assert.throws(()=>lensDiagram({focalLength:0,objectDistance:20,objectHeight:5}));
 assert.throws(()=>lensDiagram({focalLength:10,objectDistance:NaN,objectHeight:5}));
});
test('series and parallel meter readings conserve current, potential and power',()=>{
 const series=solveCircuit(12,[6,3],'series');
 const parallel=solveCircuit(12,[6,3],'parallel');
 assert.ok(Math.abs(series.components.reduce((s,r)=>s+r.potentialDifference,0)-12)<1e-10);
 assert.ok(Math.abs(parallel.components.reduce((s,r)=>s+r.current,0)-parallel.totalCurrent)<1e-10);
 for(const r of [series,parallel])assert.ok(Math.abs(r.components.reduce((s,r)=>s+r.power,0)-r.totalPower)<1e-10);
 assert.equal(solveCircuit(12,[6,3],'series',false).switchVoltage,12);
 assert.equal(solveCircuit(12,[6,3],'parallel',false).totalCurrent,0);
});
