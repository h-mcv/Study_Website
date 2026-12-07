import { distribution } from '../../../../study-prep/math.js';
import { binomialDistribution, normalDensity, normalRange } from '../../../design-system/subject-models/probability.ts';

export type ProbabilityInput={kind:'binomial'|'poisson';n:number;parameter:number;k:number;lower:number|null};
export function discreteProbability(input:ProbabilityInput){
 const {kind,n,parameter,k,lower}=input;
 if(!Number.isFinite(parameter)||!Number.isInteger(k)||k<0||k>1000)throw new Error('Enter a finite parameter and whole-number outcome between 0 and 1000.');
 if(lower!==null&&(!Number.isInteger(lower)||lower<0||lower>k))throw new Error('Use an integer lower bound between zero and the outcome.');
 if(kind==='binomial'){
  if(!Number.isInteger(n)||n<k||n>1000||parameter<0||parameter>1)throw new Error('Use 0 ≤ k ≤ n ≤ 1000 and a probability between 0 and 1.');
  const result=binomialDistribution(n,parameter);
  const sum=(a:number,b:number)=>Math.min(1,result.probabilities.slice(a,b+1).reduce((total,p)=>total+p,0));
  return {exact:result.probabilities[k]!,cumulative:sum(0,k),mean:result.mean,variance:result.variance,
   standardDeviation:result.standardDeviation,range:lower===null?null:sum(lower,k),probabilities:result.probabilities};
 }
 if(parameter<0||parameter>1000)throw new Error('Use a mean between 0 and 1000.');
 const result=distribution('poisson',0,parameter,k);
 // Keep the existing Poisson implementation authoritative. Range UI is
 // available only for binomial here; do not subtract nearly equal tails.
 if(lower!==null)throw new Error('Inclusive range mode is currently available for the binomial distribution.');
 return {...result,standardDeviation:Math.sqrt(result.variance),range:null,probabilities:null};
}
export function probabilityBins(probabilities:readonly number[],lower:number,upper:number){
 if(!probabilities.length||probabilities.length>1001||probabilities.some(p=>!Number.isFinite(p)||p<0)||!Number.isInteger(lower)||!Number.isInteger(upper)||lower<0||upper>=probabilities.length||upper<lower)throw new Error('Invalid distribution data.');
 const width=Math.max(1,Math.ceil(probabilities.length/35));
 const bins=[];
 for(let start=0;start<probabilities.length;start+=width){
  const end=Math.min(probabilities.length-1,start+width-1);
  let selected=0,other=0;
  for(let k=start;k<=end;k++){if(k>=lower&&k<=upper)selected+=probabilities[k]!;else other+=probabilities[k]!;}
  bins.push({id:start===end?String(start):start+'–'+end,values:[{id:'Selected',value:selected},{id:'Other',value:other}]});
 }
 return {bins,grouped:width>1};
}
export function continuousProbability(mean:number,sd:number,lower:number,upper:number){
 if(!Number.isFinite(mean)||Math.abs(mean)>1e8||!Number.isFinite(sd)||sd<1e-6||sd>1e8)throw new Error('Use a mean within ±100 million and a standard deviation from 0.000001 to 100 million.');
 if(Number.isNaN(lower)||Number.isNaN(upper)||lower>upper)throw new Error('Use ordered numerical bounds.');
 const probability=normalRange(mean,sd,lower,upper);
 const zLow=(lower-mean)/sd,zHigh=(upper-mean)/sd;
 // A standardised density preview avoids loss of precision for narrow
 // distributions around large means. Only the displayed curve is truncated.
 const min=-4,max=4;
 const zValues=[...new Set([...Array.from({length:161},(_,i)=>min+(max-min)*i/160),...([zLow,zHigh].filter(z=>z>min&&z<max))])].sort((a,b)=>a-b);
 const points=zValues.map(x=>({x,y:normalDensity(0,1,x)}));
 const highlighted=points.map(point=>({x:point.x,y:point.x>=zLow&&point.x<=zHigh?point.y:null}));
 return {probability,mean,variance:sd*sd,standardDeviation:sd,zLow,zHigh,points,highlighted};
}
