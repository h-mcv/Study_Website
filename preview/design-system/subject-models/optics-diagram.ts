import { thinLens } from './physics.ts';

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
