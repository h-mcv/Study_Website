import test from 'node:test';
import assert from 'node:assert/strict';
import * as old from '../study-prep/math.js';
import * as native from '../preview/src/features/tools/math-engine.ts';
test('graph parser preserves precedence, implicit multiplication and domains',()=>{
 for(const source of ['-x^2','2^3^2','2x+3(x-1)','sqrt(x)','sin(pi*x)','ln(x)','abs(x-2)','exp(x)','1/x','2pi']){
  for(const x of [-3,-1,0,1,2,5])assert.equal(native.expression(source)(x),old.expression(source)(x));
 }
 for(const source of ['','alert(1)','2+','x)(x','x$2'])assert.throws(()=>native.expression(source));
});
test('polynomial, matrix and probability calculations retain the original results',()=>{
 for(const source of ['3x^2-2x+5','x^5+x^2-9','0.001x^3-3x^3'])for(const mode of ['differentiate','integrate'])assert.deepEqual(native.polynomial(source,mode),old.polynomial(source,mode));
 for(const source of ['1 2;3 4','2 0;0 2','1 0 0;0 1 0;0 0 1']){
  const a=native.parseMatrix(source);assert.deepEqual(a,old.parseMatrix(source));
  for(const op of ['add','subtract','multiply','transpose','determinant','inverse'])assert.deepEqual(native.matrixOperation(a,a,op),old.matrixOperation(a,a,op));
 }
 for(const n of [0,5,100])for(const p of [0,.2,1])for(const k of [0,n])assert.deepEqual(native.distribution('binomial',n,p,k),old.distribution('binomial',n,p,k));
 for(const p of [0,1,12,1000])for(const k of [0,5,20,1000])assert.deepEqual(native.distribution('poisson',0,p,k),old.distribution('poisson',0,p,k));
});
test('neutral equations use the same exact bigint elimination',()=>{
 for(const formula of ['H2+O2->H2O','Fe+O2->Fe2O3','Ca(OH)2+HCl->CaCl2+H2O','C3H8+O2->CO2+H2O','KMnO4+HCl->KCl+MnCl2+Cl2+H2O'])assert.equal(native.balanceEquation(formula),old.balanceEquation(formula));
 for(const formula of ['H2->O2','Xx+O2->XxO2','Ca(OH+HCl->CaCl2'])assert.throws(()=>native.balanceEquation(formula));
});
