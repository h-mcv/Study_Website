import { binomialDistribution, binomialRange, normalRange, normalDensity } from './probability.js';
import { solveCircuit, thinLens } from './physics.js';
import { linearMarket } from './economics.js';
function modelTests(): number {
  let checks=0;
  const equal=(actual: unknown,expected: unknown)=>{checks++;if(actual!==expected)throw new Error(`expected ${expected}; got ${actual}`)};
  const near=(actual: number | null,expected: number,tol=1e-10)=>{checks++;if(actual===null||!Number.isFinite(actual)||Math.abs(actual-expected)>tol)throw new Error(`expected ${expected} ± ${tol}; got ${actual}`)};
  const rejects=(run: () => unknown)=>{checks++;let threw=false;try{run()}catch{threw=true}if(!threw)throw new Error("expected rejection")};
  near(binomialRange(5,.5,2,2),.3125);near(binomialRange(5,.5,2,3),.625);
  near(binomialRange(5,.5,-10,20),1);equal(binomialRange(5,.5,6,9),0);
  equal(binomialRange(0,1,0,0),1);equal(binomialRange(8,0,0,0),1);equal(binomialRange(8,1,8,8),1);
  const bin=binomialDistribution(10000,.995);near(bin.probabilities.reduce((a,b)=>a+b,0),1);near(bin.mean,9950);near(bin.variance,49.75);
  const skew=binomialDistribution(10000,.0001);near(skew.probabilities.reduce((a,b)=>a+b,0),1);near(skew.probabilities[0],Math.pow(.9999,10000),1e-10);
  rejects(()=>binomialDistribution(-1,.5));rejects(()=>binomialDistribution(10,1.1));rejects(()=>binomialRange(5,.5,2,1));
  near(normalRange(0,1,-1,1),.682689492,2e-7);near(normalRange(10,2,-Infinity,10),.5);near(normalRange(0,1,3,Infinity),.001349898,2e-9);near(normalRange(0,1,8,Infinity),6.2209606e-16,1e-21);near(normalRange(0,1,2,3),normalRange(0,1,-3,-2));equal(normalRange(0,1,0,0),0);equal(normalRange(0,1,-Infinity,Infinity),1);near(normalDensity(0,1,0),.3989422804014327);rejects(()=>normalRange(0,0,0,2));rejects(()=>normalRange(0,1,2,1));
  const series=solveCircuit(12,[2,4],"series");near(series.totalCurrent,2);near(series.totalPower,24);near(series.components[0].potentialDifference,4);near(series.components[1].potentialDifference,8);
  const parallel=solveCircuit(12,[6,3],"parallel");near(parallel.loadResistance,2);near(parallel.totalCurrent,6);near(parallel.components[0].current,2);near(parallel.components[1].current,4);near(parallel.totalPower,72);
  const open=solveCircuit(12,[2,4],"series",false);equal(open.equivalentResistance,null);equal(open.totalCurrent,0);equal(open.switchVoltage,12);equal(open.components[0].power,0);
  equal(solveCircuit(0,[5],"parallel").totalPower,0);rejects(()=>solveCircuit(12,[0],"series"));rejects(()=>solveCircuit(-1,[1],"series"));rejects(()=>solveCircuit(12,[],"parallel"));
  const real=thinLens(10,30,4);equal(real.kind,"real");near(real.imageDistance,15);near(real.magnification,-.5);near(real.imageHeight,-2);
  const virtual=thinLens(10,5);equal(virtual.kind,"virtual");near(virtual.imageDistance,-10);near(virtual.magnification,2);equal(virtual.orientation,"upright");
  const diverging=thinLens(-10,10);equal(diverging.kind,"virtual");near(diverging.imageDistance,-5);near(diverging.magnification,.5);equal(thinLens(10,10).kind,"at-infinity");rejects(()=>thinLens(0,10));rejects(()=>thinLens(10,0));
  const market=linearMarket(100,2,20,2);near(market.quantity,20);near(market.buyerPrice,60);near(market.sellerPrice,60);near(market.totalSurplus,800);
  const taxed=linearMarket(100,2,20,2,20);near(taxed.quantity,15);near(taxed.buyerPrice,70);near(taxed.sellerPrice,50);near(taxed.governmentRevenue,300);near(taxed.totalSurplus,750);near(taxed.buyerPrice-taxed.sellerPrice,20);
  const subsidised=linearMarket(100,2,20,2,-20);near(subsidised.quantity,25);near(subsidised.buyerPrice,50);near(subsidised.sellerPrice,70);near(subsidised.governmentRevenue,-500);near(subsidised.totalSurplus,750);rejects(()=>linearMarket(10,2,20,2));rejects(()=>linearMarket(100,0,20,2));
  return checks;
}
console.log('Subject model checks passed:', modelTests());
