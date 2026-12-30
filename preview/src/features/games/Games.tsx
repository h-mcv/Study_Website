import {motionEnabled} from '../../motion/preference';
import {Poker} from './Poker';
import './arcade-refresh.css';
import {pokerDisplayName} from '../../../../supabase/functions/poker/identity.ts';
import type {SupabaseClient} from '@supabase/supabase-js';
import {NativeButton} from '../../ui/native-controls';
import {GameLeaderboard,OnlineUltimate} from './OnlineGames';
import type {UltimateOnlinePort,LeaderboardOnlinePort} from './game-online';
import {GameProgress,useGameProgress,useReportScore,useReportWin,type GameSave} from './GameProgress';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {JellyBusters} from './JellyBusters';
import { useContext, useEffect, useRef, useState, type CSSProperties } from 'react';
import {ParityContext} from '../../parity/presentation';
import { Button, Segmented } from '../../ui/controls';
import { adjacentMines, chordMine, canMove2048, flagMine, guessCard, move2048, plan2048, revealMine, start2048, startHigherLower, startMines, startSnake, snakeDirection, tickSnake, startMole, startBlocks, blockColors, canPlaceBlock, placeBlock, showMole, hideMole, hitMole, finishMole, type MoleState, type TileMotion, ticComputer, ticWinner, type Direction, type TicCell } from './game-model';
import { WordSolitaire, UltimateTicTacToe } from './AssociationGames';
import { Breakout, FlappyBird, CrossyRoad } from './ArcadeGames';
import { Blackjack, Solitaire } from './CardGames';
import { Wordle, Connections, Crossword } from './WordPuzzleGames';
import { site } from '../../site';
import {browserLegacyPreviewLink} from '../../ui/legacy-preview-link';
import { OpenKrillion } from './OpenKrillion';

