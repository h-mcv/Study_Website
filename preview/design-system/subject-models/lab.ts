function isArray(value: unknown): boolean { return Array.isArray(value); }
export type Observation = {x: number; y: number};
function finite(value: number,label: string): number {if(!Number.isFinite(value))throw new RangeError(label+" must be finite");return value;}
function positive(value: number,label: string): number {finite(value,label);if(value<=0)throw new RangeError(label+" must be positive");return value;}
function nonnegative(value: number,label: string): number {finite(value,label);if(value<0)throw new RangeError(label+" must be nonnegative");return value;}
export function hookeLaw(forceNewtons: number,springConstant: number) {
 nonnegative(forceNewtons,"force");positive(springConstant,"spring constant");
 const extensionMetres=finite(forceNewtons/springConstant,"extension");
 const energyJoules=finite(.5*forceNewtons*extensionMetres,"stored energy");
 return {simulated:true,forceNewtons,springConstant,extensionMetres,energyJoules,assumption:"Ideal spring within its elastic limit"};
}
export function pendulumPeriod(lengthMetres: number,gravity = 9.81,amplitudeDegrees = 5) {
 positive(lengthMetres,"length");positive(gravity,"gravity");nonnegative(amplitudeDegrees,"amplitude");
 if(amplitudeDegrees>10)throw new RangeError("The small-angle approximation is limited to 0–10 degrees");
 const periodSeconds=positive(2*Math.PI*Math.sqrt(lengthMetres/gravity),"period");
 return {simulated:true,lengthMetres,gravity,amplitudeDegrees,periodSeconds,frequencyHz:finite(1/periodSeconds,"frequency"),assumption:"Small-angle ideal pendulum; zero amplitude is the limiting period"};
}
export function waveProperties(frequencyHz: number,wavelengthMetres: number) {
 positive(frequencyHz,"frequency");positive(wavelengthMetres,"wavelength");
 return {simulated:true,frequencyHz,wavelengthMetres,speedMetresPerSecond:positive(frequencyHz*wavelengthMetres,"speed"),periodSeconds:positive(1/frequencyHz,"period")};
}
export function coolingTemperature(initialCelsius: number,ambientCelsius: number,ratePerSecond: number,timeSeconds: number) {
 finite(initialCelsius,"initial temperature");finite(ambientCelsius,"ambient temperature");positive(ratePerSecond,"cooling rate");nonnegative(timeSeconds,"time");
 if(initialCelsius<-273.15||ambientCelsius<-273.15)throw new RangeError("Temperature cannot be below absolute zero");
 const factor=Math.exp(-ratePerSecond*timeSeconds);
 const temperatureCelsius=finite(factor*initialCelsius+(1-factor)*ambientCelsius,"temperature");
 return {simulated:true,initialCelsius,ambientCelsius,ratePerSecond,timeSeconds,temperatureCelsius,assumption:"Constant ambient temperature and proportional heat exchange"};
}
export function sampleExperiment(start: number,end: number,count: number,model: (x: number) => number) {
 finite(start,"range start");finite(end,"range end");
 if(start>=end)throw new RangeError("Range start must be below end");
 if(!Number.isInteger(count)||count<2||count>500)throw new RangeError("Use 2–500 samples");
 if(typeof model!=="function")throw new TypeError("Model must be a trusted application function");
 return Array.from({length:count},(_,i)=>{
   const ratio=i/(count-1);
   const x=i===0?start:i===count-1?end:finite((1-ratio)*start+ratio*end,"sample x");
   return {x,y:finite(model(x),"sample y"),simulated:true};
 });
}
export function leastSquares(points: readonly Observation[]) {
 if(!isArray(points)||points.length<2||points.length>10000)throw new RangeError("Use 2–10000 observations");
 let meanX=0,meanY=0,sxx=0,syy=0,sxy=0;
 for(let i=0;i<points.length;i++){
   const {x,y}=points[i];
   finite(x,"x");finite(y,"y");
   const dx=x-meanX,dy=y-meanY;
   meanX+=dx/(i+1);meanY+=dy/(i+1);
   sxx+=dx*(x-meanX);syy+=dy*(y-meanY);sxy+=dx*(y-meanY);
 }
 finite(sxx,"x variance");finite(syy,"y variance");finite(sxy,"covariance");
 if(sxx<=0)throw new RangeError("At least two distinct x values are required");
 const slope=finite(sxy/sxx,"slope");
 const intercept=finite(meanY-slope*meanX,"intercept");
 const residuals=points.map(({x,y})=>{const predicted=finite(meanY+slope*(x-meanX),"prediction");return {x,y,predicted,residual:finite(y-predicted,"residual")}});
 const sse=finite(residuals.reduce((sum,r)=>sum+r.residual*r.residual,0),"squared residuals");
 const rSquared=syy>0?Math.max(0,Math.min(1,1-sse/syy)):null;
 return {count:points.length,slope,intercept,rSquared,residuals,rmse:Math.sqrt(sse/points.length)};
}
