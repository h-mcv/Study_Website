import {useEffect,useRef} from 'react';
import {Seascape} from '../../../../openkrillion/seascape.js';
import {TIERS} from '../../../../openkrillion/rules.js';
import {DROP_MS,easeInOut} from '../../../../openkrillion/presentation.js';

type Tier=keyof typeof TIERS;
type SceneState={depth:number;tier:string|null;lowPower:boolean;phase:string};
const stops=[[0,[29,85,128]],[150,[18,58,94]],[350,[11,21,38]],[800,[8,16,32]],[1400,[5,10,20]],[2600,[3,7,15]],[5200,[2,5,11]]] as const;
const random=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453123;return v-Math.floor(v);};
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
function colourAt(depth:number){
 const index=stops.findIndex(([d])=>d>depth);
 if(index<=0)return 'rgb('+stops[index<0?stops.length-1:0]![1].join(',')+')';
 const [start,a]=stops[index-1]!,[end,b]=stops[index]!,mix=(depth-start)/(end-start);
 return 'rgb('+a.map((v,i)=>Math.round(v+(b[i]!-v)*mix)).join(',')+')';
}
const tierColor=(tier:string|null)=>tier&&Object.hasOwn(TIERS,tier)?TIERS[tier as Tier].color:'#8fa3c4';
const duration=(tier:string|null)=>tier&&Object.hasOwn(DROP_MS,tier)?DROP_MS[tier as keyof typeof DROP_MS]:900;

/** Reuse the original generated pixel-art seascape, without the legacy Ocean
 * class's document-wide selectors, uncontrolled RAF or relative sprite URLs.
 * Each mounted game owns exactly one cancellable animation and observer. */
export function DiveOcean({depth,tier,lowPower,phase}:SceneState){
 const canvas=useRef<HTMLCanvasElement>(null),latest=useRef<SceneState>({depth,tier,lowPower,phase});
 useEffect(()=>{latest.current={depth,tier,lowPower,phase};},[depth,tier,lowPower,phase]);
 useEffect(()=>{
  const element=canvas.current,context=element?.getContext('2d',{alpha:false});
  if(!element||!context)return;
  const node=element,ctx=context;
  let scenery:Seascape|null=null;
  try{scenery=new Seascape();}catch{/* The plain ocean still works without the cached landscape. */}
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let active=true,frame=0,lastPaint=0,width=0,height=0,from=latest.current.depth,target=from,camera=from,started=0,elapsed=0;
  let lastTier:string|null=latest.current.tier,seenPhase=latest.current.phase;
  const resize=()=>{
   const rect=node.getBoundingClientRect();
   width=Math.max(1,Math.min(1400,Math.round(rect.width)));height=Math.max(1,Math.min(700,Math.round(rect.height)));
   // The original scene is pixel art. Half-resolution drawing reduces cost.
   node.width=Math.max(1,Math.ceil(width/2));node.height=Math.max(1,Math.ceil(height/2));
   ctx.setTransform(node.width/width,0,0,node.height/height,0,0);ctx.imageSmoothingEnabled=false;
  };
  resize();
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
  observer?.observe(node);
  function paint(now:number){
   const state=latest.current;
   if(state.depth!==target){from=camera;target=state.depth;started=now;lastTier=state.tier;}
   if(state.phase!==seenPhase){seenPhase=state.phase;if(state.phase==='idle'){camera=target;started=0;}}
   const still=reduced.matches||state.lowPower;
   elapsed=still?0:Math.min(1000000,elapsed+Math.min(50,Math.max(0,now-lastPaint)));
   const progress=still||!started?1:clamp((now-started)/duration(lastTier),0,1);
   camera=from+(target-from)*easeInOut(progress);
   if(progress===1)camera=target;
   const sea=height*.24-camera*.6,worldY=(d:number)=>height*.48+(d-camera)*.6;
   const gradient=ctx.createLinearGradient(0,0,0,height);
   gradient.addColorStop(0,colourAt(Math.max(0,camera-150)));gradient.addColorStop(1,colourAt(camera+180));
   ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
   if(sea>0){
    const sky=ctx.createLinearGradient(0,0,0,Math.max(1,sea));sky.addColorStop(0,'#81cbe8');sky.addColorStop(1,'#eaf6fa');ctx.fillStyle=sky;ctx.fillRect(0,0,width,sea);
    ctx.fillStyle='#ffdf85';ctx.fillRect(width*.8-10,Math.max(3,sea*.2),20,20);
    ctx.fillStyle='#c8e0e8';ctx.fillRect(width*.2,sea*.4,48,8);ctx.fillRect(width*.22,sea*.4-5,26,8);
   }
   if(scenery)scenery.draw(ctx,width,height,worldY);
   ctx.save();ctx.globalAlpha=.12;ctx.fillStyle='#bceafa';
   for(let i=0;i<3;i++){const x=width*(.2+i*.29);if(camera<300){ctx.beginPath();ctx.moveTo(x,Math.max(0,sea));ctx.lineTo(x+10,Math.max(0,sea));ctx.lineTo(x+width*(i===0?-.2:.18),height);ctx.lineTo(x-25,height);ctx.closePath();ctx.fill();}}
   ctx.restore();
   for(let i=0;i<(state.lowPower?32:90);i++){
    const x=random(i+91)*width,y=((random(i+331)*height+elapsed*.006*(1+random(i)*4)+camera*.35)%height+height)%height;
    if(y<sea)continue;
    ctx.fillStyle='rgba(190,224,248,'+(.08+random(i+2)*.24)+')';ctx.fillRect(x,y,random(i+20)>.8?2:1,random(i+20)>.8?2:1);
   }
   for(let i=0;i<(state.lowPower?3:9);i++){
    const x=random(i+741)*width+Math.sin(elapsed*.0003+i)*8,y=height-((elapsed*.016+random(i+94)*height)%(height*.9));
    if(y<sea)continue;ctx.strokeStyle='#bceafa66';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,2+i%3,0,Math.PI*2);ctx.stroke();
   }
   if(progress<1&&!still&&target>from){
    const colour=tierColor(lastTier),count=lastTier==='krillion'?35:lastTier==='deepcut'?24:12;
    ctx.save();ctx.globalAlpha=Math.sin(progress*Math.PI)*.8;ctx.fillStyle=colour;
    for(let i=0;i<count;i++){const a=random(i+371)*Math.PI*2,r=(25+random(i+814)*width*.28)*progress;const x=width*.48+Math.cos(a)*r,y=height*.45+Math.sin(a)*r*.55;ctx.fillRect(x,y,lastTier==='krillion'?3:2,lastTier==='krillion'?3:2);}
    ctx.restore();
   }
   const shade=ctx.createLinearGradient(0,height*.65,0,height);shade.addColorStop(0,'#050a1400');shade.addColorStop(1,'#050a1499');ctx.fillStyle=shade;ctx.fillRect(0,height*.65,width,height*.35);
  }
  function tick(now:number){
   if(!active)return;
   if(!document.hidden&&now-lastPaint>=(latest.current.lowPower?100:33)){paint(now);lastPaint=now;}
   frame=window.requestAnimationFrame(tick);
  }
  frame=window.requestAnimationFrame(tick);
  return()=>{active=false;window.cancelAnimationFrame(frame);observer?.disconnect();};
 },[]);
 return <canvas ref={canvas} aria-hidden="true" className="ok-react-water"/>;
}
