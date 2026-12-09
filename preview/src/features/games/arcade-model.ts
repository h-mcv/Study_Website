import type {Random} from './game-model.ts';
export const flapSize={width:400,height:560,ground:520,birdX:80,radius:14,pipeWidth:60,gap:155};
type Pipe={x:number;gapY:number;passed:boolean};
export type FlapState={y:number;v:number;pipes:Pipe[];score:number;untilPipe:number;status:'playing'|'lost'};
export const startFlap=():FlapState=>({y:280,v:-8,pipes:[],score:0,untilPipe:0,status:'playing'});
export function flap(state:FlapState):FlapState{return state.status==='playing'?{...state,v:-8}:state;}
export function stepFlap(state:FlapState,random:Random=Math.random):FlapState{
 if(state.status!=='playing')return state;
 const v=state.v+.45,y=state.y+v;
 const pipeList=state.untilPipe<=0?[...state.pipes,{x:400,gapY:50+random()*265,passed:false}]:state.pipes;
 let score=state.score;
 const pipes=pipeList.map(p=>{const x=p.x-2.7,passed=p.passed||x+60<80;if(passed&&!p.passed)score++;return {...p,x,passed};}).filter(p=>p.x>-60);
 const collision=y-14<0||y+14>520||pipes.some(p=>94>p.x&&66<p.x+60&&(y-14<p.gapY||y+14>p.gapY+155));
 return {y,v,pipes,score,untilPipe:state.untilPipe<=0?83:state.untilPipe-1,status:collision?'lost':'playing'};
}

export const breakoutSize={width:440,height:560,paddleY:542,paddleWidth:78,ballRadius:6};
export type BrickType='normal'|'strong'|'explosive'|'powerup';
type Brick={x:number;y:number;w:number;h:number;row:number;col:number;type:BrickType;hp:number};
type Ball={x:number;y:number;vx:number;vy:number};
export type PowerType='wide'|'multi'|'slow'|'life';
type Power={x:number;y:number;type:PowerType};
export type Breakout={bricks:Brick[];balls:Ball[];powers:Power[];paddle:number;wide:number;slow:number;lives:number;level:number;score:number;status:'playing'|'lost'};
const bound=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const speed=(level:number)=>3.2+Math.floor((level-1)/4)*.5;
const ball=(level:number):Ball=>({x:220,y:490,vx:speed(level)*.6,vy:-speed(level)});
export function buildBricks(level:number,random:Random=Math.random):Brick[]{
 const pattern=(level-1)%4,rows=[5,6,6,7][pattern]!,w=(440-4*10)/9,result:Brick[]=[];
 for(let row=0;row<rows;row++)for(let col=0;col<9;col++){
  let type:BrickType='normal';
  if(pattern===1){if(Math.abs(col-4)>row)continue;if(row<2)type='strong';}
  if(pattern===2){if((row+col)%2)continue;if(random()<.18)type='explosive';}
  if(pattern===3){const r=random();if(r<.07)type='powerup';else if(r>.95)continue;}
  result.push({x:4+col*(w+4),y:54+row*24,w,h:20,row,col,type,hp:type==='strong'?2:1});
 }
 return result.length?result:buildBricks(1,random);
}
export function startBreakout(random:Random=Math.random):Breakout{return {bricks:buildBricks(1,random),balls:[ball(1)],powers:[],paddle:220,wide:0,slow:0,lives:3,level:1,score:0,status:'playing'};}
export const paddleWidth=(s:Breakout)=>s.wide>0?124.8:78;
export function stepBreakout(state:Breakout,requested:number,random:Random=Math.random):Breakout{
 if(state.status!=='playing')return state;
 let wide=Math.max(0,state.wide-1),slow=Math.max(0,state.slow-1),lives=state.lives,score=state.score;
 const pw=wide?124.8:78,paddle=bound(requested,pw/2,440-pw/2);
 let bricks=state.bricks.map(b=>({...b})),powers=state.powers.map(p=>({...p,y:p.y+2.2}));
 let balls=state.balls.map(b=>{
  const factor=slow?.55:1,oldY=b.y,next={...b,x:b.x+b.vx*factor,y:b.y+b.vy*factor};
  if(next.x<6||next.x>434){next.x=bound(next.x,6,434);next.vx=-next.vx;}
  if(next.y<6){next.y=6;next.vy=Math.abs(next.vy);}
  if(next.vy>0&&oldY<=536&&next.y>=536&&Math.abs(next.x-paddle)<=pw/2+6){next.y=536;next.vy=-Math.abs(next.vy);next.vx=bound((next.x-paddle)/(pw/2),-1,1)*speed(state.level);}
  const hit=bricks.find(br=>br.hp>0&&next.x+6>br.x&&next.x-6<br.x+br.w&&next.y+6>br.y&&next.y-6<br.y+br.h);
  if(hit){
   hit.hp--;score+=10;next.vy=-next.vy;
   if(hit.hp===0&&hit.type==='explosive')for(const br of bricks){if(br.hp>0&&Math.abs(br.row-hit.row)+Math.abs(br.col-hit.col)===1){br.hp=0;score+=5;}}
   if(hit.hp===0&&hit.type==='powerup')powers.push({x:hit.x+hit.w/2,y:hit.y+10,type:(['wide','multi','slow','life'] as const)[Math.floor(random()*4)]!});
  }
  return next;
 }).filter(b=>b.y<=560+6);
 bricks=bricks.filter(b=>b.hp>0);
 powers=powers.filter(p=>{
  if(p.y>=532&&p.y<=560&&Math.abs(p.x-paddle)<pw/2+10){
   if(p.type==='life')lives++;
   if(p.type==='wide')wide=600;
   if(p.type==='slow')slow=480;
   if(p.type==='multi'&&balls.length<7){const b=balls[0]??ball(state.level);balls=[...balls,{...b,vx:b.vx-1.6},{...b,vx:b.vx+1.6}];}
   return false;
  }
  return p.y<560;
 });
 if(!balls.length){lives--;if(lives<=0)return {...state,bricks,balls,powers,paddle,wide,slow,lives,score,status:'lost'};balls=[ball(state.level)];wide=0;slow=0;}
 if(!bricks.length){const level=state.level+1;return {...state,level,bricks:buildBricks(level,random),balls:[ball(level)],powers:[],paddle:220,wide:0,slow:0,lives,score};}
 return {...state,bricks,balls,powers,paddle,wide,slow,lives,score};
}
