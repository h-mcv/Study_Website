import {duration,ease,springEasing} from './tokens';
import {fancyEnabled} from './preference';
import {bump,coins,ripple,sparks} from './effects';

/**
 * The showier effects, only at the "Fancy" level. Like the engine, this never
 * edits React's attributes or children: it animates what is there, or draws in
 * a layer of its own.
 */
const skip='[data-motion-ghost],[data-motion-skip],.parity-game-holder,.react-game-grid,.arcade-solitaire-tableau,.assoc-react-board,.arcade-crossword-board,.arcade-keyboard,.timetable-grid,math-field,.ML__keyboard';
const tiles='.class-tile,.app-tool-tile,.fc-deck';
const moving={duration:460,easing:ease.sheet} as const;
const recent=(at:number|undefined,window:number)=>at!==undefined&&performance.now()-at<window;
const centre=(rect:DOMRect)=>({x:rect.left+rect.width/2,y:rect.top+rect.height/2});

let pressed:{x:number;y:number;at:number}|null=null;
export const recentPress=()=>recent(pressed?.at,4000);

// ---------------------------------------------------------- Tiles into pages

type Opened={rect:DOMRect;colour:string;radius:string;label:string;at:number};
let opening:Opened|null=null,lastOpened:Opened|null=null,leaving=0;

const labelOf=(tile:Element)=>(tile.querySelector('h2,h3,strong,.class-tile-name,span')?.textContent??tile.textContent??'').trim();
const inset=(rect:DOMRect,frame:DOMRect,radius:string)=>
 `inset(${Math.max(0,rect.top-frame.top)}px ${Math.max(0,frame.right-rect.right)}px ${Math.max(0,frame.bottom-rect.bottom)}px ${Math.max(0,rect.left-frame.left)}px round ${radius})`;
