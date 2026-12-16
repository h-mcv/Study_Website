import {useReportScore} from './GameProgress';
import {useEffect,useRef,useState} from 'react';
import {crossyHop,crossySize,startCrossy,stepCrossy} from './crossy-model';
import type {Direction} from './game-model';
import {Button} from '../../ui/controls';
import {startFlap,flap,stepFlap,flapSize,startBreakout,stepBreakout,paddleWidth,breakoutSize,type BrickType} from './arcade-model';

function usePauseWhenHidden(pause:()=>void){
 const current=useRef(pause);useEffect(()=>{current.current=pause;},[pause]);
 useEffect(()=>{const onVisibility=()=>{if(document.hidden)current.current();};document.addEventListener('visibilitychange',onVisibility);return()=>document.removeEventListener('visibilitychange',onVisibility);},[]);
}
function useFrames(active:boolean,step:()=>void){
 const current=useRef(step);useEffect(()=>{current.current=step;},[step]);
 useEffect(()=>{
  if(!active)return;
  let id=0,previous=0,carry=0;
  const frame=(now:number)=>{if(previous){carry+=Math.min(now-previous,80);while(carry>=1000/60){current.current();carry-=1000/60;}}previous=now;id=requestAnimationFrame(frame);};
  id=requestAnimationFrame(frame);return()=>cancelAnimationFrame(id);
 },[active]);
}
export function FlappyBird(){
 const [game,setGame]=useState(startFlap),[running,setRunning]=useState(false),[started,setStarted]=useState(false),[best,setBest]=useState(0);
 const ref=useRef<HTMLDivElement>(null);
 const active=running&&game.status==='playing';
 usePauseWhenHidden(()=>setRunning(false));
 useReportScore(Math.max(best,game.score));
 useFrames(active,()=>{const r=Math.random();setGame(s=>stepFlap(s,()=>r));});
 function start(){setBest(v=>Math.max(v,game.score));setGame(flap(startFlap()));setStarted(true);setRunning(true);ref.current?.focus();}
 function jump(){if(active)setGame(flap);else if(!started||game.status==='lost')start();else{setRunning(true);setGame(flap);}}
 return <div className="sl-stack"><p>Score: {game.score} · Best this visit: {Math.max(best,game.score)}</p>
  <div ref={ref} tabIndex={0} role="group" aria-label="Flappy Bird controls" onKeyDown={e=>{if(e.key===' '||e.key==='ArrowUp'){e.preventDefault();if(!e.repeat)jump();}}} style={{width:'100%',maxWidth:400,touchAction:'none'}} onPointerDown={e=>{e.preventDefault();ref.current?.focus();jump();}}>
   <svg viewBox="0 0 400 560" width="100%" role="img" aria-label="Flappy Bird playfield" style={{display:'block',borderRadius:12,background:'#70c5ce'}}>
    <defs><linearGradient id="flap-sky" x2="0" y2="1"><stop stopColor="#52b9e8"/><stop offset="1" stopColor="#d2f3dd"/></linearGradient></defs><rect width="400" height="520" fill="url(#flap-sky)"/><g fill="#ffffff" opacity=".8"><ellipse cx="70" cy="85" rx="44" ry="15"/><ellipse cx="98" cy="75" rx="30" ry="20"/><ellipse cx="295" cy="155" rx="58" ry="17"/><ellipse cx="320" cy="143" rx="29" ry="20"/></g><path d="M0 520V460Q60 390 120 460T240 460T360 460L400 440V520Z" fill="#77c994" opacity=".65"/>
    {game.pipes.map((p,i)=><g key={i} fill="#237d53" stroke="#154d35"><rect x={p.x} y={0} width={flapSize.pipeWidth} height={p.gapY}/><rect x={p.x} y={p.gapY+flapSize.gap} width={flapSize.pipeWidth} height={flapSize.ground-p.gapY-flapSize.gap}/><rect x={p.x-3} y={p.gapY-16} width={flapSize.pipeWidth+6} height="16" rx="3" fill="#329b64"/><rect x={p.x-3} y={p.gapY+flapSize.gap} width={flapSize.pipeWidth+6} height="16" rx="3" fill="#329b64"/></g>)}
    <rect x={0} y={520} width={400} height={40} fill="#ded895"/><rect y="520" width="400" height="8" fill="#5baf5a"/><g transform={'translate(80 '+game.y+') rotate('+Math.max(-24,Math.min(65,game.v*4))+')'}><ellipse rx="15" ry="13" fill="#f9d94c" stroke="#987119"/><ellipse cx="-8" cy="4" rx="8" ry="5" fill="#f4ad30"/><circle cx="7" cy="-4" r="6" fill="#fff"/><circle cx="9" cy="-4" r="2.5" fill="#15212f"/><path d="M13 -1 L24 3 L13 7Z" fill="#ef8832"/></g>
   </svg>
  </div>
  <p role="status">{game.status==='lost'?'Game over.':!started?'Start when ready.':active?'Fly through the gaps.':'Paused.'}</p>
  <div className="sl-row arcade-control-row"><Button onClick={jump}>{!started?'Start Flappy Bird':game.status==='lost'?'Play again':!active?'Resume':'Flap'}</Button>{active&&<Button variant="outline" onClick={()=>setRunning(false)}>Pause</Button>}</div>
  <p className="sl-help">Tap the playfield, use the flap button or focus the playfield and press Space or Up.</p>
 </div>;
}
const brickColors:Record<BrickType,string>={normal:'#3498db',strong:'#8e44ad',explosive:'#e74c3c',powerup:'#f1c40f'};
export function Breakout(){
 const [game,setGame]=useState(startBreakout),[running,setRunning]=useState(false),[started,setStarted]=useState(false),[best,setBest]=useState(0);
 const target=useRef(220),keys=useRef(new Set<string>()),ref=useRef<HTMLDivElement>(null);
 const active=running&&game.status==='playing';
 usePauseWhenHidden(()=>setRunning(false));
 useReportScore(Math.max(best,game.score));
 useFrames(active,()=>{if(keys.current.has('ArrowLeft'))target.current-=6;if(keys.current.has('ArrowRight'))target.current+=6;target.current=Math.max(0,Math.min(440,target.current));const next=target.current;const r=Math.random();setGame(s=>stepBreakout(s,next,()=>r));});
 function start(){setBest(v=>Math.max(v,game.score));target.current=220;keys.current.clear();setGame(startBreakout());setStarted(true);setRunning(true);ref.current?.focus();}
 function move(amount:number){target.current=Math.max(0,Math.min(440,target.current+amount));if(!active)setGame(s=>({...s,paddle:Math.max(paddleWidth(s)/2,Math.min(440-paddleWidth(s)/2,target.current))}));}
 return <div className="sl-stack"><p>Score: {game.score} · Lives: {game.lives} · Level: {game.level} · Best this visit: {Math.max(best,game.score)}</p>
  <div ref={ref} role="group" aria-label="Breakout controls" tabIndex={0} style={{width:'100%',maxWidth:440,touchAction:'none'}} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();keys.current.add(e.key);if(!active)move(e.key==='ArrowLeft'?-16:16);}}} onKeyUp={e=>keys.current.delete(e.key)} onBlur={()=>keys.current.clear()} onPointerDown={e=>{ref.current?.focus();e.currentTarget.setPointerCapture(e.pointerId);const rect=e.currentTarget.getBoundingClientRect();target.current=(e.clientX-rect.left)*440/rect.width;}} onPointerMove={e=>{if(e.pointerType==='mouse'||e.currentTarget.hasPointerCapture(e.pointerId)){const rect=e.currentTarget.getBoundingClientRect();target.current=(e.clientX-rect.left)*440/rect.width;}}}>
   <svg viewBox="0 0 440 560" width="100%" role="img" aria-label="Breakout playfield" style={{display:'block',borderRadius:12,background:'#111820'}}><defs><linearGradient id="breakout-bg" x2="0" y2="1"><stop stopColor="#192a42"/><stop offset="1" stopColor="#080d19"/></linearGradient></defs><rect width="440" height="560" fill="url(#breakout-bg)"/>
    {game.bricks.map(b=><rect key={b.row+':'+b.col} x={b.x} y={b.y} width={b.w} height={b.h} rx={4} stroke="#ffffff" strokeOpacity=".22" fill={b.type==='strong'&&b.hp===2?'#c39bd3':brickColors[b.type]}/>)}
    {game.powers.map((p,i)=><g key={i}><circle cx={p.x} cy={p.y} r={10} fill="#f1c40f"/><text x={p.x} y={p.y+4} fill="#15212f" textAnchor="middle" fontSize="12">{p.type==='wide'?'W':p.type==='multi'?'M':p.type==='slow'?'S':'+'}</text></g>)}
    <rect x={game.paddle-paddleWidth(game)/2} y={breakoutSize.paddleY} width={paddleWidth(game)} height={12} rx={6} fill={game.wide?'#2ecc71':'white'}/><rect x={game.paddle-paddleWidth(game)/2+5} y={breakoutSize.paddleY+2} width={paddleWidth(game)-10} height="3" rx="1.5" fill="#83d4ee" opacity=".8"/>
    {game.balls.map((b,i)=><g key={i}><line x1={b.x-b.vx*2.7} y1={b.y-b.vy*2.7} x2={b.x} y2={b.y} stroke="#95d8ff" strokeWidth="6" strokeLinecap="round" opacity=".32"/><circle cx={b.x} cy={b.y} r={6} fill="white"/></g>)}
   </svg>
  </div>
  <p role="status">{game.status==='lost'?'Game over.':!started?'Start when ready.':active?'Clear the bricks and catch power-ups.':'Paused.'}</p>
  <div className="sl-row arcade-control-row">{(!started||game.status==='lost')?<Button onClick={start}>{started?'Play again':'Start Breakout'}</Button>:<Button onClick={()=>{keys.current.clear();setRunning(v=>!v);if(!running)ref.current?.focus();}}>{running?'Pause':'Resume'}</Button>}<Button variant="outline" onClick={()=>move(-35)}>Left</Button><Button variant="outline" onClick={()=>move(35)}>Right</Button></div>
  <p className="sl-help">Move with the arrow keys while focused, drag on the board, or use Left and Right. Purple bricks take two hits, red bricks explode, and gold bricks release power-ups.</p>
 </div>;
}

