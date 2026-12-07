function isArray(value: unknown): boolean { return Array.isArray(value); }
function finite(x: number, name: string): void { if (!Number.isFinite(x)) throw new RangeError(name+" must be finite"); }
function positive(x: number, name: string): void { finite(x,name); if (x<=0) throw new RangeError(name+" must be positive"); }
export type CircuitTopology = 'series' | 'parallel';
export function solveCircuit(voltage: number, resistances: readonly number[], topology: CircuitTopology, closed = true) {
  finite(voltage,"voltage");
  if(voltage<0) throw new RangeError("Use a nonnegative source voltage");
  if(topology!=="series"&&topology!=="parallel") throw new RangeError("Unsupported topology");
  if(typeof closed!=="boolean") throw new TypeError("closed must be boolean");
  if(!isArray(resistances)||resistances.length<1||resistances.length>100) throw new RangeError("Use 1 to 100 resistors");
  resistances.forEach((r)=>positive(r,"resistance"));
  const min=Math.min(...resistances);
  const loadResistance=topology==="series"?resistances.reduce((a,b)=>a+b,0):min/resistances.reduce((a,r)=>a+min/r,0);
  positive(loadResistance,"load resistance");
  const totalCurrent=closed?voltage/loadResistance:0;
  const totalPower=voltage*totalCurrent;
  finite(totalCurrent,"current");finite(totalPower,"power");
  const components=resistances.map(resistance=>{
    const potentialDifference=!closed?0:topology==="series"?voltage*(resistance/loadResistance):voltage;
    const current=!closed?0:topology==="series"?totalCurrent:voltage/resistance;
    const power=potentialDifference*current;
    finite(current,"component current");finite(power,"component power");
    return {resistance,current,potentialDifference,power};
  });
  return {topology,closed,sourceVoltage:voltage,loadResistance,equivalentResistance:closed?loadResistance:null,totalCurrent,totalPower,switchVoltage:closed?0:voltage,components};
}
export type LensResult = {kind: 'at-infinity', imageDistance: null, magnification: null, imageHeight: null, orientation: null} | {kind: 'real' | 'virtual', imageDistance: number, magnification: number, imageHeight: number, orientation: 'upright' | 'inverted'};
export function thinLens(focalLength: number, objectDistance: number, objectHeight = 1): LensResult {
  finite(focalLength,"focal length");positive(objectDistance,"object distance");positive(objectHeight,"object height");
  if(focalLength===0) throw new RangeError("focal length must be nonzero");
  if(focalLength===objectDistance) return {kind:"at-infinity",imageDistance:null,magnification:null,imageHeight:null,orientation:null};
  // Algebraic form of 1/f = 1/u + 1/v avoids cancellation for distant objects.
  const magnification=-focalLength/(objectDistance-focalLength);
  const imageDistance=-magnification*objectDistance;
  const imageHeight=magnification*objectHeight;
  finite(magnification,"magnification");finite(imageDistance,"image distance");finite(imageHeight,"image height");
  return {kind:imageDistance>0?"real":"virtual",imageDistance,magnification,imageHeight,orientation:magnification<0?"inverted":"upright"};
}

export type LensParameters={focalLength:number;objectDistance:number;objectHeight:number};
export function lensDiagram(parameters:LensParameters){
 const {focalLength:f,objectDistance:u,objectHeight:h}=parameters;
 if(!Number.isFinite(f)||Math.abs(f)<5||Math.abs(f)>30||!Number.isFinite(u)||u<5||u>60||!Number.isFinite(h)||h<1||h>10)
  throw new RangeError('Use |f| = 5–30 cm, object distance 5–60 cm and height 1–10 cm.');
 const image=thinLens(f,u,h);
 // x increases in the direction of light; lens centre is x=0. Both
 // principal outgoing rays use the same physical coordinate system.
 const parallelSlope=-h/f;
 const centreSlope=-h/u;
 const horizontalExtent=Math.max(20,u,Math.abs(f),Math.min(120,Math.abs(image.imageDistance??0)))*1.15;
 const verticalExtent=Math.max(12,h,Math.min(35,Math.abs(image.imageHeight??0)))*1.15;
 const scale=Math.min(244/horizontalExtent,114/verticalExtent);
 const xLimit=244/scale,yLimit=114/scale;
 return {image,parallelSlope,centreSlope,scale,xLimit,yLimit,
  imageVisible:image.kind!=='at-infinity'&&Math.abs(image.imageDistance)<=xLimit&&Math.abs(image.imageHeight)<=yLimit,
  parallelAt:(x:number)=>h+parallelSlope*x,centreAt:(x:number)=>centreSlope*x};
}
