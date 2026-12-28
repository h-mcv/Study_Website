import {useGameProgress,useReportScore} from './GameProgress';
import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {jellyLevels,jellyPosition,jellyCellCenter,jellyCellSize,startJelly,launchJelly,relaunchJelly,stepJelly} from './jelly-model';

export function JellyBusters(){
 const progress=useGameProgress();
 const [game,setGame]=useState(()=>startJelly(typeof progress?.preferences.levelIndex==='number'&&Number.isInteger(progress.preferences.levelIndex)?progress.preferences.levelIndex:0)),[running,setRunning]=useState(false),[best,setBest]=useState(0);
 const ref=useRef<HTMLCanvasElement>(null);
 const level=jellyLevels[game.level]!;
 const active=running&&game.status==='playing';
 useReportScore(Math.max(best,game.score));
 useEffect(()=>{const pause=()=>{if(document.hidden)setRunning(false);};document.addEventListener('visibilitychange',pause);return()=>document.removeEventListener('visibilitychange',pause);},[]);
 useEffect(()=>{
  if(!active)return;
  let frame=0,last=0;
  function tick(now:number){const dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;setGame(s=>stepJelly(s,dt));frame=requestAnimationFrame(tick);}
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[active]);
 useEffect(()=>{
  const ctx=ref.current?.getContext('2d');if(!ctx)return;
  ctx.clearRect(0,0,680,680);
  const backdrop=ctx.createLinearGradient(0,0,680,680);backdrop.addColorStop(0,'#24394e');backdrop.addColorStop(1,'#101928');ctx.fillStyle=backdrop;ctx.fillRect(0,0,680,680);
  ctx.strokeStyle='#465c6e';ctx.lineWidth=24;ctx.beginPath();ctx.roundRect(30,30,620,620,46);ctx.stroke();ctx.strokeStyle='#91a5b2';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#0f1822';ctx.fillRect(100,100,480,480);
  game.grid.forEach((color,index)=>{if(!color)return;const {x,y}=jellyCellCenter(index);ctx.fillStyle=level.colors[color]??'#999';ctx.beginPath();ctx.roundRect(x-jellyCellSize/2+.5,y-jellyCellSize/2+.5,jellyCellSize-1,jellyCellSize-1,2);ctx.fill();});
  for(const u of game.units){if(u.slot!==null)continue;const p=jellyPosition(u.distance);ctx.fillStyle=level.colors[u.color]??'#888';ctx.beginPath();ctx.arc(p.x,p.y,13,0,2*Math.PI);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(String(u.points),p.x,p.y+4);}
  for(const s of game.shots){const p=jellyCellCenter(s.target),t=1-s.remaining/.13;const x=s.x+(p.x-s.x)*t,y=s.y+(p.y-s.y)*t,tail=Math.max(0,t-.18);ctx.strokeStyle=level.colors[s.color]??'#fff';ctx.lineWidth=4;ctx.lineCap='round';ctx.globalAlpha=.55;ctx.beginPath();ctx.moveTo(s.x+(p.x-s.x)*tail,s.y+(p.y-s.y)*tail);ctx.lineTo(x,y);ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle=level.colors[s.color]??'#fff';ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();}
 },[game,level]);
 function reset(next:number){setBest(v=>Math.max(v,game.score));const fresh=startJelly(next);setGame(fresh);progress?.setPreference('levelIndex',fresh.level);setRunning(true);}
 return <div className="sl-stack">
  <h3>{level.title}</h3>
  <div className="arcade-score"><span><small>Score</small><b>{game.score}</b></span><span><small>Pixels left</small><b>{Object.values(game.counts).reduce((a,b)=>a+b,0)}</b></span><span><small>Level</small><b>{game.level+1}/{jellyLevels.length}</b></span></div>
  <canvas ref={ref} width={680} height={680} role="img" aria-label="Jelly Busters playfield" style={{width:'100%',maxWidth:600,borderRadius:8}}/>
  <p role="status">{game.status==='won'?'Picture cleared!':game.status==='lost'?'Parking bar full — try again.':active?'Launch matching colours to clear exposed pixels.':'Paused. Start or resume to launch jellies.'}</p>
  <div className="sl-row">{game.status==='won'?<Button onClick={()=>reset(game.level+1)}>Next level</Button>:game.status==='lost'?<Button onClick={()=>reset(game.level)}>Retry level</Button>:<Button onClick={()=>setRunning(v=>!v)}>{running?'Pause':'Start or resume'}</Button>}<Button variant="outline" onClick={()=>reset(game.level)}>Restart level</Button></div>
  <h4>Launch queues</h4>
  <div role="group" aria-label="Jelly launch queues" style={{display:'grid',gridTemplateColumns:'repeat(5,minmax(0,1fr))',gap:6}}>
   {game.columns.map((queue,i)=><div className="sl-stack" key={i} style={{gap:4}}>{queue.slice(0,3).map((color,j)=>j===0?<Button key={j} size="sm" disabled={!active||!color} aria-label={'Launch column '+(i+1)+', colour '+color} onClick={()=>setGame(s=>launchJelly(s,i))} style={{minWidth:0,padding:4,background:level.colors[color],color:'#fff',fontWeight:800,textShadow:'0 1px 3px rgba(0,0,0,.85)'}} ><span key={color} className="arcade-word-arrival">20</span></Button>:<div key={j} aria-hidden="true" style={{background:level.colors[color],height:20,borderRadius:5,border:'1px solid #999'}}/>)}</div>)}
  </div>
  <h4>Parking bar · {game.units.filter(u=>u.slot!==null).length}/5 occupied</h4>
  <div role="group" aria-label="Jelly parking bar" style={{display:'grid',gridTemplateColumns:'repeat(5,minmax(0,1fr))',gap:6}}>{Array.from({length:5},(_,i)=>{const u=game.units.find(v=>v.slot===i);return <Button key={i} size="sm" variant="outline" disabled={!active||!u} style={{minWidth:0,padding:3,...(u?{background:level.colors[u.color],color:'#fff',fontWeight:800,textShadow:'0 1px 3px rgba(0,0,0,.85)'}:{})}} aria-label={u?'Relaunch slot '+(i+1)+', '+u.color+', '+u.points+' shots':'Empty parking slot '+(i+1)} onClick={()=>setGame(s=>relaunchJelly(s,i))}>{u?<span key={u.id} className="arcade-word-arrival">{u.points}</span>:'·'}</Button>;})}</div>
  <p className="sl-help">Jellies travel around the picture and shoot matching exposed pixels. A jelly with shots remaining parks at the end of a circuit; matching colours combine. Relaunch parked jellies to keep the bar clear.</p>
 </div>;
}