const crossyKeys:Record<string,Direction>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
export function CrossyRoad(){
 const [game,setGame]=useState(startCrossy),[running,setRunning]=useState(false),[started,setStarted]=useState(false),[best,setBest]=useState(0);
 const ref=useRef<HTMLDivElement>(null),touch=useRef<{x:number;y:number}|null>(null);
 const active=running&&game.status==='playing';
 usePauseWhenHidden(()=>setRunning(false));
 useReportScore(Math.max(best,game.score));
 useFrames(active,()=>setGame(s=>stepCrossy(s,1/60)));
 function hop(direction:Direction){if(active)setGame(s=>crossyHop(s,direction));}
 function start(){setBest(v=>Math.max(v,game.score));setGame(startCrossy());setStarted(true);setRunning(true);ref.current?.focus();}
 const tile=crossySize.tile;
 const fraction=game.hop?Math.min(1,game.hop.elapsed/.14):0;
 const col=game.hop?game.hop.from.col+(game.hop.to.col-game.hop.from.col)*fraction:game.player.col+game.carry;
 const row=game.hop?game.hop.from.row+(game.hop.to.row-game.hop.from.row)*fraction:game.player.row;
 const camera=Math.max(0,game.score-6,row-6),y=(r:number)=>(9-r+camera)*tile;
 return <div className="sl-stack"><p>Score: {game.score} · Best this visit: {Math.max(best,game.score)}</p>
  <div ref={ref} tabIndex={0} role="group" aria-label="Crossy Road controls" style={{width:'100%',maxWidth:384,touchAction:'none'}} onKeyDown={e=>{const direction=crossyKeys[e.key]??crossyKeys[e.key.toLowerCase()];if(direction){e.preventDefault();hop(direction);}}} onPointerDown={e=>{ref.current?.focus();touch.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerCancel={()=>{touch.current=null;}} onPointerUp={e=>{const from=touch.current;touch.current=null;if(!from)return;if(!started||game.status==='lost'){start();return;}if(!active)return;const dx=e.clientX-from.x,dy=e.clientY-from.y;if(Math.max(Math.abs(dx),Math.abs(dy))>=20)hop(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');else hop('up');}}>
   <svg viewBox="0 0 384 480" width="100%" role="img" aria-label="Crossy Road playfield" style={{display:'block',borderRadius:8}}>
    {game.lanes.filter(l=>l.row>=Math.floor(camera)&&l.row<Math.ceil(camera)+10).map(l=><g key={l.row} transform={'translate(0 '+y(l.row)+')'}>
     <rect width="384" height="48" fill={l.type==='grass'?(l.row%2?'#74bd47':'#7ec850'):l.type==='road'?'#4a4a4a':l.type==='water'?'#3fa4d6':'#8a7355'}/>
     {l.type==='grass'?l.trees.map(c=><g key={c}><rect x={c*tile+20} y="24" width="8" height="14" fill="#6b4423"/><circle cx={c*tile+24} cy="17" r="15" fill="#3f9142"/></g>):l.type==='rail'?<>
      <path d="M0 12H384 M0 36H384" stroke="#ddd" strokeWidth="3"/>{l.phase==='warn'&&<rect width="8" height="48" fill="#ed493c"/>}{l.train&&<rect x={l.train.x} y="3" width={l.train.w} height="42" fill={l.train.color}/>}
     </>:<>{l.type==='road'&&<path d="M0 24H384" stroke="#ffd854" strokeDasharray="14 10" strokeWidth="3"/>}{l.objects.map((o,i)=><rect key={i} x={o.x} y="7" width={o.w} height="34" rx="8" fill={o.color} stroke="#253746"/>)}</>}
    </g>)}
    <g transform={'translate('+((col+.5)*tile)+' '+(y(row)+24-Math.sin(fraction*Math.PI)*14)+')'}><ellipse cx="0" cy="12" rx="14" ry="5" fill="#000" opacity=".2"/><rect x="-15" y="-15" width="30" height="28" rx="8" fill="#fff"/><path d="M-5 -14 L0 -24 L5 -14" fill="#e74c3c"/><circle cx="7" cy="-6" r="3" fill="#222"/><path d="M15 -2 L22 2 L15 6" fill="#f39c12"/></g>
    {game.idle>4.5&&<text x="192" y="24" textAnchor="middle" fill="#fff" stroke="#333" paintOrder="stroke" fontWeight="bold">Keep moving!</text>}
   </svg>
  </div>
  <p role="status">{game.status==='lost'?game.reason:!started?'Start when ready.':active?'Cross the roads, rivers and railways.':'Paused.'}</p>
  <div className="sl-row arcade-control-row">{(!started||game.status==='lost')?<Button onClick={start}>{started?'Play again':'Start Crossy Road'}</Button>:<Button onClick={()=>{setRunning(v=>!v);if(!running)ref.current?.focus();}}>{running?'Pause':'Resume'}</Button>}{(['left','up','down','right'] as const).map(d=><Button variant="outline" key={d} disabled={!active} onClick={()=>hop(d)}>{d[0]!.toUpperCase()+d.slice(1)}</Button>)}</div>
  <p className="sl-help">Use arrow keys, WASD, swipes or buttons. Land on logs to cross rivers. Avoid cars and trains, and keep moving before the hawk arrives.</p>
 </div>;
}
