import { useEffect, useRef, useState } from 'react';
import { Button, Segmented } from '../../ui/controls';
import { adjacentMines, canMove2048, flagMine, guessCard, move2048, revealMine, start2048, startHigherLower, startMines, ticComputer, ticWinner, type Direction, type TicCell } from './game-model';
import { site } from '../../site';

function TicTacToe(){
 const [board,setBoard]=useState<TicCell[]>(()=>Array<TicCell>(9).fill(null));
 const [computer,setComputer]=useState(false),[wins,setWins]=useState(0);
 const winner=ticWinner(board);
 useEffect(()=>{
  if(!computer||winner)return;
  const timer=window.setTimeout(()=>{setBoard(ticComputer(board));setComputer(false);},350);
  return()=>window.clearTimeout(timer);
 },[board,computer,winner]);
 function play(i:number){
  if(computer||winner||board[i])return;
  const next=board.map((cell,n)=>n===i?'X' as const:cell);
  setBoard(next);const result=ticWinner(next);
  if(result==='X')setWins(w=>w+1);
  if(!result)setComputer(true);
 }
 return <div className="sl-stack"><p role="status">{winner==='X'?'You win!':winner==='O'?'The computer won.':winner==='draw'?'Draw.':computer?'Computer’s turn…':'Your turn — you are X.'}</p>
  <div className="react-game-grid" style={{gridTemplateColumns:'repeat(3,minmax(0,1fr))'}} role="group" aria-label="Tic-Tac-Toe board">{board.map((value,i)=><Button key={i} variant="outline" className="react-game-cell" disabled={Boolean(value||winner||computer)} aria-label={'Row '+(Math.floor(i/3)+1)+', column '+(i%3+1)+(value?', '+value:', empty')} onClick={()=>play(i)}>{value??'·'}</Button>)}</div>
  <p>Wins in this visit: {wins}</p><Button variant="outline" onClick={()=>{setBoard(Array<TicCell>(9).fill(null));setComputer(false);}}>Play again</Button>
 </div>;
}
function HigherLower(){
 const [state,setState]=useState(()=>startHigherLower()),[best,setBest]=useState(0);
 function guess(direction:'higher'|'lower'){const next=guessCard(state,direction);setState(next);setBest(v=>Math.max(v,next.streak));}
 return <div className="sl-stack"><p>Streak: {state.streak} · Best this visit: {best} · {state.deck.length} cards remaining</p>
  <div className="react-playing-card" data-red={state.current.suit==='♥'||state.current.suit==='♦'} aria-label={state.current.rank+' '+state.current.suit}><strong>{state.current.rank}</strong><span>{state.current.suit}</span></div>
  <p role="status">{state.message}{state.status==='complete'?' The deck is complete.':''}</p>
  <div className="sl-row"><Button disabled={state.status!=='playing'} onClick={()=>guess('lower')}>Lower</Button><Button disabled={state.status!=='playing'} onClick={()=>guess('higher')}>Higher</Button><Button variant="outline" onClick={()=>setState(startHigherLower())}>Play again</Button></div>
  <p className="sl-help">Ace is low. Equal ranks are a push and do not change the streak. No betting or money is involved.</p>
 </div>;
}
const arrows:Record<string,Direction>={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
function TileGame(){
 const [state,setState]=useState(()=>start2048()),[best,setBest]=useState(0);
 const touch=useRef<{x:number;y:number}|null>(null);
 const over=!canMove2048(state.tiles);
 function move(direction:Direction){if(over)return;const next=move2048(state,direction);setState(next);setBest(v=>Math.max(v,next.score));}
 return <div className="sl-stack"><p>Score: {state.score} · Best this visit: {best}</p>
  <div className="react-game-grid react-tile-grid" style={{gridTemplateColumns:'repeat(4,minmax(0,1fr))'}} role="group" aria-label="2048 board" tabIndex={0} onKeyDown={e=>{const direction=arrows[e.key];if(direction){e.preventDefault();move(direction);}}}
   onTouchStart={e=>{const point=e.touches[0];if(point)touch.current={x:point.clientX,y:point.clientY};}}
   onTouchEnd={e=>{const from=touch.current,to=e.changedTouches[0];touch.current=null;if(!from||!to)return;const dx=to.clientX-from.x,dy=to.clientY-from.y;if(Math.max(Math.abs(dx),Math.abs(dy))>=24)move(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');}}>
    {state.tiles.map((value,i)=><div key={i} className="react-game-tile" data-filled={value>0} style={value?{background:'var(--sl-chart-'+(Math.min(4,Math.max(1,Math.floor(Math.log2(value)/2))))+')',color:'#fff'}:undefined} aria-label={'Tile '+(i+1)+': '+(value||'empty')}>{value||'·'}</div>)}
  </div>
  <p role="status">{over?'No more moves — game over.':state.tiles.some(v=>v>=2048)?'You reached 2048! Continue or restart.':'Merge equal tiles. Use the arrow keys while the board is focused, swipe, or use these controls.'}</p>
  <div className="sl-row">{(['left','up','down','right'] as const).map(direction=><Button key={direction} variant="outline" disabled={over} onClick={()=>move(direction)}>{direction[0]!.toUpperCase()+direction.slice(1)}</Button>)}</div>
  <Button variant="outline" onClick={()=>setState(start2048())}>Restart 2048</Button>
 </div>;
}
function Minesweeper(){
 const [state,setState]=useState(startMines),[mode,setMode]=useState('reveal');
 return <div className="sl-stack"><p role="status">{state.status==='won'?'You cleared the board!':state.status==='lost'?'Mine hit — game over.':'Mines left: '+(10-state.flagged.length)}</p>
  <Segmented label="Cell action" options={[{id:'reveal',label:'Reveal'},{id:'flag',label:'Flag'}]} value={mode} onChange={setMode}/>
  <div className="react-game-grid react-mine-grid" style={{gridTemplateColumns:'repeat(9,minmax(0,1fr))'}} role="group" aria-label="Minesweeper board">{Array.from({length:81},(_,i)=>{
   const revealed=state.revealed.includes(i),mine=revealed&&state.mines.includes(i),flagged=state.flagged.includes(i),count=revealed&&!mine?adjacentMines(state,i):0;
   return <Button key={i} variant={revealed?'ghost':'outline'} className="react-game-cell" disabled={state.status!=='playing'||revealed} aria-label={'Row '+(Math.floor(i/9)+1)+', column '+(i%9+1)+', '+(mine?'mine':revealed?'revealed '+count:flagged?'flagged':'hidden')} onClick={()=>setState(mode==='flag'?flagMine(state,i):revealMine(state,i))} onContextMenu={e=>{e.preventDefault();setState(flagMine(state,i));}}>{mine?'×':revealed?count||'·':flagged?'⚑':''}</Button>;
  })}</div>
  <p className="sl-help">The first revealed cell and its neighbours are safe. Switch to Flag mode or right-click a cell to flag it.</p><Button variant="outline" onClick={()=>setState(startMines())}>Restart Minesweeper</Button>
 </div>;
}
const colors=['Green','Red','Yellow','Blue'] as const;
const colorValues=['#237d53','#ad343c','#987119','#315ba7'] as const;
function Simon(){
 const [sequence,setSequence]=useState<number[]>([]),[step,setStep]=useState(0),[lit,setLit]=useState(-1),[phase,setPhase]=useState<'idle'|'watch'|'play'|'next'|'lost'>('idle'),[best,setBest]=useState(0);
 const run=useRef(0);
 useEffect(()=>{
  if(phase!=='watch'&&phase!=='next')return;
  const token=++run.current;const timers:number[]=[];
  const later=(fn:()=>void,delay:number)=>timers.push(window.setTimeout(()=>{if(run.current===token)fn();},delay));
  if(phase==='watch'){
   sequence.forEach((color,i)=>{later(()=>setLit(color),i*650);later(()=>setLit(-1),i*650+400);});
   later(()=>{setStep(0);setPhase('play');},sequence.length*650);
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
 return <div className="sl-stack"><p>Round: {sequence.length} · Best this visit: {best}</p><p role="status">{phase==='idle'?'Press Start to begin.':phase==='watch'?'Watch the pattern'+(lit>=0?': '+colors[lit]:'…'):phase==='play'?'Your turn — repeat the pattern.':phase==='next'?'Correct! Next round…':'Wrong sequence — restart to try again.'}</p>
 <div className="react-game-grid" style={{gridTemplateColumns:'repeat(2,minmax(0,1fr))'}} role="group" aria-label="Simon pads">{colors.map((color,i)=><Button key={color} className="react-simon-pad" disabled={phase!=='play'} style={{background:colorValues[i],color:'white',opacity:phase==='watch'&&lit!==i?0.45:1,outline:lit===i?'4px solid currentColor':undefined}} onClick={()=>tap(i)}>{color}</Button>)}</div>
 <Button variant="outline" onClick={start}>{phase==='idle'?'Start':'Restart Simon'}</Button></div>;
}
const catalogue=[
 ['solitaire','Solitaire'],['blackjack','Blackjack'],['higherlower','Higher or Lower'],['snake','Snake'],['2048','2048'],['tictactoe','Tic-Tac-Toe'],['simon','Simon Says'],['whackamole','Whack-a-Mole'],['minesweeper','Minesweeper'],['breakout','Breakout'],['flappybird','Flappy Bird'],['blockblast','Block Blast'],['wordle','Wordle'],['crossword','Crossword'],['connections','Connections'],['ultimatettt','Ultimate Tic-Tac-Toe'],['wordassoc','Word Solitaire'],['jellybusters','Jelly Busters'],['crossyroad','Crossy Road'],['openkrillion','OpenKrillion']
] as const;
const migrated={tictactoe:TicTacToe,higherlower:HigherLower,'2048':TileGame,minesweeper:Minesweeper,simon:Simon};
type GameId=keyof typeof migrated;
function isMigrated(id:string):id is GameId{return Object.hasOwn(migrated,id);}
export function Games(){
 const [selected,setSelected]=useState<GameId|null>(null);
 const Game=selected?migrated[selected]:null;
 return <section className="study-panel sl-stack" aria-label="Games workspace">
  <p>Take a short study break. These games are for recreation, not learning evidence. Preview scores stay in this visit and are not published to leaderboards.</p>
  {Game?<><Button variant="ghost" onClick={()=>setSelected(null)}>← All games</Button><h2>{catalogue.find(([id])=>id===selected)?.[1]}</h2><Game/></>:<>
   <h2>Play in the React preview</h2><div className="app-tool-grid">{catalogue.filter(([id])=>isMigrated(id)).map(([id,label])=><Button variant="outline" key={id} onClick={()=>{if(isMigrated(id))setSelected(id);}}>{label}</Button>)}</div>
   <h2>Remaining original games</h2><div className="app-tool-grid">{catalogue.filter(([id])=>!isMigrated(id)).map(([id,label])=><a className="app-tool-tile" key={id} href={site.origin+(id==='openkrillion'?'/openkrillion/':'/games')}><strong>{label}</strong><span>Open original website ↗</span></a>)}</div>
  </>}
 </section>;
}
