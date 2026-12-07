function finite(x: number, name: string): void { if (!Number.isFinite(x)) throw new RangeError(name+" must be finite"); }
function positive(x: number, name: string): void { finite(x,name); if (x<=0) throw new RangeError(name+" must be positive"); }
export function binomialDistribution(n: number, p: number) {
  if(!Number.isInteger(n)||n<0||n>10000) throw new RangeError("n must be an integer from 0 to 10000");
  if(!Number.isFinite(p)||p<0||p>1) throw new RangeError("p must be between 0 and 1");
  const probabilities=Array.from({length:n+1},()=>0);
  if(p===0||n===0) probabilities[0]=1;
  else if(p===1) probabilities[n]=1;
  else {
    const mode=Math.min(n,Math.floor((n+1)*p));
    probabilities[mode]=1;
    for(let k=mode;k>0;k--) probabilities[k-1]=probabilities[k]!*(k/(n-k+1))*((1-p)/p);
    for(let k=mode;k<n;k++) probabilities[k+1]=probabilities[k]!* ((n-k)/(k+1))*(p/(1-p));
    const sum=probabilities.reduce((s,v)=>s+v,0);
    for(let k=0;k<=n;k++) probabilities[k]=probabilities[k]!/sum;
  }
  const variance=n*p*(1-p);
  return {n,p,probabilities,mean:n*p,variance,standardDeviation:Math.sqrt(variance)};
}
export function binomialRange(n: number, p: number, lower: number, upper: number) {
  if(!Number.isInteger(lower)||!Number.isInteger(upper)||lower>upper) throw new RangeError("Use ordered integer inclusive bounds");
  const {probabilities}=binomialDistribution(n,p);
  let sum=0;
  for(let k=Math.max(0,lower);k<=Math.min(n,upper);k++) sum+=probabilities[k]!;
  return Math.min(1,Math.max(0,sum));
}
function normalTail(z: number): number {
  if(z===Infinity) return 0;
  if(z===0) return .5;
  const x=z/Math.SQRT2;
  const t=1/(1+.5*x);
  const a=t*Math.exp(-x*x-1.26551223+t*(1.00002368+t*(.37409196+t*(.09678418+t*(-.18628806+t*(.27886807+t*(-1.13520398+t*(1.48851587+t*(-.82215223+t*.17087277)))))))));
  return Math.min(.5,Math.max(0,a/2));
}
export function normalRange(mean: number, standardDeviation: number, lower: number, upper: number) {
  finite(mean,"mean"); positive(standardDeviation,"standard deviation");
  if(typeof lower!=="number"||typeof upper!=="number"||Number.isNaN(lower)||Number.isNaN(upper)||lower>upper) throw new RangeError("Use ordered numeric bounds");
  if(lower===upper) return 0;
  const a=(lower-mean)/standardDeviation,b=(upper-mean)/standardDeviation;
  const result=a>=0?normalTail(a)-normalTail(b):b<=0?normalTail(-b)-normalTail(-a):1-normalTail(-a)-normalTail(b);
  return Math.min(1,Math.max(0,result));
}
export function normalDensity(mean: number, standardDeviation: number, x: number) {
  finite(mean,"mean"); positive(standardDeviation,"standard deviation"); finite(x,"x");
  const z=(x-mean)/standardDeviation;
  const value=Math.exp(-.5*z*z)/Math.sqrt(2*Math.PI)/standardDeviation;
  finite(value,"density");
  return value;
}
