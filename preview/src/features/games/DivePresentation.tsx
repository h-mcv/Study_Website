import { useCallback,useEffect,useRef } from 'react';
import { Sound } from '../../../../openkrillion/sound.js';
import { diveDepthZone,type DiveBuddy,type DivePresentationSettings } from './krillion-model';
import './krillion-presentation.css';

const images={
 krill:new URL('../../../../openkrillion/assets/krill.svg',import.meta.url).href,
 gold:new URL('../../../../openkrillion/assets/krill-gold.svg',import.meta.url).href,
 schooler:new URL('../../../../openkrillion/assets/schooler.svg',import.meta.url).href,
 rare:new URL('../../../../openkrillion/assets/rare.svg',import.meta.url).href,
 deepcut:new URL('../../../../openkrillion/assets/deepcut.svg',import.meta.url).href,
 evil:new URL('../../../../openkrillion/assets/evil.svg',import.meta.url).href
};
// Reuse one legacy audio engine. Its visibility listener is installed once, rather
// than every time the game is mounted. A generation prevents late initialization
// from playing a cue after the component is closed or sound is disabled.
let engine:Sound|undefined;
export type DiveSound=(cue:string,initialize?:boolean)=>void;
export function useDiveSound(muted:boolean):DiveSound{
 const generation=useRef(0);
 useEffect(()=>{
  generation.current++;engine?.mute(muted);
  return()=>{generation.current++;engine?.mute(true);};
 },[muted]);
 return useCallback((cue,initialize=false)=>{
  if(muted)return;
  if(initialize){
   const version=generation.current;
   const audio=engine??(engine=new Sound());
   audio.mute(false);
   void audio.init().then(()=>{if(generation.current===version)audio.event(cue);}).catch(()=>{});
  }else if(engine){engine.event(cue);}
 },[muted]);
}
const bubbles=Array.from({length:14},(_,i)=>({x:((i*73+19)%560)+20,y:((i*47+11)%154)+12,r:2+i%4}));
export function DivePresentation({score,round,completed,buddy,gold,settings,phase,remaining}:{score:number;round:number;completed:boolean;buddy:DiveBuddy;gold:boolean;settings:DivePresentationSettings;phase:string;remaining:number}){
 const {depth,zone}=diveDepthZone(score),progress=completed?7:Math.max(0,Math.min(7,round)),gradient=depth<200?'#1e6b95':depth<1000?'#17415d':depth<3000?'#12243c':depth<6000?'#0c182b':'#080f20';
 return <figure className={'ok-react-ocean'+(settings.lowPower?' ok-react-still':'')+(settings.colorblind?' ok-react-contrast':'')} aria-label={'Dive depth '+depth+' metres, '+zone}>
  <div className="ok-react-scene" style={{background:'linear-gradient(180deg,'+gradient+',#050e20)'}}>
   <svg viewBox="0 0 600 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="ok-react-water">
    <g fill="#e1f8ff" opacity=".12"><path d="M58 0h15L4 180H0z"/><path d="M236 0h12L143 180h-26z"/><path d="M470 0h10L560 180h-24z"/></g>
    <g className="ok-react-bubbles" fill="none" stroke="#bceafa" opacity=".55">{bubbles.slice(0,settings.lowPower?5:14).map((b,i)=><circle key={i} cx={b.x} cy={b.y} r={b.r} strokeWidth="1.2"/>)}</g>
    <path d="M0 166l33-24 40 14 29-8 20 14 52-10 42 21 41-13 30 20H0zm600-4-48-28-30 20-40-8-27 21-43-13-34 26h222z" fill="#030b18" opacity=".9"/>
   </svg>
   <div className="ok-react-buddy"><img src={images[buddy==='krill'&&gold?'gold':buddy]} alt={buddy==='krill'&&gold?'Golden Krill':buddy+' dive buddy'}/></div>
   <div className="ok-react-depth"><strong>{depth.toLocaleString('en-IE')} m</strong><span>{zone}</span></div>
   <div className="ok-react-rail" aria-hidden="true"><span style={{top:Math.min(100,depth/70)+'%'}}/></div>
  </div>
  <figcaption className="ok-react-caption"><span>{progress}/7 prompts completed</span><span>{completed?'Dive complete':phase==='answer'?remaining+'s':phase==='paused'?'Paused':phase==='preview'?'Descending…':'Ready'}</span></figcaption>
  <div className="ok-react-rounds" aria-hidden="true">{Array.from({length:7},(_,i)=><span key={i} data-complete={i<progress} data-current={i===progress&&!completed}>{i<progress?'✓':i+1}</span>)}</div>
 </figure>;
}
