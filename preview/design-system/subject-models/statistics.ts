function finite(v: number,label: string): number {if(!Number.isFinite(v))throw new RangeError(label+" must be finite");return v}
function boundedArray(v: unknown,max: number): void {if(!Array.isArray(v)||v.length>max)throw new RangeError("Invalid or oversized dataset")}
function numeric(values: readonly (number | null)[]): number[] {
 boundedArray(values,100000);
 return values.filter((v): v is number=>v!==null).map(v=>finite(v,"observation"));
}
function quantileSorted(sorted: readonly number[],p: number): number | null {
 if(!Number.isFinite(p)||p<0||p>1)throw new RangeError("Quantile must be 0–1");
 if(!sorted.length)return null;
 const h=(sorted.length-1)*p,lo=Math.floor(h),hi=Math.ceil(h);
 return finite((1-(h-lo))*sorted[lo]!+(h-lo)*sorted[hi]!,"quantile");
}
export function describe(values: readonly (number | null)[]) {
 const data=numeric(values);
 const count=data.length,missing=values.length-count;
 if(count===0)return {count,missing,mean:null,minimum:null,maximum:null,q1:null,median:null,q3:null,populationVariance:null,sampleVariance:null,populationSD:null,sampleSD:null};
 let mean=0,m2=0;
 for(let i=0;i<count;i++){
  const delta=data[i]!-mean;mean+=delta/(i+1);m2+=delta*(data[i]!-mean);
 }
 finite(mean,"mean");finite(m2,"variance numerator");
 const sorted=data.slice().sort((a,b)=>a-b);
 const populationVariance=Math.max(0,m2/count),sampleVariance=count>1?Math.max(0,m2/(count-1)):null;
 return {count,missing,mean,minimum:sorted[0]!,maximum:sorted[count-1]!,q1:quantileSorted(sorted,.25),median:quantileSorted(sorted,.5),q3:quantileSorted(sorted,.75),populationVariance,sampleVariance,populationSD:Math.sqrt(populationVariance),sampleSD:sampleVariance===null?null:Math.sqrt(sampleVariance)};
}
export function boxPlot(values: readonly (number | null)[]) {
 const data=numeric(values);
 const summary=describe(values);
 if(summary.q1===null||summary.q3===null)return {summary,lowerWhisker:null,upperWhisker:null,outliers:[]};
 const spread=finite(summary.q3-summary.q1,"interquartile range");
 const low=summary.q1-1.5*spread,high=summary.q3+1.5*spread;
 const inliers=data.filter(x=>x>=low&&x<=high);
 return {summary,lowerWhisker:inliers.reduce((a,b)=>Math.min(a,b),Infinity),upperWhisker:inliers.reduce((a,b)=>Math.max(a,b),-Infinity),outliers:data.filter(x=>x<low||x>high)};
}
export function histogram(values: readonly (number | null)[],binCount: number,domain?: readonly [number,number]) {
 const data=numeric(values);
 if(!Number.isInteger(binCount)||binCount<1||binCount>100)throw new RangeError("Use 1–100 bins");
 if(domain===undefined&&data.length===0)return {bins:[],underflow:0,overflow:0,missing:values.length,domain:null};
 let lower=domain===undefined?data.reduce((a,b)=>Math.min(a,b),Infinity):finite(domain[0],"lower bound");
 let upper=domain===undefined?data.reduce((a,b)=>Math.max(a,b),-Infinity):finite(domain[1],"upper bound");
 if(lower===upper&&domain===undefined){const margin=Math.max(.5,Math.abs(lower)*.01);lower-=margin;upper+=margin;}
 if(!(lower<upper))throw new RangeError("Histogram domain must increase");
 const span=finite(upper-lower,"domain width");
 const step=span/binCount;
 if(step<=0)throw new RangeError("Histogram bin width underflow");
 const bins=Array.from({length:binCount},(_,i)=>({lower:lower+step*i,upper:i===binCount-1?upper:lower+step*(i+1),count:0}));
 if(bins.some(b=>!(b.lower<b.upper)))throw new RangeError("Histogram bins exceed representable precision");
 let underflow=0,overflow=0;
 for(const x of data){
  if(x<lower){underflow++;continue;}
  if(x>upper){overflow++;continue;}
  let lo=0,hi=binCount-1;
  while(lo<hi){const mid=Math.floor((lo+hi)/2);if(x<bins[mid]!.upper)hi=mid;else lo=mid+1;}
  bins[lo]!.count++;
 }
 return {bins,underflow,overflow,missing:values.length-data.length,domain:[lower,upper]};
}
export function pairedCorrelation(points: readonly {x: number | null; y: number | null}[]) {
 boundedArray(points,100000);
 let n=0,meanX=0,meanY=0,m2x=0,m2y=0,cross=0,missing=0;
 for(const p of points){
  if(p.x!==null)finite(p.x,"x");if(p.y!==null)finite(p.y,"y");
  if(p.x===null||p.y===null){missing++;continue}
  n++;
  const dx=p.x-meanX,dy=p.y-meanY;
  meanX+=dx/n;meanY+=dy/n;m2x+=dx*(p.x-meanX);m2y+=dy*(p.y-meanY);cross+=dx*(p.y-meanY);
 }
 [meanX,meanY,m2x,m2y,cross].forEach(v=>finite(v,"correlation intermediate"));
 const correlation=n<2||m2x<=0||m2y<=0?null:Math.max(-1,Math.min(1,cross/Math.sqrt(m2x)/Math.sqrt(m2y)));
 return {count:n,missing,correlation};
}