function TicTacToe(){
 const [board,setBoard]=useState<TicCell[]>(()=>Array<TicCell>(9).fill(null));
 const [computer,setComputer]=useState(false),[wins,setWins]=useState(0),[draws,setDraws]=useState(0),[losses,setLosses]=useState(0);
 const winner=ticWinner(board);
 useReportWin(winner==='X');
 useEffect(()=>{
  if(!computer||winner)return;
  const timer=window.setTimeout(()=>{const next=ticComputer(board);setBoard(next);const result=ticWinner(next);if(result==='O')setLosses(v=>v+1);if(result==='draw')setDraws(v=>v+1);setComputer(false);},350);
  return()=>window.clearTimeout(timer);
 },[board,computer,winner]);
 function play(i:number){
  if(computer||winner||board[i])return;
  const next=board.map((cell,n)=>n===i?'X' as const:cell);
  setBoard(next);const result=ticWinner(next);
  if(result==='X')setWins(w=>w+1);else if(result==='draw')setDraws(v=>v+1);
  if(!result)setComputer(true);
 }
 return <div className="sl-stack"><p role="status">{winner==='X'?'You win!':winner==='O'?'The computer won.':winner==='draw'?'Draw.':computer?'Computer’s turn…':'Your turn — you are X.'}</p>
  <div className="react-game-grid" style={{gridTemplateColumns:'repeat(3,minmax(0,1fr))'}} role="group" aria-label="Tic-Tac-Toe board">{board.map((value,i)=><Button key={i} variant="outline" className="react-game-cell" disabled={Boolean(value||winner||computer)} aria-label={'Row '+(Math.floor(i/3)+1)+', column '+(i%3+1)+(value?', '+value:', empty')} onClick={()=>play(i)}>{value?<span key={value} className="arcade-mark" data-mark={value}>{value}</span>:'·'}</Button>)}</div>
  <div className="arcade-score"><span><small>Wins</small><b>{wins}</b></span><span><small>Draws</small><b>{draws}</b></span><span><small>Losses</small><b>{losses}</b></span></div><Button variant="outline" onClick={()=>{setBoard(Array<TicCell>(9).fill(null));setComputer(false);}}>Play again</Button>
 </div>;
}
function HigherLower(){
 const [state,setState]=useState(()=>startHigherLower()),[best,setBest]=useState(0);
 useReportScore(best);
 function guess(direction:'higher'|'lower'){const next=guessCard(state,direction);setState(next);setBest(v=>Math.max(v,next.streak));}
 return <div className="sl-stack"><div className="arcade-score"><span><small>Streak</small><b>{state.streak}</b></span><span><small>Best</small><b>{best}</b></span><span><small>Cards left</small><b>{state.deck.length}</b></span></div>
  <div key={state.current.rank+state.current.suit+state.deck.length} className="react-playing-card arcade-deal" data-red={state.current.suit==='♥'||state.current.suit==='♦'} aria-label={state.current.rank+' '+state.current.suit}><strong>{state.current.rank}</strong><span>{state.current.suit}</span></div>
  <p role="status">{state.message}{state.status==='complete'?' The deck is complete.':''}</p>
  <div className="sl-row"><Button disabled={state.status!=='playing'} onClick={()=>guess('lower')}>Lower</Button><Button disabled={state.status!=='playing'} onClick={()=>guess('higher')}>Higher</Button><Button variant="outline" onClick={()=>setState(startHigherLower())}>Play again</Button></div>
  <p className="sl-help">Ace is low. Equal ranks are a push and do not change the streak. No betting or money is involved.</p>
 </div>;
}
const arrows:Record<string,Direction>={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
const tilePalette=['#e9dfcc','#ead0a4','#ed9b52','#e77e42','#da5a39','#c74c35','#b49a2e','#a78321','#9c7221','#88601c','#6f4a12','#533b71'];
function tileStyle(value:number){return value?{background:tilePalette[Math.min(tilePalette.length-1,Math.log2(value)-1)],color:value<=4?'#49321f':'#fff'}:undefined;}
function TileGame(){
 const [state,setState]=useState(()=>start2048()),[best,setBest]=useState(0);
 const current=useRef(state),timer=useRef<number|null>(null),queued=useRef<Direction|null>(null),serial=useRef(0);
 const [motion,setMotion]=useState<{id:number;moves:TileMotion[];merged:number[];spawned:number[];sliding:boolean}|null>(null);
 const board=useRef<HTMLDivElement>(null),touch=useRef<{x:number;y:number}|null>(null);
 const over=!canMove2048(state.tiles);
 useReportScore(best);
 useEffect(()=>()=>{if(timer.current!==null)window.clearTimeout(timer.current);},[]);
 function move(direction:Direction){
  if(timer.current!==null){queued.current=direction;return;}
  const old=current.current,plan=plan2048(old.tiles,direction);
  if(!plan.changed)return;
  const next=move2048(old,direction),id=++serial.current;
  current.current=next;setState(next);setBest(v=>Math.max(v,next.score));
  const effect={id,moves:plan.motions,merged:plan.merged,spawned:next.tiles.flatMap((v,i)=>v&&!plan.tiles[i]?[i]:[]),sliding:motionEnabled()};
  setMotion(effect);
  if(effect.sliding)timer.current=window.setTimeout(()=>{
   timer.current=null;setMotion(v=>v?.id===id?{...v,sliding:false}:v);
   const pending=queued.current;queued.current=null;if(pending)move(pending);
  },145);
 }
 function restart(){
  if(timer.current!==null)window.clearTimeout(timer.current);
  timer.current=null;queued.current=null;setMotion(null);
  const next=start2048();current.current=next;setState(next);board.current?.focus();
 }
 return <div className="sl-stack"><div className="arcade-score"><span><small>Score</small><b key={state.score}>{state.score}</b></span><span><small>Best this visit</small><b>{best}</b></span><span><small>Largest tile</small><b>{Math.max(...state.tiles)}</b></span></div>
  <div ref={board} className="react-game-grid react-tile-grid arcade-sliding-board" data-sliding={!!motion?.sliding} style={{gridTemplateColumns:'repeat(4,minmax(0,1fr))'}} role="group" aria-label="2048 board" tabIndex={0} onKeyDown={e=>{const direction=arrows[e.key]??snakeKeys[e.key.toLowerCase()];if(direction){e.preventDefault();move(direction);}}}
   onPointerDown={e=>{if(e.pointerType==='mouse')board.current?.focus();touch.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}}
   onPointerCancel={()=>{touch.current=null;}}
   onPointerUp={e=>{const from=touch.current;touch.current=null;if(!from)return;const dx=e.clientX-from.x,dy=e.clientY-from.y;if(Math.max(Math.abs(dx),Math.abs(dy))>=20)move(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');}}>
    {state.tiles.map((value,i)=><div key={i} className="react-game-tile" data-filled={value>0} aria-label={'Tile '+(i+1)+': '+(value||'empty')}><span key={(motion?.merged.includes(i)||motion?.spawned.includes(i)?motion?.id??0:0)+':'+value} className="arcade-tile-face" data-effect={!motion?.sliding&&motion?.merged.includes(i)?'merge':!motion?.sliding&&motion?.spawned.includes(i)?'spawn':undefined} style={tileStyle(value)}>{value||''}</span></div>)}
    {motion?.sliding&&<div className="arcade-tile-motion-layer" aria-hidden="true">{motion.moves.map(m=><div key={motion.id+':'+m.from} className="arcade-tile-moving" style={{...tileStyle(m.value),gridColumn:m.from%4+1,gridRow:Math.floor(m.from/4)+1,'--tile-dx':m.to%4-m.from%4,'--tile-dy':Math.floor(m.to/4)-Math.floor(m.from/4)} as CSSProperties}>{m.value}</div>)}</div>}
  </div>
  <p role="status">{over?'No more moves — game over.':state.tiles.some(v=>v>=2048)?'You reached 2048! Continue or restart.':'Merge equal tiles. Swipe, use the arrow keys, or tap the controls.'}</p>
  <div className="sl-row arcade-control-row">{(['left','up','down','right'] as const).map(direction=><Button key={direction} variant="outline" disabled={over} onClick={()=>{move(direction);board.current?.focus();}}>{direction[0]!.toUpperCase()+direction.slice(1)}</Button>)}</div>
  <Button variant="outline" onClick={restart}>Restart 2048</Button>
 </div>;
}
function Minesweeper(){
 const [state,setState]=useState(startMines),[mode,setMode]=useState('reveal');
 useReportWin(state.status==='won');
 return <div className="sl-stack"><p role="status">{state.status==='won'?'You cleared the board!':state.status==='lost'?'Mine hit — game over.':'Flags: '+state.flagged.length+' / 10'}</p>
  <Segmented label="Cell action" options={[{id:'reveal',label:'Reveal'},{id:'flag',label:'Flag'}]} value={mode} onChange={setMode}/>
  <div className="react-game-grid react-mine-grid" style={{gridTemplateColumns:'repeat(9,minmax(0,1fr))'}} role="group" aria-label="Minesweeper board">{Array.from({length:81},(_,i)=>{
   const revealed=state.revealed.includes(i),mine=revealed&&state.mines.includes(i),flagged=state.flagged.includes(i),count=revealed&&!mine?adjacentMines(state,i):0;
   return <Button key={i} variant={revealed?'ghost':'outline'} className="react-game-cell" style={{color:mine?'#d64545':flagged?'#e98b27':revealed&&count?['','#3267bd','#20834d','#b94343','#754ca2','#ad561f','#238b8b','#333','#666'][count]:undefined}} disabled={state.status!=='playing'||revealed&&(!count||mode==='flag')} aria-label={'Row '+(Math.floor(i/9)+1)+', column '+(i%9+1)+', '+(mine?'mine':revealed?'revealed '+count:flagged?'flagged':'hidden')} onClick={()=>setState(mode==='flag'?flagMine(state,i):revealed?chordMine(state,i):revealMine(state,i))} onContextMenu={e=>{e.preventDefault();setState(flagMine(state,i));}}>{mine?<span className="arcade-mine-hit">✹</span>:revealed?<span className="arcade-cell-reveal">{count||'·'}</span>:flagged?<span className="arcade-mark">⚑</span>:''}</Button>;
  })}</div>
  <p className="sl-help">The first reveal is safe. Flag mines, then tap a revealed number to open its other neighbours when enough flags are placed.</p><Button variant="outline" onClick={()=>{setState(startMines());setMode('reveal');}}>Restart Minesweeper</Button>
 </div>;
}
const colors=['Green','Red','Yellow','Blue'] as const;
const colorValues=['#237d53','#ad343c','#987119','#315ba7'] as const;
function Simon(){
 const [sequence,setSequence]=useState<number[]>([]),[step,setStep]=useState(0),[lit,setLit]=useState(-1),[phase,setPhase]=useState<'idle'|'watch'|'play'|'next'|'lost'>('idle'),[best,setBest]=useState(0);
 useReportScore(best);
 const run=useRef(0);
 useEffect(()=>{
  if(phase!=='watch'&&phase!=='next')return;
  const token=++run.current;const timers:number[]=[];
  const later=(fn:()=>void,delay:number)=>timers.push(window.setTimeout(()=>{if(run.current===token)fn();},delay));
  if(phase==='watch'){
   const interval=Math.max(360,650-(sequence.length-1)*18);
   sequence.forEach((color,i)=>{later(()=>setLit(color),i*interval);later(()=>setLit(-1),i*interval+Math.round(interval*.62));});
   later(()=>{setStep(0);setPhase('play');},sequence.length*interval);
  }else later(()=>{setSequence(previous=>[...previous,Math.floor(Math.random()*4)]);setPhase('watch');},900);
  return()=>{run.current++;timers.forEach(window.clearTimeout);};
 },[phase,sequence]);
 function start(){setSequence([Math.floor(Math.random()*4)]);setStep(0);setLit(-1);setPhase('watch');}
 function tap(i:number){
  if(phase!=='play')return;
  if(sequence[step]!==i){setPhase('lost');return;}
  if(step+1===sequence.length){setBest(v=>Math.max(v,sequence.length));setPhase('next');}
  else setStep(s=>s+1);
 }
 return <div className="sl-stack"><div className="arcade-score"><span><small>Round</small><b>{sequence.length}</b></span><span><small>Best</small><b>{best}</b></span><span><small>Progress</small><b>{phase==='play'?step+'/'+sequence.length:'—'}</b></span></div><p role="status">{phase==='idle'?'Press Start to begin.':phase==='watch'?'Watch the pattern'+(lit>=0?': '+colors[lit]:'…'):phase==='play'?'Your turn — repeat the pattern.':phase==='next'?'Correct! Next round…':'Wrong sequence — restart to try again.'}</p>
 <div className="react-game-grid" style={{gridTemplateColumns:'repeat(2,minmax(0,1fr))'}} role="group" aria-label="Simon pads">{colors.map((color,i)=><Button key={color} className="react-simon-pad" data-lit={lit===i} aria-disabled={phase!=='play'} style={{background:colorValues[i],color:'white',opacity:phase==='watch'&&lit!==i?0.35:1,outline:lit===i?'4px solid currentColor':undefined,cursor:phase==='play'?'pointer':'default'}} onClick={()=>tap(i)}>{color}</Button>)}</div>
 <Button variant="outline" onClick={start}>{phase==='idle'?'Start':'Restart Simon'}</Button></div>;
}

const snakeSpeeds={slow:160,normal:110,fast:75,extreme:50} as const;
const snakeSizes={small:12,medium:18,large:26} as const;
const snakeKeys:Record<string,Direction>={...arrows,w:'up',a:'left',s:'down',d:'right'};
function Snake(){
 const progress=useGameProgress();
 const [speed,setSpeed]=useState<keyof typeof snakeSpeeds>(()=>typeof progress?.preferences.speed==='string'&&Object.hasOwn(snakeSpeeds,progress.preferences.speed)?progress.preferences.speed as keyof typeof snakeSpeeds:'normal');
 const [size,setSize]=useState<keyof typeof snakeSizes>(()=>typeof progress?.preferences.boardSize==='string'&&Object.hasOwn(snakeSizes,progress.preferences.boardSize)?progress.preferences.boardSize as keyof typeof snakeSizes:'medium');
 const [walls,setWalls]=useState(()=>progress?.preferences.walls==='wrap'?'wrap':'solid');
 const [state,setState]=useState(()=>startSnake(snakeSizes[size]));
 const [started,setStarted]=useState(false),[best,setBest]=useState(0),[paused,setPaused]=useState(false);
 const pending=useRef<Direction>('right'),boardRef=useRef<HTMLDivElement>(null),previousBody=useRef(state.body);
 useEffect(()=>{previousBody.current=state.body;},[state.body]);
 const touch=useRef<{x:number;y:number}|null>(null);
 const inPlay=started&&state.status==='playing';
 const running=inPlay&&!paused;
 useEffect(()=>{const hide=()=>{if(document.hidden)setPaused(true);};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[]);
 useReportScore(Math.max(best,state.score));
 useEffect(()=>{
  if(!running)return;
  const timer=window.setInterval(()=>{
   const requested=pending.current,random=Math.random();
   setState(current=>tickSnake(current,requested,walls==='wrap',()=>random));
  },snakeSpeeds[speed]);
  return()=>window.clearInterval(timer);
 },[running,speed,walls]);
 function turn(direction:Direction){if(running&&snakeDirection(state.direction,direction)===direction)pending.current=direction;}
 function start(){setBest(v=>Math.max(v,state.score));pending.current='right';setState(startSnake(snakeSizes[size]));setPaused(false);setStarted(true);boardRef.current?.focus();}
 return <div className="sl-stack">
  <div className="arcade-score"><span><small>Score</small><b>{state.score}</b></span><span><small>Best</small><b>{Math.max(best,state.score)}</b></span><span><small>Length</small><b>{state.body.length}</b></span></div>
  <div ref={boardRef} tabIndex={0} role="group" aria-label="Snake board" style={{width:'100%',maxWidth:480,touchAction:'none'}}
   onKeyDown={e=>{const direction=snakeKeys[e.key.toLowerCase()]??snakeKeys[e.key];if(direction&&running){e.preventDefault();turn(direction);}}}
   onTouchStart={e=>{const point=e.touches[0];if(point)touch.current={x:point.clientX,y:point.clientY};}}
   onTouchEnd={e=>{const from=touch.current,to=e.changedTouches[0];touch.current=null;if(!from||!to)return;const dx=to.clientX-from.x,dy=to.clientY-from.y;if(Math.max(Math.abs(dx),Math.abs(dy))>=20)turn(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');}}>
    <svg viewBox={'0 0 '+state.size+' '+state.size} width="100%" role="img" aria-label={'Snake length '+state.body.length+', board '+state.size+' by '+state.size} style={{display:'block',background:'var(--sl-surface-2, #eee)',border:'1px solid currentColor',borderRadius:8}}>
     {Array.from({length:state.size-1},(_,i)=><g key={i} stroke="currentColor" strokeOpacity=".09" strokeWidth=".04"><path d={'M '+(i+1)+' 0 V '+state.size}/><path d={'M 0 '+(i+1)+' H '+state.size}/></g>)}
     {state.food!==null&&<g key={state.food} transform={'translate('+(state.food%state.size+.5)+' '+(Math.floor(state.food/state.size)+.5)+')'}><circle className="arcade-snake-food" r=".34" fill="#db4651"/><path d="M0 -.3Q.1 -.59 .3 -.45" fill="none" stroke="#229b59" strokeWidth=".1"/></g>}
     {state.body.map((cell,i)=>{const x=cell%state.size,y=Math.floor(cell/state.size),prev=previousBody.current[i],adjacent=prev!==undefined&&Math.abs(prev%state.size-x)+Math.abs(Math.floor(prev/state.size)-y)<=1;return <g key={i} className="arcade-snake-segment" style={{transform:'translate('+x+'px,'+y+'px)',transition:running&&adjacent?'transform '+Math.max(35,snakeSpeeds[speed]-8)+'ms linear':'none'}}><rect x=".06" y=".06" width=".88" height=".88" rx=".2" fill={i===0?'#35b86f':'#237d53'}/>{i===0&&<g transform={'rotate('+({right:0,down:90,left:180,up:270}[state.direction])+' .5 .5)'} fill="#f0fff2"><circle cx=".72" cy=".29" r=".085"/><circle cx=".72" cy=".71" r=".085"/></g>}</g>;})}
    </svg>
  </div>
  <p role="status">{!started?'Choose your settings and start.':state.status==='lost'?'Game over.':state.status==='won'?'You filled the board!':paused?'Paused. Resume when ready.':'Collect apples without hitting the snake or solid walls.'}</p>
  {inPlay?<div className="sl-row arcade-control-row">{(['left','up','down','right'] as const).map(direction=><Button variant="outline" key={direction} disabled={paused} onClick={()=>turn(direction)}>{direction[0]!.toUpperCase()+direction.slice(1)}</Button>)}<Button onClick={()=>{setPaused(v=>!v);if(paused)boardRef.current?.focus();}}>{paused?'Resume':'Pause'}</Button><Button variant="outline" onClick={start}>Restart</Button></div>:<>
   <Segmented label="Speed" value={speed} options={[{id:'slow',label:'Slow'},{id:'normal',label:'Normal'},{id:'fast',label:'Fast'},{id:'extreme',label:'Extreme'}]} onChange={v=>{if(Object.hasOwn(snakeSpeeds,v)){setSpeed(v as keyof typeof snakeSpeeds);progress?.setPreference('speed',v);}}}/>
   <Segmented label="Board size" value={size} options={[{id:'small',label:'Small'},{id:'medium',label:'Medium'},{id:'large',label:'Large'}]} onChange={v=>{if(Object.hasOwn(snakeSizes,v)){setBest(b=>Math.max(b,state.score));const next=v as keyof typeof snakeSizes;setSize(next);progress?.setPreference('boardSize',next);setState(startSnake(snakeSizes[next]));setStarted(false);}}}/>
   <Segmented label="Walls" value={walls} options={[{id:'solid',label:'Solid'},{id:'wrap',label:'Wrap around'}]} onChange={v=>{setWalls(v);progress?.setPreference('walls',v);}}/>
   <Button onClick={start}>{started?'Play again':'Start Snake'}</Button>
  </>}
  <p className="sl-help">Focus the board and use arrows or WASD, swipe, or use the on-screen arrows. Save game progress to keep settings and records when account editing is available.</p>
 </div>;
}
function WhackAMole(){
 const [state,setState]=useState<MoleState>({score:0,hole:null,phase:'idle'});
 const [remaining,setRemaining]=useState(30),[best,setBest]=useState(0);
 const delay=useRef(400),deadline=useRef(0);
 const running=state.phase==='visible'||state.phase==='waiting';
 useReportScore(Math.max(best,state.score));
 useEffect(()=>{
  if(!running)return;
  const update=()=>setRemaining(Math.max(0,Math.ceil((deadline.current-Date.now())/1000)));
  const ticker=window.setInterval(update,200);
  const end=window.setTimeout(()=>{setRemaining(0);setState(finishMole);},Math.max(0,deadline.current-Date.now()));
  return()=>{window.clearInterval(ticker);window.clearTimeout(end);};
 },[running]);
 useEffect(()=>{
  if(!running)return;
  const visible=state.phase==='visible';
  const timer=window.setTimeout(()=>{
   if(Date.now()>=deadline.current){setRemaining(0);setState(finishMole);return;}
   if(visible){delay.current=300+Math.random()*500;setState(hideMole);}
   else{const random=Math.random();setState(current=>showMole(current,()=>random));}
  },visible?Math.max(340,600-state.score*8)+Math.random()*300:delay.current);
  return()=>window.clearTimeout(timer);
 },[running,state.phase]);
 function start(){setBest(v=>Math.max(v,state.score));deadline.current=Date.now()+30000;delay.current=400;setRemaining(30);setState(startMole());}
 function hit(i:number){
  if(Date.now()>=deadline.current||!running)return;
  const next=hitMole(state,i);
  if(next!==state){delay.current=200+Math.random()*400;setState(next);}
 }
 return <div className="sl-stack">
  <div className="arcade-score"><span><small>Score</small><b>{state.score}</b></span><span><small>Time</small><b>{remaining}s</b></span><span><small>Best</small><b>{Math.max(best,state.score)}</b></span></div><progress aria-label="Time remaining" value={remaining} max={30} style={{width:'100%',accentColor:'var(--arcade-accent)'}}/>
  <p role="status">{state.phase==='idle'?'Press Start to begin.':state.phase==='finished'?'Time is up! Final score: '+state.score:'Tap the mole when it appears.'}</p>
  <div className="react-game-grid" style={{gridTemplateColumns:'repeat(3,minmax(0,1fr))'}} role="group" aria-label="Whack-a-Mole board">
   {Array.from({length:9},(_,i)=><Button key={i} variant={state.hole===i?'primary':'outline'} className="react-game-cell" disabled={!running} aria-label={'Hole '+(i+1)+(state.hole===i?', mole':', empty')} onClick={()=>hit(i)}>{state.hole===i?<span className="arcade-mole-pop">🐹</span>:'·'}</Button>)}
  </div>
  {!running&&<Button onClick={start}>{state.phase==='finished'?'Play again':'Start Whack-a-Mole'}</Button>}
 </div>;
}


function BlockBlast(){
 const [state,setState]=useState(()=>startBlocks());
 const [selected,setSelected]=useState<number|null>(null),[best,setBest]=useState(0);
 const [message,setMessage]=useState(''),[hover,setHover]=useState<number|null>(null),[cleared,setCleared]=useState<number[]>([]),[placement,setPlacement]=useState(0);
 useReportScore(Math.max(best,state.score));
 function place(i:number,index=selected){
  if(index===null){setMessage('Select a piece first.');return;}
  if(state.over)return;
  const next=placeBlock(state,index,Math.floor(i/8),i%8);
  if(next===state){setMessage('That piece does not fit here.');return;}
  const placed=state.pieces[index]!.shape.map(([r,col])=>(Math.floor(i/8)+r)*8+i%8+col);
  setCleared(next.grid.flatMap((v,n)=>v===null&&(state.grid[n]!==null||placed.includes(n))?[n]:[]));setPlacement(v=>v+1);setHover(null);
  setState(next);setSelected(null);setMessage('');
 }
 function reset(){setBest(v=>Math.max(v,state.score));setState(startBlocks());setSelected(null);setMessage('');setHover(null);setCleared([]);}
 const piece=selected===null?null:state.pieces[selected];
 const preview=hover!==null&&piece&&!piece.used&&canPlaceBlock(state.grid,piece.shape,Math.floor(hover/8),hover%8)?piece.shape.map(([r,col])=>(Math.floor(hover/8)+r)*8+hover%8+col):[];
 return <div className="sl-stack">
  <p>Score: {state.score} · Best this visit: {Math.max(best,state.score)}</p>
  <div className="react-game-grid arcade-block-board" onPointerLeave={()=>setHover(null)} style={{gridTemplateColumns:'repeat(8,minmax(0,1fr))',maxWidth:480}} role="group" aria-label="Block Blast board">
   {state.grid.map((cell,i)=><Button key={i} variant="outline" className="react-game-cell arcade-block-cell" data-preview={preview.includes(i)} data-filled={cell!==null} disabled={state.over} onPointerEnter={()=>setHover(i)} onFocus={()=>setHover(i)} onDragOver={e=>{e.preventDefault();setHover(i);}} onDrop={e=>{e.preventDefault();const raw=e.dataTransfer.getData('application/x-studylc-block'),n=Number(raw);if(raw!==''&&Number.isInteger(n)&&n>=0&&n<state.pieces.length)place(i,n);}} style={{padding:0,aspectRatio:'1',minWidth:0,background:cell===null?(preview.includes(i)&&piece?blockColors[piece.color]+'70':undefined):blockColors[cell],outline:piece&&!piece.used&&canPlaceBlock(state.grid,piece.shape,Math.floor(i/8),i%8)?'1px dashed var(--arcade-accent)':'none'}} aria-label={'Row '+(Math.floor(i/8)+1)+', column '+(i%8+1)+', '+(cell===null?'empty':'filled')+(piece&&!piece.used&&canPlaceBlock(state.grid,piece.shape,Math.floor(i/8),i%8)?', fits selected piece':'')} onClick={()=>place(i)}>{cell===null?'·':<span className="arcade-block-pop">■</span>}{cleared.includes(i)&&<span key={placement} className="arcade-line-clear" aria-hidden="true"/>}</Button>)}
  </div>
  <div className="sl-row" role="group" aria-label="Available pieces">
   {state.pieces.map((p,i)=>{
    const rows=Math.max(...p.shape.map(([r])=>r))+1,cols=Math.max(...p.shape.map(([,c])=>c))+1;
    return <Button key={i} draggable={!p.used&&!state.over} onDragStart={e=>{e.dataTransfer.setData('application/x-studylc-block',String(i));e.dataTransfer.effectAllowed='move';setSelected(i);}} onDragEnd={()=>setHover(null)} variant={selected===i?'primary':'outline'} disabled={p.used||state.over} aria-pressed={selected===i} aria-label={'Piece '+(i+1)+', '+p.shape.length+' blocks'+(p.used?', used':'')} onClick={()=>{setSelected(selected===i?null:i);setMessage('');}}>
     <svg viewBox={'0 0 '+cols+' '+rows} width={cols*16} height={rows*16} aria-hidden="true">{p.shape.map(([r,c])=><rect key={r+':'+c} x={c+.05} y={r+.05} width=".9" height=".9" fill={blockColors[p.color]} stroke="currentColor" strokeWidth=".04"/>)}</svg>
    </Button>;
   })}
  </div>
  <p role="status">{state.over?'No moves left — game over.':message||'Pick or drag a piece onto the board. Full rows and columns clear.'}</p>
  <Button variant="outline" onClick={reset}>Restart Block Blast</Button>
 </div>;
}

const catalogue=[
 ['poker','Texas Hold’em'],['solitaire','Solitaire'],['blackjack','Blackjack'],['higherlower','Higher or Lower'],['snake','Snake'],['2048','2048'],['tictactoe','Tic-Tac-Toe'],['simon','Simon Says'],['whackamole','Whack-a-Mole'],['minesweeper','Minesweeper'],['breakout','Breakout'],['flappybird','Flappy Bird'],['blockblast','Block Blast'],['wordle','Wordle'],['crossword','Crossword'],['connections','Connections'],['ultimatettt','Ultimate Tic-Tac-Toe'],['wordassoc','Word Solitaire'],['jellybusters','Jelly Busters'],['crossyroad','Crossy Road'],['openkrillion','OpenKrillion']
] as const;
const migrated={poker:Poker,tictactoe:TicTacToe,higherlower:HigherLower,'2048':TileGame,minesweeper:Minesweeper,simon:Simon,snake:Snake,whackamole:WhackAMole,blockblast:BlockBlast,wordle:Wordle,connections:Connections,crossword:Crossword,blackjack:Blackjack,solitaire:Solitaire,breakout:Breakout,flappybird:FlappyBird,wordassoc:WordSolitaire,ultimatettt:UltimateTicTacToe,crossyroad:CrossyRoad,jellybusters:JellyBusters,openkrillion:OpenKrillion};
type GameId=keyof typeof migrated;
const legacyGameInfo={
 poker:{icon:'♠️',description:'Play Texas Hold’em against AI opponents or invite friends to a live table. Virtual chips only.'},
  "2048": {
    "icon": "🔢",
    "description": "Slide and merge matching tiles to reach 2048."
  },
  "solitaire": {
    "icon": "🃏",
    "description": "Classic Klondike — click a card to pick it up, then click where it should go."
  },
  "blackjack": {
    "icon": "♠️",
    "description": "Get closer to 21 than the dealer without going over."
  },
  "higherlower": {
    "icon": "🎴",
    "description": "Guess whether the next card is higher or lower and build a streak."
  },
  "snake": {
    "icon": "🐍",
    "description": "Steer the snake to eat and grow — don't hit the walls or yourself."
  },
  "tictactoe": {
    "icon": "⭕",
    "description": "Classic 3x3 — you're X, try to beat the computer."
  },
  "simon": {
    "icon": "🎵",
    "description": "Watch the pattern, then repeat it back — how far can you get?"
  },
  "whackamole": {
    "icon": "🔨",
    "description": "Whack as many moles as you can in 30 seconds."
  },
  "minesweeper": {
    "icon": "💣",
    "description": "Clear the board without clicking on a mine."
  },
  "breakout": {
    "icon": "🧱",
    "description": "Bounce the ball to break every brick without missing it."
  },
  "flappybird": {
    "icon": "🐤",
    "description": "Tap or press space to flap through the gaps without hitting a pipe."
  },
  "blockblast": {
    "icon": "🧊",
    "description": "Place the blocks to clear full rows and columns before you run out of room."
  },
  "wordle": {
    "icon": "🟩",
    "description": "Guess the 5-letter word in 6 tries — a fresh word every time."
  },
  "crossword": {
    "icon": "📰",
    "description": "A freshly generated crossword every time — click a clue or a cell to start typing."
  },
  "connections": {
    "icon": "🟪",
    "description": "Find the four groups of four related words — from a bank of tricky hand-made puzzles."
  },
  "ultimatettt": {
    "icon": "🎯",
    "description": "Challenge someone by name or email — play over a day, or in real time if you're both online."
  },
  "wordassoc": {
    "icon": "🗂️",
    "description": "Sort word cards into the right category, solitaire-style — classic categories or Leaving Cert subjects."
  },
  "jellybusters": {
    "icon": "🍮",
    "description": "Send jellies from the queue onto the conveyor belt — each shoots straight into the picture and clears the first pixel it lines up with, if it's a colour match. Jellies that finish a lap wait on the bar (same colours combine); if the bar's full and nothing matches, it's game over."
  },
  "openkrillion": {
    "icon": "🦐",
    "description": "Daily rare-answer trivia — seven prompts, 25 seconds each. The rarer your answer, the deeper you dive."
  },
  "crossyroad": {
    "icon": "🐔",
    "description": "Hop across roads, rail lines, and rivers without getting flattened, hit, or swept away — and don't dawdle, or a hawk will get you."
  }
} satisfies Record<GameId,{icon:string;description:string}>;
function isMigrated(id:string):id is GameId{return Object.hasOwn(migrated,id);}
/** Reuse the native game components for an optional timed study break.
 * No account writes, multiplayer invitations or daily-game persistence here.
 * Unmounting the break ends all game timers; the study clock stays separate. */
export function BreakGamePicker({close}:{close:()=>void}){
 const [selected,setSelected]=useState<GameId|null>(null);
 const Game=selected?migrated[selected]:null;
 return <section className="sl-card sl-stack" aria-label="Study break games">
  <div className="sl-row"><Button variant="ghost" onClick={()=>selected?setSelected(null):close()}>{selected?'← All break games':'← Back to break'}</Button>{selected&&<Button variant="outline" onClick={close}>Return to break</Button>}</div>
  {Game&&selected?<><h4>{catalogue.find(([id])=>id===selected)?.[1]}</h4><div className="arcade-refresh" data-game={selected}><Game key={selected}/></div></>:<>
   <h4>Pick a quick game</h4>
   <div className="app-tool-grid">{catalogue.filter(([id])=>id!=='openkrillion'&&id!=='poker'&&isMigrated(id)).map(([id,label])=><Button variant="outline" key={id} onClick={()=>{if(isMigrated(id))setSelected(id);}}>{label}</Button>)}</div>
  </>}
  <p className="sl-help">The break clock continues. Games here are local recreation; personal scores, online matches and daily challenges remain in Games.</p>
 </section>;
}
export function Games({snapshot,save,online,leaderboards,onPendingChange,pokerClient}:{pokerClient?:SupabaseClient|undefined;snapshot?:LegacyStudySnapshot|undefined;save?:GameSave|undefined;online?:UltimateOnlinePort|undefined;leaderboards?:LeaderboardOnlinePort|undefined;onPendingChange?:((pending:boolean)=>void)|undefined}={}){
 const parity=!!useContext(ParityContext);
 const [selected,setSelected]=useState<GameId|null>(null);
 const Game=selected?migrated[selected]:null;
 const gameContent=Game&&(selected==='poker'?<Poker client={pokerClient} accountName={pokerDisplayName(snapshot?.settings.firstName,snapshot?.settings.lastName)}/>:selected==='ultimatettt'?<UltimateTicTacToe onlineAvailable={!!online}/>:<Game/>);
 const localGame=selected&&selected!=='openkrillion'?<div className="arcade-refresh" data-game={selected}>{gameContent}</div>:gameContent;
 const originalKrillion=browserLegacyPreviewLink(site.origin+'/openkrillion/');
 if(parity)return <section className="parity-landing parity-games" aria-label="Games workspace">
  {!Game||!selected?<><div className="page-header"><div><h1>Games</h1><p className="muted">Quick, simple games for a study break — nothing study-related, just a few minutes of fun.</p></div></div><div className="class-grid arcade-catalogue">{catalogue.filter(([id])=>isMigrated(id)).map(([id,label])=><NativeButton type="button" className="class-tile" data-game={id} key={id} aria-label={label} onClick={()=>{if(isMigrated(id))setSelected(id);}}><strong><span aria-hidden="true">{legacyGameInfo[id].icon} </span>{label}</strong><span className="small">{legacyGameInfo[id].description}</span></NativeButton>)}</div></>:<>
   {selected==='openkrillion'||selected==='poker'?<>
    <NativeButton type="button" className="subject-page-back" onClick={()=>setSelected(null)}>← Back to Games</NativeButton>
    <div className="page-header"><div><h1>{legacyGameInfo[selected].icon} {catalogue.find(([id])=>id===selected)?.[1]}</h1><p className="muted">{legacyGameInfo[selected].description}</p></div></div>
    <div className="card parity-game-holder">{localGame}</div>
   </>:<GameProgress key={(online?.ownerId??'guest')+':'+selected} gameId={selected} snapshot={snapshot} save={save} onPendingChange={onPendingChange}
    back={()=>setSelected(null)} legacyHeading={<div><h1>{legacyGameInfo[selected].icon} {catalogue.find(([id])=>id===selected)?.[1]}</h1><p className="muted">{legacyGameInfo[selected].description}</p></div>}>
    <div className="parity-game-layout"><div className="card parity-game-holder">{online&&selected==='ultimatettt'?<><OnlineUltimate key={online.ownerId} port={online}/><details className="sl-disclosure"><summary>Play locally on this device</summary>{localGame}</details></>:localGame}</div>
     <aside aria-label="Leaderboard" className="parity-game-leaderboard">{leaderboards?<GameLeaderboard key={leaderboards.ownerId+':'+selected} port={leaderboards} gameId={selected}/>:<div className="lb-card"><div className="lb-head"><strong>🏆 Leaderboard</strong></div><p className="small">Sign in to see the leaderboard and add your own score.</p></div>}</aside>
    </div>
   </GameProgress>}
  </>}
 </section>;
 return <section className="study-panel sl-stack" aria-label="Games workspace">
  <p>Take a short study break. These games are for recreation, not learning evidence. {save?'You can save personal game records to your account.':'Preview scores stay in this visit.'} {online?'Online Ultimate Tic-Tac-Toe is available.':'Online matches are not connected.'} {leaderboards?'Leaderboard publication is available.':'Leaderboard publication is not connected.'}</p>
  {Game?<><h2>{catalogue.find(([id])=>id===selected)?.[1]}</h2>{selected&&selected!=='openkrillion'&&selected!=='poker'?<GameProgress key={(online?.ownerId??'guest')+':'+selected} gameId={selected} snapshot={snapshot} save={save} onPendingChange={onPendingChange} back={()=>setSelected(null)}>{localGame}{leaderboards&&<GameLeaderboard key={leaderboards.ownerId+':'+selected} port={leaderboards} gameId={selected}/>}{online&&selected==='ultimatettt'&&<OnlineUltimate key={online.ownerId} port={online}/>}</GameProgress>:<><Button variant="ghost" onClick={()=>setSelected(null)}>← All games</Button>{localGame}</>}</>:<>
   <h2>Play in the React preview</h2><div className="app-tool-grid">{catalogue.filter(([id])=>isMigrated(id)).map(([id,label])=><Button variant="outline" key={id} onClick={()=>{if(isMigrated(id))setSelected(id);}}>{label}</Button>)}</div>
   {originalKrillion&&<p><a href={originalKrillion}>Original OpenKrillion daily game and settings ↗</a></p>}
  </>}
 </section>;
}
