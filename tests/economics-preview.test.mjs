import assert from 'node:assert/strict';
import {test} from 'node:test';
import {linearMarket} from '../preview/design-system/subject-models/economics.ts';
test('all displayed parameter extremes admit a positive interior equilibrium',()=>{
 for(const a of [70,130])for(const c of [10,30])for(const b of [.5,4])for(const d of [.5,4])for(const t of [-10,0,30]){
  const m=linearMarket(a,b,c,d,t),base=linearMarket(a,b,c,d,0);
  assert.ok(m.quantity>0&&m.buyerPrice>0&&m.sellerPrice>0);
  assert.ok(Math.abs(m.buyerPrice-m.sellerPrice-t)<1e-10);
  assert.ok(Math.abs(m.quantity-(a-m.buyerPrice)/b)<1e-10);
  assert.ok(Math.abs(m.quantity-(m.sellerPrice-c)/d)<1e-10);
  assert.ok(Math.abs(m.totalSurplus-(m.consumerSurplus+m.producerSurplus+m.governmentRevenue))<1e-10);
  assert.ok(Math.abs(base.totalSurplus-m.totalSurplus-.5*Math.abs(t)*Math.abs(base.quantity-m.quantity))<1e-9);
  assert.ok(m.demandElasticity<0&&m.supplyElasticity>0);
 }
});
