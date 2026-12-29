import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore,type ReactNode} from 'react';
import {flushSync} from 'react-dom';
import {fancyEnabled,motionEnabled,subscribeMotion} from './preference';
import {coins,confetti} from './effects';
import {canSweep,sweep} from './fancy';

/** The parts of the "Fancy" effects that belong inside a screen's own markup. */
export const useFancy=()=>useSyncExternalStore(subscribeMotion,fancyEnabled,()=>false);

/** Text whose characters roll over as they change. Reads the same as plain text. */
export function RollingText({value}:{value:string}){
 if(!useFancy())return value;
 // Keyed from the right, so that units stay units when a number grows.
 return <span className="motion-rolling" data-motion-skip="">{[...value].map((character,index)=><span key={(value.length-index)+':'+character} className="motion-digit">{character}</span>)}</span>;
}

/** A number that counts up to its value when it appears or changes. */
export function CountUp({value,from=0,time=900}:{value:number;from?:number;time?:number}){
 const fancy=useFancy();
 const [shown,setShown]=useState(fancy?from:value),latest=useRef(shown);
 latest.current=shown;
 useEffect(()=>{
  if(!fancy){setShown(value);return;}
  const start=latest.current,began=performance.now();
  let frame=requestAnimationFrame(function step(now){
   const progress=Math.min(1,(now-began)/time);
   setShown(Math.round(start+(value-start)*(1-(1-progress)**3)));
   if(progress<1)frame=requestAnimationFrame(step);
  });
  return()=>cancelAnimationFrame(frame);
 },[value,fancy,time]);
 return <>{fancy?shown:value}</>;
}

/** A score drawn as a ring that fills, with confetti for a great one. */
export function ScoreRing({percent}:{percent:number}){
 const fancy=useFancy(),ring=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!fancy||percent<80)return;
  const timer=setTimeout(()=>{
   const rect=ring.current?.getBoundingClientRect();
   if(rect&&fancyEnabled())confetti(rect.left+rect.width/2,rect.top+rect.height/2,percent===100?110:70);
  },1000);
  return()=>clearTimeout(timer);
 },[fancy,percent]);
 if(!fancy)return null;
 return <div className="motion-score" ref={ring} aria-hidden="true" data-motion-skip="">
  <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle className={'motion-score-fill'+(percent>=80?' great':percent>=50?' fair':'')} cx="60" cy="60" r="52" pathLength="100" style={{strokeDasharray:'100',strokeDashoffset:100-percent}}/></svg>
  <strong><CountUp value={percent}/>%</strong>
 </div>;
}

/** A ring that drains as time runs out. */
export function TimeRing({fraction,size=20,children}:{fraction:number;size?:number;children?:ReactNode}){
 const left=Math.max(0,Math.min(1,fraction));
 return <span className="motion-time-ring" style={{width:size,height:size}} data-motion-skip="">
  <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle className="motion-time-left" cx="60" cy="60" r="52" pathLength="100" style={{strokeDasharray:'100',strokeDashoffset:100-left*100}}/></svg>
  {children}
 </span>;
}

/** Confetti, once, when something has been finished. */
export function Celebrate(){
 const mark=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  const timer=setTimeout(()=>{
   const rect=mark.current?.parentElement?.getBoundingClientRect();
   if(rect?.width&&fancyEnabled())confetti(rect.left+rect.width/2,Math.max(90,rect.top+60));
  },250);
  return()=>clearTimeout(timer);
 },[]);
 return <span ref={mark} hidden/>;
}

let seenCoins:number|null=null;
/** A coin balance. If it has grown since you last looked, the coins fly in. */
export function CoinBalance({value}:{value:number}){
 const fancy=useFancy(),balance=useRef<HTMLSpanElement>(null);
 const [from]=useState(()=>seenCoins!==null&&seenCoins<value?seenCoins:value);
 useEffect(()=>{
  const gained=seenCoins!==null&&value>seenCoins;
  seenCoins=value;
  const rect=balance.current?.getBoundingClientRect();
  if(gained&&fancy&&rect)coins(new DOMRect(innerWidth/2,innerHeight*.7,0,0),rect);
 },[value,fancy]);
 return <span ref={balance}><CountUp value={value} from={from} time={1100}/></span>;
}

/** A loading message, with the outline of what is coming while you wait. */
export function LoadingNote({children,className,style}:{children:ReactNode;className?:string;style?:React.CSSProperties}){
 const fancy=useFancy();
 return <><p role="status" className={className} style={style}>{children}</p>{fancy&&<div className="motion-skeleton" aria-hidden="true" data-motion-skip=""><i/><i/><i/><i/></div>}</>;
}

/** Holds back a change of appearance just long enough to sweep it in. */
export function useSweptTheme<T extends string>(theme:T):T{
 const [shown,setShown]=useState(theme);
 useLayoutEffect(()=>{
  if(theme===shown)return;
  if(motionEnabled()&&canSweep())sweep(()=>flushSync(()=>setShown(theme)));
  else setShown(theme);
 },[theme,shown]);
 return shown;
}
