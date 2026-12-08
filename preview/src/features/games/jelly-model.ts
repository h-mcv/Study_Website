import {JB_LEVELS} from './jelly-levels.ts';
import type {Random} from './game-model.ts';
export const jellyGrid=36;
const origin=100,cell=480/jellyGrid,r=46,sideLength=620-2*r,arcLength=Math.PI*r/2,quarter=sideLength+arcLength;
export const jellyPathLength=quarter*4;
type Side='top'|'right'|'bottom'|'left';
export function jellyPosition(distance:number):{x:number;y:number;side:Side|null}{
 const d=((distance%jellyPathLength)+jellyPathLength)%jellyPathLength,q=Math.min(3,Math.floor(d/quarter)),offset=d-q*quarter;
 if(offset<=sideLength){
  const n=76+offset;
  return q===0?{x:n,y:30,side:'top'}:q===1?{x:650,y:n,side:'right'}:q===2?{x:680-n,y:650,side:'bottom'}:{x:30,y:680-n,side:'left'};
 }
 const angle=(q-1)*Math.PI/2+(offset-sideLength)/r;
 const centers=[[604,76],[604,604],[76,604],[76,76]] as const,center=centers[q]!;
 return {x:center[0]+r*Math.cos(angle),y:center[1]+r*Math.sin(angle),side:null};
}
export function jellyFront(grid:readonly (string|null)[],side:Side,x:number,y:number):number|null{
 const clamp=(n:number)=>Math.max(0,Math.min(jellyGrid-1,Math.floor((n-origin)/cell)));
 for(let i=0;i<jellyGrid;i++){
  const row=side==='top'?i:side==='bottom'?jellyGrid-1-i:clamp(y);
  const col=side==='left'?i:side==='right'?jellyGrid-1-i:clamp(x),index=row*jellyGrid+col;
  if(grid[index])return index;
 }
 return null;
}
type Unit={id:number;color:string;points:number;distance:number;cooldown:number;slot:number|null};
type Shot={target:number;unit:number;color:string;x:number;y:number;remaining:number};
export type JellyState={level:number;grid:(string|null)[];counts:Record<string,number>;columns:string[][];units:Unit[];shots:Shot[];nextId:number;score:number;elapsed:number;status:'playing'|'won'|'lost'};
export const jellyLevels=JB_LEVELS.map(({id,title,colors})=>({id,title,colors}));
function weighted(counts:Record<string,number>,random:Random):string{
 const entries=Object.entries(counts).filter(([,n])=>n>0);
 let target=random()*entries.reduce((a,[,n])=>a+n,0);
 for(const [color,n] of entries){target-=n;if(target<0)return color;}
 return entries.at(-1)?.[0]??'';
}
export function startJelly(level=0,random:Random=Math.random):JellyState{
 const index=((level%JB_LEVELS.length)+JB_LEVELS.length)%JB_LEVELS.length,grid=JB_LEVELS[index]!.build(jellyGrid).flat(),counts:Record<string,number>={};
 for(const color of grid)if(color)counts[color]=(counts[color]??0)+1;
 return {level:index,grid,counts,columns:Array.from({length:5},()=>Array.from({length:6},()=>weighted(counts,random))),units:[],shots:[],nextId:1,score:0,elapsed:0,status:'playing'};
}
export function launchJelly(state:JellyState,column:number,random:Random=Math.random):JellyState{
 const queue=state.columns[column];
 if(state.status!=='playing'||!queue?.[0]||state.units.length>=80)return state;
 const color=queue[0];if(!state.counts[color])return state;
 return {...state,columns:state.columns.map((q,i)=>i===column?[...q.slice(1),weighted(state.counts,random)]:q),units:[...state.units,{id:state.nextId,color,points:20,distance:0,cooldown:random()*.2,slot:null}],nextId:state.nextId+1};
}
export function relaunchJelly(state:JellyState,slot:number):JellyState{
 if(state.status!=='playing'||!state.units.some(u=>u.slot===slot))return state;
 return {...state,units:state.units.map(u=>u.slot===slot?{...u,slot:null,distance:0,cooldown:0}:u)};
}
export function stepJelly(state:JellyState,dt:number,random:Random=Math.random):JellyState{
 if(state.status!=='playing'||!Number.isFinite(dt)||dt<=0)return state;
 dt=Math.min(.05,dt);
 let units=state.units.map(u=>({...u}));const shots:Shot[]=[];let grid=state.grid,counts=state.counts,columns=state.columns,score=state.score;
 const elapsed=state.elapsed+dt;
 let status:JellyState['status']='playing';
 for(const shot of state.shots){
  if(shot.remaining>dt){shots.push({...shot,remaining:shot.remaining-dt});continue;}
  if(grid[shot.target]!==shot.color)continue;
  if(grid===state.grid){grid=[...grid];counts={...counts};}
  grid[shot.target]=null;score+=10;counts[shot.color]=(counts[shot.color]??1)-1;
  const unit=units.find(u=>u.id===shot.unit);if(unit)unit.points--;
  if(!counts[shot.color]){
   units=units.filter(u=>u.color!==shot.color);
   columns=columns.map(q=>q.map(c=>c===shot.color?weighted(counts,random):c));
  }
  units=units.filter(u=>u.points>0);
 }
 if(!Object.values(counts).some(n=>n>0))return {...state,grid,counts,columns,units:[],shots:[],elapsed,score:score+Math.max(0,Math.round(1200-elapsed*6)),status:'won'};
 const reserved=new Set(shots.map(s=>s.target));
 for(const u of [...units]){
  if(!units.includes(u)||u.slot!==null)continue;
  u.distance+=78*dt;u.cooldown-=dt;
  if(u.distance>=jellyPathLength){
   const existing=units.find(v=>v!==u&&v.color===u.color&&v.slot!==null);
   if(existing){existing.points+=u.points;units=units.filter(v=>v!==u);}
   else{const used=new Set(units.flatMap(v=>v.slot===null?[]:[v.slot]));const slot=[0,1,2,3,4].find(i=>!used.has(i));if(slot===undefined){status='lost';break;}u.slot=slot;u.distance=0;}
   continue;
  }
  if(u.cooldown>0)continue;
  const p=jellyPosition(u.distance),target=p.side?jellyFront(grid,p.side,p.x,p.y):null;
  if(target!==null&&grid[target]===u.color&&!reserved.has(target)&&u.points>shots.filter(s=>s.unit===u.id).length){
   shots.push({target,unit:u.id,color:u.color,x:p.x,y:p.y,remaining:.13});reserved.add(target);u.cooldown=.35;
  }else u.cooldown=.1;
 }
 return {...state,grid,counts,columns,units,shots,elapsed,score,status};
}
export function jellyCellCenter(index:number){return {x:origin+(index%jellyGrid+.5)*cell,y:origin+(Math.floor(index/jellyGrid)+.5)*cell};}
export const jellyCellSize=cell;