/** The nearest colour behind an element that is actually painted. */
function paintOf(element:Element){
 for(let node:Element|null=element;node;node=node.parentElement){
  const colour=getComputedStyle(node).backgroundColor;
  if(colour!=='transparent'&&colour!=='rgba(0, 0, 0, 0)')return colour;
 }
 return '#fff';
}
function panel(rect:DOMRect,colour:string,radius:string){
 const box=document.createElement('div');
 box.setAttribute('data-motion-ghost','');box.setAttribute('aria-hidden','true');
 Object.assign(box.style,{position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',background:colour,borderRadius:radius,boxShadow:'0 18px 50px rgb(20 20 50/.18)',pointerEvents:'none',zIndex:'2147482000'});
 document.body.append(box);
 return box;
}

/** Called when a new screen has just been put up: grow it out of its tile, or fold it back in. */
export function openOrClose(main:HTMLElement){
 if(!fancyEnabled())return;
 const frame=main.getBoundingClientRect();
 const visible=new DOMRect(frame.left,Math.max(0,frame.top),frame.width,Math.min(frame.bottom,innerHeight)-Math.max(0,frame.top));
 if(opening&&recent(opening.at,1500)){
  const {rect,colour,radius}=opening;opening=null;
  main.animate([{clipPath:inset(rect,frame,radius)},{clipPath:inset(frame,frame,'0px')}],moving);
  const box=panel(rect,colour,radius),done=()=>box.remove();
  box.animate([
   {opacity:1},
   {left:visible.left+'px',top:visible.top+'px',width:visible.width+'px',height:visible.height+'px',opacity:0}
  ],{...moving,fill:'forwards'}).finished.then(done,done);
 }else if(lastOpened&&recent(leaving,1500)){
  leaving=0;
  const tile=[...main.querySelectorAll<HTMLElement>(tiles)].find(item=>labelOf(item)===lastOpened!.label);
  if(!tile)return;
  const rect=tile.getBoundingClientRect(),box=panel(visible,lastOpened.colour,lastOpened.radius),done=()=>box.remove();
  box.animate([
   {opacity:.9},
   {left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',opacity:0}
  ],{...moving,fill:'forwards'}).finished.then(done,done);
  tile.animate([{scale:1.04},{scale:1}],{duration:duration.sheet,delay:260,easing:springEasing(),fill:'backwards'});
 }
}

// ---------------------------------------------------------- Finishing a task

let completing:{row:Element;at:number}|null=null;
export const justCompleted=(node:Element)=>fancyEnabled()&&!!completing&&recent(completing.at,3000)&&node.contains(completing.row);

/** Draw the tick and strike the name through, on a row or its departing copy. */
export function celebrateRow(row:Element){
 const check=row.querySelector<HTMLElement>('.check'),name=row.querySelector<HTMLElement>('.task-name');
 check?.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:260,easing:'ease-out'});
 check?.animate([{scale:1},{scale:1.35,offset:.45},{scale:1}],{duration:duration.sheet,easing:ease.out});
 const line={backgroundImage:'linear-gradient(currentColor,currentColor)',backgroundRepeat:'no-repeat',backgroundPosition:'0 55%'};
 name?.animate([{...line,backgroundSize:'0% 2px'},{...line,backgroundSize:'100% 2px'}],{duration:340,delay:90,easing:ease.out,fill:'forwards'});
}
/** How long a finished row is shown before it leaves. */
export const sendOffHold=480;
export function sendOff(copy:HTMLElement){
 const row=copy.matches('.task-row')?copy:copy.querySelector<HTMLElement>('.task-row');
 if(!row)return;
 const check=row.querySelector<HTMLElement>('.check');
 if(check){check.textContent='✓';check.classList.add('done');}
 row.classList.add('done');
 celebrateRow(row);
}

// ---------------------------------------------------------- Unlocking a reward

let unlocking:{label:string;at:number}|null=null;
/** A bought tile comes back as something you own: give it a reveal. */
export function revealPurchase(node:Element){
 if(!unlocking||!recent(unlocking.at,30000)||!node.matches('.closet-tile,.app-tool-tile'))return;
 const own=node.getAttribute('aria-label')??'';
 if(!own.endsWith(' '+unlocking.label))return;
 unlocking=null;
 node.animate([{rotate:'y 90deg',scale:.8},{rotate:'y -12deg',scale:1.08,offset:.6},{rotate:'y 0deg',scale:1}],{duration:700,easing:ease.out});
 const rect=node.getBoundingClientRect(),at=centre(rect);
 sparks(at.x,at.y,'#f5a524');
 const balance=document.querySelector('.parity-coin-balance');
 if(balance){coins(balance.getBoundingClientRect(),rect,6);bump(balance);}
}

// ---------------------------------------------------------- Smart Test verdicts

/** Each marked answer lands with a spring, and a right one sparks. */
export function landVerdict(node:Element){
 if(!fancyEnabled())return;
 const card=node.matches('.fc-adaptive-feedback')?node:node.querySelector('.fc-adaptive-feedback');
 if(!card)return;
 card.animate([{opacity:0,scale:.94,translate:'0 14px'},{opacity:1,scale:1,translate:'0 0'}],{duration:duration.sheet,easing:springEasing()});
 card.querySelector('strong')?.animate([{scale:0},{scale:1.35,offset:.6},{scale:1}],{duration:600,delay:120,easing:ease.out,fill:'backwards'});
 if(!card.classList.contains('is-correct'))return;
 const title=card.querySelector('.fc-adaptive-feedback-title')??card;
 setTimeout(()=>{const rect=title.getBoundingClientRect();if(rect.width&&fancyEnabled())sparks(rect.left+22,rect.top+rect.height/2);},160);
}

// ---------------------------------------------------------- Answers

const answers='.legacy-sparky-message.assistant:not([role="status"]),.mh-message.assistant:not([role="status"]),.motion-reply';
/** A new answer is written in from the top rather than appearing whole. */
export function flowAnswer(node:Element){
 if(!fancyEnabled())return;
 const reply=node.matches(answers)?node:node.querySelector(answers);
 if(!reply)return;
 const time=Math.min(1400,350+(reply.textContent?.length??0)*2);
 const mask='linear-gradient(to bottom,#000 45%,transparent 55%)';
 reply.animate([
  {maskImage:mask,maskSize:'100% 300%',maskPosition:'0 100%',filter:'blur(3px)'},
  {filter:'blur(0)',offset:.5},
  {maskImage:mask,maskSize:'100% 300%',maskPosition:'0 0%',filter:'blur(0)'}
 ],{duration:time,easing:'ease-out'});
}

// ---------------------------------------------------------- Appearance sweep

type Transition={ready:Promise<void>;finished:Promise<void>};
type Sweeper=Document&{startViewTransition?:(update:()=>void)=>Transition};
export const canSweep=()=>fancyEnabled()&&typeof (document as Sweeper).startViewTransition==='function'&&recentPress();
/** Apply a change behind a circle that grows from the last press. */
export function sweep(update:()=>void){
 const root=document.documentElement;
 const x=pressed?.x??innerWidth/2,y=pressed?.y??innerHeight/2;
 root.classList.add('motion-sweeping');
 const transition=(document as Sweeper).startViewTransition!(update);
 transition.ready.then(()=>{
  const reach=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
  root.animate([{clipPath:`circle(0px at ${x}px ${y}px)`},{clipPath:`circle(${reach}px at ${x}px ${y}px)`}],{duration:650,easing:'cubic-bezier(.4,0,.2,1)',pseudoElement:'::view-transition-new(root)'});
 }).catch(()=>undefined);
 const done=()=>root.classList.remove('motion-sweeping');
 transition.finished.then(done,done);
}

// ---------------------------------------------------------- Flashcards in the hand

const tilts=new WeakMap<Element,Animation>();
function lean(scene:Element,x:number,y:number,time:number){
 const previous=tilts.get(scene);
 const next=scene.animate([{transform:`perspective(1400px) rotateX(${y}deg) rotateY(${x}deg)`}],{duration:time,easing:ease.out,fill:'forwards'});
 next.finished.then(()=>previous?.cancel(),()=>undefined);
 tilts.set(scene,next);
}
function tilt(event:PointerEvent){
 if(event.pointerType!=='mouse'||!fancyEnabled()||!(event.target instanceof Element))return;
 const scene=event.target.closest('.fc-legacy-scene');
 if(!scene)return;
 const rect=scene.getBoundingClientRect();
 lean(scene,((event.clientX-rect.left)/rect.width-.5)*7,((event.clientY-rect.top)/rect.height-.5)*-7,160);
}
function settle(event:PointerEvent){
 const scene=event.target instanceof Element?event.target.closest('.fc-legacy-scene'):null;
 if(scene&&tilts.has(scene)&&!scene.contains(event.relatedTarget as Node|null))lean(scene,0,0,320);
}

let drag:{scene:HTMLElement;x:number;y:number;dx:number;animation:Animation|null}|null=null;
const dragged=(dx:number)=>`translateX(${dx}px) rotate(${dx/22}deg)`;
function dragStart(event:TouchEvent){
 drag=null;
 if(!fancyEnabled()||event.touches.length!==1||!(event.target instanceof Element))return;
 const scene=event.target.closest<HTMLElement>('.fc-legacy-scene');
 if(scene&&!event.target.closest('button,a,input,textarea,select,audio,video,[data-no-card-swipe]'))drag={scene,x:event.touches[0]!.clientX,y:event.touches[0]!.clientY,dx:0,animation:null};
}
function dragMove(event:TouchEvent){
 if(!drag)return;
 const dx=event.touches[0]!.clientX-drag.x,dy=event.touches[0]!.clientY-drag.y;
 if(!drag.animation&&(Math.abs(dx)<10||Math.abs(dx)<=Math.abs(dy)*1.5))return;
 drag.dx=dx;
 drag.animation?.cancel();
 drag.animation=drag.scene.animate([{transform:dragged(dx)}],{duration:0,fill:'forwards'});
}
/** Far enough (the same 55px the swipe itself needs) throws the card; otherwise it springs home. */
function dragEnd(fly:(scene:HTMLElement,from:string,to:string)=>void){
 if(!drag?.animation){drag=null;return;}
 const {scene,dx,animation}=drag;drag=null;
 animation.cancel();
 if(Math.abs(dx)>=55)fly(scene,dragged(dx),dragged(Math.sign(dx)*(innerWidth+80)));
 else scene.animate([{transform:dragged(dx)},{transform:'none'}],{duration:duration.sheet,easing:springEasing()});
}

// ---------------------------------------------------------- Listeners

const pressable='button,.button,.sl-button,summary,.class-tile,.app-tool-tile,.type-option,.sidebar .nav a,.sidebar-footer button,[role="tab"]';

export function installFancy(fly:(scene:HTMLElement,from:string,to:string)=>void){
 document.addEventListener('pointerdown',event=>{
  pressed={x:event.clientX,y:event.clientY,at:performance.now()};
  if(!fancyEnabled()||!(event.target instanceof Element)||event.button!==0)return;
  const control=event.target.closest<HTMLElement>(pressable);
  if(!control||control.closest(skip)||control.matches(':disabled,.fc-legacy-card'))return;
  const style=getComputedStyle(control);
  ripple(control.getBoundingClientRect(),event.clientX,event.clientY,style.borderRadius,style.color);
 },{capture:true,passive:true});

 document.addEventListener('click',event=>{
  if(!(event.target instanceof Element))return;
  // Keyboard presses have no position: use the control's own.
  if(!event.clientX&&!event.clientY){const at=centre(event.target.getBoundingClientRect());pressed={...at,at:performance.now()};}
  if(!fancyEnabled())return;
  const target=event.target;
  const tile=target.closest<HTMLElement>(tiles);
  if(tile&&!tile.closest('dialog,'+skip)&&!(target.closest('button,a')&&target.closest('button,a')!==tile&&tile.contains(target.closest('button,a')))){
   const style=getComputedStyle(tile);
   opening=lastOpened={rect:tile.getBoundingClientRect(),colour:paintOf(tile),radius:style.borderRadius,label:labelOf(tile),at:performance.now()};
  }
  if(target.closest('.subject-page-back'))leaving=performance.now();
  const check=target.closest('.task-row .check:not(.done)');
  if(check){
   completing={row:check.closest('.task-row')!,at:performance.now()};
   const at=centre(check.getBoundingClientRect());sparks(at.x,at.y);
  }
  const unlock=target.closest('[aria-label^="Unlock "]')?.getAttribute('aria-label')?.match(/^Unlock (.+) · \d+ coins$/);
  if(unlock)unlocking={label:unlock[1]!,at:performance.now()};
 },{capture:true});
 window.addEventListener('popstate',()=>{leaving=performance.now();});

 document.addEventListener('change',event=>{
  const input=event.target;
  if(fancyEnabled()&&input instanceof HTMLInputElement&&(input.type==='checkbox'||input.type==='radio')&&input.checked&&input.offsetWidth){
   const at=centre(input.getBoundingClientRect());sparks(at.x,at.y,'#2f6fed');
  }
 });

 document.addEventListener('pointermove',tilt,{passive:true});
 document.addEventListener('pointerout',settle,{passive:true});
 document.addEventListener('touchstart',dragStart,{capture:true,passive:true});
 document.addEventListener('touchmove',dragMove,{capture:true,passive:true});
 // Capture, so the card is read before the app moves on to the next one.
 for(const type of ['touchend','touchcancel'] as const)document.addEventListener(type,()=>dragEnd(fly),{capture:true,passive:true});
}
