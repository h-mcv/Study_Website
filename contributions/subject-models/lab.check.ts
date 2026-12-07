import { hookeLaw, pendulumPeriod, waveProperties, coolingTemperature, sampleExperiment, leastSquares } from './lab.js';
function labChecks(){
 let checks=0;
 const near=(a: number,b: number)=>{checks++;if(!Number.isFinite(a)||Math.abs(a-b)>1e-8)throw Error(`Expected ${b}, got ${a}`)};
 const equal=(a: unknown,b: unknown)=>{checks++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};
 const rejects=(run: () => unknown)=>{checks++;let threw=false;try{run()}catch{threw=true}if(!threw)throw Error("Expected rejection")};
 const spring=hookeLaw(10,50);near(spring.extensionMetres,.2);near(spring.energyJoules,1);equal(spring.simulated,true);
 near(hookeLaw(0,50).extensionMetres,0);rejects(()=>hookeLaw(-1,20));rejects(()=>hookeLaw(1,0));
 near(pendulumPeriod(1).periodSeconds,2*Math.PI/Math.sqrt(9.81));near(pendulumPeriod(4).periodSeconds,2*pendulumPeriod(1).periodSeconds);rejects(()=>pendulumPeriod(1,9.81,20));rejects(()=>pendulumPeriod(0));
 const wave=waveProperties(50,.2);near(wave.speedMetresPerSecond,10);near(wave.periodSeconds,.02);rejects(()=>waveProperties(0,.2));
 near(coolingTemperature(80,20,.1,0).temperatureCelsius,80);near(coolingTemperature(80,20,.1,Math.log(2)/.1).temperatureCelsius,50);near(coolingTemperature(5,20,.1,1000).temperatureCelsius,20);rejects(()=>coolingTemperature(-300,20,.1,10));
 const samples=sampleExperiment(0,10,6,x=>hookeLaw(x,50).extensionMetres);equal(samples.length,6);equal(samples[0].x,0);equal(samples[5].x,10);equal(samples.every(s=>s.simulated),true);
 const fit=leastSquares(samples);near(fit.slope,.02);near(fit.intercept,0);near(fit.rSquared??NaN,1);near(fit.rmse,0);
 const noisy=leastSquares([{x:1,y:2},{x:2,y:3},{x:3,y:5}]);near(noisy.slope,1.5);near(noisy.intercept,1/3);near(noisy.rSquared??NaN,27/28);
 const constant=leastSquares([{x:1,y:4},{x:3,y:4}]);near(constant.slope,0);near(constant.intercept,4);equal(constant.rSquared,null);
 rejects(()=>leastSquares([{x:1,y:2},{x:1,y:3}]));rejects(()=>sampleExperiment(0,1,1,x=>x));
 return checks;
}
console.log('Lab checks passed:', labChecks());
