import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {startFlap,flap,stepFlap,flapSize,startBreakout,stepBreakout,paddleWidth,breakoutSize,type BrickType} from './arcade-model';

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
 useFrames(active,()=>{const r=Math.random();setGame(s=>stepFlap(s,()=>r));});
 function start(){setBest(v=>Math.max(v,game.score));setGame(startFlap());setStarted(true);setRunning(true);ref.current?.focus();}
 function jump(){if(active)setGame(flap);else if(!started||game.status==='lost')start();else setRunning(true);}
 return <div className="sl-stack"><p>Score: {game.score} · Best this visit: {Math.max(best,game.score)}</p>
  <div ref={ref} tabIndex={0} role="group" aria-label="Flappy Bird controls" onKeyDown={e=>{if(e.key===' '||e.key==='ArrowUp'){e.preventDefault();if(!e.repeat)jump();}}} style={{width:'100%',maxWidth:400,touchAction:'none'}} onPointerDown={e=>{e.preventDefault();ref.current?.focus();jump();}}>
   <svg viewBox="0 0 400 560" width="100%" role="img" aria-label="Flappy Bird playfield" style={{display:'block',borderRadius:8,background:'#70c5ce'}}>
    {game.pipes.map((p,i)=><g key={i} fill="#237d53" stroke="#154d35"><rect x={p.x} y={0} width={flapSize.pipeWidth} height={p.gapY}/><rect x={p.x} y={p.gapY+flapSize.gap} width={flapSize.pipeWidth} height={flapSize.ground-p.gapY-flapSize.gap}/></g>)}
    <rect x={0} y={520} width={400} height={40} fill="#ded895"/><circle cx={80} cy={game.y} r={14} fill="#f1c40f" stroke="#987119"/><circle cx={87} cy={game.y-3} r={3} fill="#15212f"/>
   </svg>
  </div>
  <p role="status">{game.status==='lost'?'Game over.':!started?'Start when ready.':active?'Fly through the gaps.':'Paused.'}</p>
  <div className="sl-row"><Button onClick={jump}>{!started?'Start Flappy Bird':game.status==='lost'?'Play again':!active?'Resume':'Flap'}</Button>{active&&<Button variant="outline" onClick={()=>setRunning(false)}>Pause</Button>}</div>
  <p className="sl-help">Tap the playfield, use the flap button or focus the playfield and press Space or Up.</p>
 </div>;
}
const brickColors:Record<BrickType,string>={normal:'#3498db',strong:'#8e44ad',explosive:'#e74c3c',powerup:'#f1c40f'};
export function Breakout(){
 const [game,setGame]=useState(startBreakout),[running,setRunning]=useState(false),[started,setStarted]=useState(false),[best,setBest]=useState(0);
 const target=useRef(220),keys=useRef(new Set<string>()),ref=useRef<HTMLDivElement>(null);
 const active=running&&game.status==='playing';
 useFrames(active,()=>{if(keys.current.has('ArrowLeft'))target.current-=6;if(keys.current.has('ArrowRight'))target.current+=6;target.current=Math.max(0,Math.min(440,target.current));const next=target.current;const r=Math.random();setGame(s=>stepBreakout(s,next,()=>r));});
 function start(){setBest(v=>Math.max(v,game.score));target.current=220;keys.current.clear();setGame(startBreakout());setStarted(true);setRunning(true);ref.current?.focus();}
 function move(amount:number){target.current=Math.max(0,Math.min(440,target.current+amount));if(!active)setGame(s=>({...s,paddle:Math.max(paddleWidth(s)/2,Math.min(440-paddleWidth(s)/2,target.current))}));}
 return <div className="sl-stack"><p>Score: {game.score} · Lives: {game.lives} · Level: {game.level} · Best this visit: {Math.max(best,game.score)}</p>
  <div ref={ref} role="group" aria-label="Breakout controls" tabIndex={0} style={{width:'100%',maxWidth:440,touchAction:'none'}} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();keys.current.add(e.key);if(!active)move(e.key==='ArrowLeft'?-16:16);}}} onKeyUp={e=>keys.current.delete(e.key)} onBlur={()=>keys.current.clear()} onPointerDown={e=>{ref.current?.focus();e.currentTarget.setPointerCapture(e.pointerId);const rect=e.currentTarget.getBoundingClientRect();target.current=(e.clientX-rect.left)*440/rect.width;}} onPointerMove={e=>{if(e.pointerType==='mouse'||e.buttons){const rect=e.currentTarget.getBoundingClientRect();target.current=(e.clientX-rect.left)*440/rect.width;}}}>
   <svg viewBox="0 0 440 560" width="100%" role="img" aria-label="Breakout playfield" style={{display:'block',borderRadius:8,background:'#111820'}}>
    {game.bricks.map(b=><rect key={b.row+':'+b.col} x={b.x} y={b.y} width={b.w} height={b.h} rx={2} fill={b.type==='strong'&&b.hp===2?'#c39bd3':brickColors[b.type]}/>)}
    {game.powers.map((p,i)=><g key={i}><circle cx={p.x} cy={p.y} r={10} fill="#f1c40f"/><text x={p.x} y={p.y+4} fill="#15212f" textAnchor="middle" fontSize="12">{p.type==='wide'?'W':p.type==='multi'?'M':p.type==='slow'?'S':'+'}</text></g>)}
    <rect x={game.paddle-paddleWidth(game)/2} y={breakoutSize.paddleY} width={paddleWidth(game)} height={12} rx={3} fill={game.wide?'#2ecc71':'white'}/>
    {game.balls.map((b,i)=><circle key={i} cx={b.x} cy={b.y} r={6} fill="white"/>)}
   </svg>
  </div>
  <p role="status">{game.status==='lost'?'Game over.':!started?'Start when ready.':active?'Clear the bricks and catch power-ups.':'Paused.'}</p>
  <div className="sl-row">{(!started||game.status==='lost')?<Button onClick={start}>{started?'Play again':'Start Breakout'}</Button>:<Button onClick={()=>{keys.current.clear();setRunning(v=>!v);if(!running)ref.current?.focus();}}>{running?'Pause':'Resume'}</Button>}<Button variant="outline" onClick={()=>move(-35)}>Left</Button><Button variant="outline" onClick={()=>move(35)}>Right</Button></div>
  <p className="sl-help">Move with the arrow keys while focused, drag on the board, or use Left and Right. Purple bricks take two hits, red bricks explode, and gold bricks release power-ups.</p>
 </div>;
}
