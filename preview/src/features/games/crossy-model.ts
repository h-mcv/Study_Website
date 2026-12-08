import type {Random,Direction} from './game-model.ts';
export const crossySize={cols:8,tile:48,rows:10,width:384,height:480};
const W=384,T=48;
type ObjectOnLane={x:number;w:number;color:string};
export type Lane={row:number;type:'grass';trees:number[]}|{row:number;type:'road'|'water';dir:1|-1;speed:number;objects:ObjectOnLane[];timer:number}|{row:number;type:'rail';dir:1|-1;phase:'safe'|'warn'|'cross';timer:number;train:ObjectOnLane|null};
type Position={col:number;row:number};
export type CrossyState={lanes:Lane[];player:Position;hop:{from:Position;to:Position;elapsed:number}|null;score:number;carry:number;idle:number;status:'playing'|'lost';reason:string};
const dir=(random:Random):1|-1=>random()<.5?1:-1;
function makeLane(row:number,prior:Lane[],random:Random):Lane{
 if(row<=1)return {row,type:'grass',trees:[]};
 const r=random(),mustGrass=prior.at(-1)?.type!=='grass'&&prior.at(-2)?.type!=='grass';
 const type=mustGrass||r<.42?'grass':r<.74?'road':r<.88?'water':'rail';
 if(type==='grass'){const count=Math.floor(random()*3),trees:number[]=[];for(let i=0;i<count;i++){const available=Array.from({length:8},(_,n)=>n).filter(n=>!trees.includes(n));trees.push(available[Math.floor(random()*available.length)]!);}return {row,type,trees};}
 if(type==='rail')return {row,type,dir:dir(random),phase:'safe',timer:3+random()*2.5,train:null};
 const direction=dir(random),speed=type==='road'?70+random()*70:45+random()*40;
 const objects=type==='water'?[{x:0,w:95,color:'#a9713c'},{x:170,w:110,color:'#a9713c'}]:[];
 return {row,type,dir:direction,speed,objects,timer:random()*1.2};
}
function ensure(lanes:Lane[],end:number,random:Random){let last=lanes.at(-1)?.row??-1;while(last<end){last++;lanes.push(makeLane(last,lanes,random));}return lanes;}
export function startCrossy(random:Random=Math.random):CrossyState{return {lanes:ensure([],12,random),player:{row:0,col:4},hop:null,score:0,carry:0,idle:0,status:'playing',reason:''};}
export function crossyHop(state:CrossyState,direction:Direction):CrossyState{
 if(state.status!=='playing'||state.hop)return state;
 const d={up:[0,1],down:[0,-1],left:[-1,0],right:[1,0]}[direction]!;
 const to={row:state.player.row+d[1]!,col:state.player.col+d[0]!};
 if(to.col<0||to.col>=8||to.row<Math.max(0,state.score-6))return state;
 const lane=state.lanes.find(l=>l.row===to.row);
 if(!lane||lane.type==='grass'&&lane.trees.includes(to.col))return state;
 return {...state,hop:{from:state.player,to,elapsed:0},idle:0,carry:0};
}
const carColors=['#e74c3c','#3498db','#f1c40f','#9b59b6','#e67e22','#1abc9c','#ecf0f1'];
function updateLane(lane:Lane,dt:number,random:Random):Lane{
 if(lane.type==='grass')return lane;
 if(lane.type==='rail'){
  let timer=lane.timer-dt,phase=lane.phase,train=lane.train,direction=lane.dir;
  if(timer<=0){if(phase==='safe'){phase='warn';timer=1.1;}else if(phase==='warn'){phase='cross';timer=.55;train={x:direction>0?-T*3:W+T*3,w:T*3,color:'#253746'};}else{phase='safe';timer=3.5+random()*3;direction=dir(random);train=null;}}
  if(train)train={...train,x:train.x+direction*(W+T*6)/.55*dt};
  return {...lane,phase,timer,train,dir:direction};
 }
 let timer=lane.timer-dt,objects=lane.objects.map(c=>({...c,x:c.x+lane.dir*lane.speed*dt})).filter(c=>c.x>-T*3&&c.x<W+T*3);
 if(timer<=0){const w=lane.type==='road'?(random()<.25?1.6:1)*T:(1.4+random()*1.4)*T;
  objects.push({x:lane.dir>0?-w-4:W+4,w,color:lane.type==='road'?carColors[Math.floor(random()*carColors.length)]!:'#a9713c'});
  timer=lane.type==='road'?(1+random()*1.1)*(110/lane.speed):1.3+random()*1.1;
 }
 return {...lane,objects,timer};
}
export function stepCrossy(state:CrossyState,delta:number,random:Random=Math.random):CrossyState{
 if(state.status!=='playing')return state;
 const dt=Math.max(0,Math.min(.05,delta)),lanes=state.lanes.map(l=>updateLane(l,dt,random));
 let player={...state.player},hop=state.hop?{...state.hop,elapsed:state.hop.elapsed+dt}:null,score=state.score,carry=state.carry,reason='';
 if(hop&&hop.elapsed>=.14){player={...hop.to};hop=null;score=Math.max(score,player.row);carry=0;}
 const lane=lanes.find(l=>l.row===player.row);
 if(!hop&&lane){const px=(player.col+.5+carry)*T;
  if(lane.type==='road'&&lane.objects.some(c=>c.x<px+15&&c.x+c.w>px-15))reason='Hit by a car.';
  if(lane.type==='rail'&&lane.train&&lane.train.x<px+15&&lane.train.x+lane.train.w>px-15)reason='Hit by a train.';
  if(lane.type==='water'){
   if(!lane.objects.some(l=>px>=l.x&&px<=l.x+l.w))reason='Missed the log.';
   else{carry+=lane.dir*lane.speed*dt/T;while(carry>.5){player.col++;carry--;}while(carry<-.5){player.col--;carry++;}if(player.col<0||player.col>=8)reason='Carried off the river.';}
  }else carry=0;
 }
 const idle=state.idle+dt;
 if(idle>5.8)reason='A hawk caught you.';
 ensure(lanes,score+12,random);
 return {lanes:lanes.filter(l=>l.row>=Math.max(0,score-7)),player,hop,score,carry,idle,status:reason?'lost':'playing',reason};
}
