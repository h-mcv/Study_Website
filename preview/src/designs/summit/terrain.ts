/** Contour geometry for the Summit map. Purely decorative shapes plus the trail's curve. */
export const mapSize={width:1200,height:520};
type Point={x:number;y:number};

const wobble=(angle:number,seed:number)=>Math.sin(angle*2+seed)*.11+Math.sin(angle*3+seed*2.3)*.08+Math.sin(angle*5+seed*.7)*.04;
function ring(centre:Point,rx:number,ry:number,seed:number){
 const points=Array.from({length:48},(_,i)=>{const angle=i/48*Math.PI*2,stretch=1+wobble(angle,seed);return {x:centre.x+Math.cos(angle)*rx*stretch,y:centre.y+Math.sin(angle)*ry*stretch};});
 return smooth(points,true);
}
/** A Catmull-Rom curve through the points, as SVG path data. */
function smooth(points:readonly Point[],closed=false){
 const at=(i:number)=>points[closed?(i+points.length)%points.length:Math.max(0,Math.min(points.length-1,i))]!;
 let path='M'+at(0).x.toFixed(1)+' '+at(0).y.toFixed(1);
 for(let i=0;i<(closed?points.length:points.length-1);i++){
  const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
  path+='C'+[b.x+(c.x-a.x)/6,b.y+(c.y-a.y)/6,c.x-(d.x-b.x)/6,c.y-(d.y-b.y)/6,c.x,c.y].map(n=>n.toFixed(1)).join(' ');
 }
 return path+(closed?'Z':'');
}
const hills=[
 {peak:{x:930,y:120},foot:{x:820,y:330},rx:560,ry:400,levels:9,seed:1.3},
 {peak:{x:250,y:110},foot:{x:200,y:170},rx:300,ry:210,levels:5,seed:4.1},
 {peak:{x:1150,y:470},foot:{x:1180,y:520},rx:260,ry:190,levels:4,seed:2.2},
 {peak:{x:470,y:545},foot:{x:450,y:590},rx:280,ry:200,levels:4,seed:5.6}
];
/** Rings ordered low to high, so higher ground paints over lower across every hill. */
export const contours=Array.from({length:9},(_,level)=>hills.filter(hill=>level<hill.levels).map((hill,i)=>{
 const t=level/hill.levels,shrink=1-t*.93,centre={x:hill.foot.x+(hill.peak.x-hill.foot.x)*t,y:hill.foot.y+(hill.peak.y-hill.foot.y)*t};
 return {key:level+'-'+i,level,path:ring(centre,hill.rx*shrink,hill.ry*shrink,hill.seed+level*.22)};
})).flat();
export const river=smooth([{x:-20,y:300},{x:120,y:330},{x:230,y:300},{x:330,y:370},{x:420,y:520},{x:440,y:560}]);

const route:Point[]=[{x:96,y:432},{x:240,y:398},{x:330,y:452},{x:500,y:424},{x:590,y:322},{x:522,y:262},{x:660,y:214},{x:790,y:262},{x:872,y:204},{x:930,y:120}];
export const trail=smooth(route);
/** Where a fraction of the walk falls on the trail, measured by distance. */
export function trailPoint(fraction:number):Point{
 const lengths=route.slice(1).map((point,i)=>Math.hypot(point.x-route[i]!.x,point.y-route[i]!.y));
 let left=Math.max(0,Math.min(1,fraction))*lengths.reduce((a,b)=>a+b,0);
 for(let i=0;i<lengths.length;i++){
  if(left<=lengths[i]!){
   const t=lengths[i]?left/lengths[i]!:0,a=route[Math.max(0,i-1)]!,b=route[i]!,c=route[i+1]!,d=route[Math.min(route.length-1,i+2)]!;
   const at=(p0:number,p1:number,p2:number,p3:number)=>{const q1=p1+(p2-p0)/6,q2=p2-(p3-p1)/6,u=1-t;return u*u*u*p1+3*u*u*t*q1+3*u*t*t*q2+t*t*t*p2;};
   return {x:at(a.x,b.x,c.x,d.x),y:at(a.y,b.y,c.y,d.y)};
  }
  left-=lengths[i]!;
 }
 return route.at(-1)!;
}
