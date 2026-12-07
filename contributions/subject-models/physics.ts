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
