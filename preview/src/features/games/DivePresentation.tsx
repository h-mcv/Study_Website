import { useCallback,useEffect,useRef } from 'react';
import { DiveOcean } from './DiveOcean';
import { TIERS,BANDS } from '../../../../openkrillion/rules.js';
import { Button } from '../../ui/controls';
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
export function DivePresentation({score,round,completed,buddy,gold,settings,phase,remaining,tier,sound}:{score:number;round:number;completed:boolean;buddy:DiveBuddy;gold:boolean;settings:DivePresentationSettings;phase:string;remaining:number;tier:string|null;sound?:DiveSound|undefined}){
 const {depth,zone}=diveDepthZone(score),progress=completed?7:Math.max(0,Math.min(7,round)),gradient=depth<200?'#1e6b95':depth<1000?'#17415d':depth<3000?'#12243c':depth<6000?'#0c182b':'#080f20';
 return <figure className={'ok-react-ocean'+(settings.lowPower?' ok-react-still':'')+(settings.colorblind?' ok-react-contrast':'')} aria-label={'Dive depth '+depth+' metres, '+zone}>
  <div className="ok-react-scene" style={{background:'linear-gradient(180deg,'+gradient+',#050e20)'}}>
   <DiveOcean depth={depth} tier={tier} lowPower={settings.lowPower} phase={phase}/>
   <Button variant="ghost" size="sm" className="ok-react-buddy" aria-label="Say hello to your dive buddy" onClick={()=>sound?.('blub',true)}><img src={images[buddy==='krill'&&gold?'gold':buddy]} alt={buddy==='krill'&&gold?'Golden Krill':buddy+' dive buddy'}/></Button>
   <div className="ok-react-depth"><strong>{depth.toLocaleString('en-IE')} m</strong><span>{zone}</span></div>
   <div className="ok-react-rail" aria-hidden="true"><span style={{top:Math.min(100,depth/70)+'%'}}/></div>
  </div>
  <figcaption className="ok-react-caption"><span>{progress}/7 prompts completed</span><span>{completed?'Dive complete':phase==='answer'?remaining+'s':phase==='paused'?'Paused':phase==='preview'?'Descending…':'Ready'}</span></figcaption>
  <div className="ok-react-rounds" aria-hidden="true">{Array.from({length:7},(_,i)=><span key={i} data-complete={i<progress} data-current={i===progress&&!completed}>{i<progress?'✓':i+1}</span>)}</div>
 </figure>;
}

type Result={round:number;tier:string|null;answer:string|null;score:number};
export function DiveResultChart({results,score,contrast}:{results:readonly Result[];score:number;contrast:boolean}){
 const colour=(tier:string|null)=>tier&&Object.hasOwn(TIERS,tier)?TIERS[tier as keyof typeof TIERS].color:'#8fa3c4';
 const label=(tier:string|null)=>tier&&Object.hasOwn(TIERS,tier)?TIERS[tier as keyof typeof TIERS].name:'Miss';
 const total=Math.max(0,Math.min(700,score));
 return <div className="sl-stack">
  <figure className="ok-react-result"><figcaption>Round scores · deeper is rarer</figcaption><svg viewBox="0 0 360 168" role="img" aria-label={results.map(r=>'Round '+(r.round+1)+': '+r.score+' points').join('; ')}>
   {[0,25,50,75,100].map(value=><g key={value}><path d={'M32 '+(16+value*1.25)+' H350'} stroke="currentColor" opacity=".18"/><text x="27" y={20+value*1.25} fontSize="10" textAnchor="end" fill="currentColor">{value}</text></g>)}
   {results.map((r,i)=>{const x=55+i*45,y=16+Math.max(0,Math.min(100,r.score))*1.25;return <g key={r.round}><title>{(r.answer??'No answer')+' · '+label(r.tier)+' · '+r.score}</title><path d={'M'+x+' 16 V'+y} stroke={contrast?'currentColor':colour(r.tier)} strokeWidth="2" opacity=".8"/><circle cx={x} cy={y} r={5} fill={colour(r.tier)} stroke={contrast?'currentColor':'none'}/><text x={x} y={Math.min(155,y+12)} textAnchor="middle" fill="currentColor" fontSize="10">{r.score}</text><text x={x} y="165" textAnchor="middle" fill="currentColor" fontSize="10">{i+1}</text></g>;})}
  </svg></figure>
  <div className="sl-stack"><strong>The bearing</strong><div className="ok-react-band-track" aria-label={'Total score '+total+' of 700'}>{BANDS.map(b=><div key={b.tier} style={{flex:b.max-b.min+1,background:colour(b.tier)}} title={b.name+' '+b.min+'–'+b.max}/>) }<span style={{left:total/7+'%'}}/></div><div className="sl-row" style={{fontSize:12,justifyContent:'space-between'}}><span>0 points</span><strong>{total} points</strong><span>700 points</span></div>{BANDS.map(b=><div key={b.tier} className="sl-row" style={{fontSize:12}}><span style={{width:10,height:10,borderRadius:2,background:colour(b.tier),flexShrink:0}}/><strong>{b.name}</strong><span>{b.min}–{b.max}</span></div>)}</div>
 </div>;
}
