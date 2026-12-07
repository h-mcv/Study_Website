import { describe, boxPlot, histogram, pairedCorrelation } from './statistics.js';
function checks(){
 let n=0;
 const eq=(a: unknown,b: unknown)=>{n++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};
 const near=(a: number | null,b: number)=>{n++;if(a===null||!Number.isFinite(a)||Math.abs(a-b)>1e-8)throw Error(`Expected ${b}, got ${a}`)};
 const rejects=(fn: () => unknown)=>{n++;let threw=false;try{fn()}catch{threw=true}if(!threw)throw Error("Expected rejection")};
 const s=describe([1,2,3,4,null,5]);
 eq(s.count,5);eq(s.missing,1);near(s.mean,3);near(s.median,3);near(s.q1,2);near(s.q3,4);near(s.populationVariance,2);near(s.sampleVariance,2.5);
 eq(describe([null]).mean,null);eq(describe([8]).sampleVariance,null);near(describe([8]).populationSD,0);near(describe([1,2,3,4]).median,2.5);
 const b=boxPlot([1,2,3,4,5,100]);eq(b.outliers.join(","),"100");eq(b.lowerWhisker,1);eq(b.upperWhisker,5);eq(boxPlot([]).lowerWhisker,null);
 const h=histogram([-1,0,1,2,3,4,5,null],4,[0,4]);eq(h.bins.map(b=>b.count).join(","),"1,1,1,2");eq(h.underflow,1);eq(h.overflow,1);eq(h.missing,1);
 eq(histogram([7,7,7],3).bins.reduce((s,b)=>s+b.count,0),3);eq(histogram([null],5).bins.length,0);
 eq(histogram([.3],10,[0,1]).bins.reduce((s,b)=>s+b.count,0),1);
 near(pairedCorrelation([{x:1,y:2},{x:2,y:4},{x:3,y:6},{x:null,y:8}]).correlation,1);
 near(pairedCorrelation([{x:1,y:4},{x:2,y:2},{x:3,y:0}]).correlation,-1);
 eq(pairedCorrelation([{x:1,y:2},{x:1,y:4}]).correlation,null);eq(pairedCorrelation([{x:null,y:1}]).missing,1);
 rejects(()=>describe([NaN]));rejects(()=>histogram([1,2],0));rejects(()=>histogram([1],2,[1,1]));rejects(()=>pairedCorrelation([{x:null,y:Infinity}]));
 return n;
}
console.log('Statistics checks passed:', checks());
