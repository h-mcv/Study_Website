import {useEffect,useRef,useState,type ReactNode} from 'react';

/** Keep only nearby PDF canvases mounted. All edits live in the parent draft,
 * so scrolling or changing pages never discards answer content. */
export function NearbyPaperPage({id,active,children,onActivate}:{id:string;active:boolean;children:ReactNode;onActivate:()=>void}){
 const ref=useRef<HTMLDivElement>(null),[near,setNear]=useState(false),[focused,setFocused]=useState(false);
 const [height,setHeight]=useState<number|null>(null);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  if(typeof IntersectionObserver==='undefined'){setNear(true);return;}
  const observer=new IntersectionObserver(entries=>setNear(entries[0]?.isIntersecting??false),{rootMargin:'900px 0px'});
  observer.observe(el);return()=>observer.disconnect();
 },[]);
 const shown=active||near||focused;
 useEffect(()=>{
  const el=ref.current;if(!shown||!el||typeof ResizeObserver==='undefined')return;
  const observer=new ResizeObserver(()=>{const h=el.getBoundingClientRect().height;if(h>0)setHeight(h);});observer.observe(el);return()=>observer.disconnect();
 },[shown]);
 return <div ref={ref} id={'paper-slot-'+id} className="parity-paper-slot" onPointerDownCapture={onActivate} onFocusCapture={()=>{setFocused(true);onActivate();}} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}>{shown?children:<div className="parity-paper-placeholder" style={height?{minHeight:height}:undefined} aria-label="PDF page loads when nearby"/>}</div>;
}
