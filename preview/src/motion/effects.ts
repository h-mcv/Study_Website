import {duration,ease} from './tokens';

/**
 * Decorations drawn above the page: confetti, sparks, ripples and coins. Each
 * gets its own layer in the browser's top layer (so it shows over pop-ups),
 * which cannot be clicked, is hidden from assistive technology and removes
 * itself.
 */
function layer(life:number):HTMLElement{
 const root=document.createElement('div');
 root.setAttribute('data-motion-ghost','');root.setAttribute('aria-hidden','true');root.inert=true;
 Object.assign(root.style,{position:'fixed',inset:'0',width:'100%',height:'100%',margin:'0',padding:'0',border:'0',background:'transparent',overflow:'hidden',pointerEvents:'none',zIndex:'2147483600'});
 document.body.append(root);
 if(typeof root.showPopover==='function'){root.popover='manual';root.showPopover();}
 setTimeout(()=>root.remove(),life);
 return root;
}
function piece(root:HTMLElement,style:Partial<CSSStyleDeclaration>){
 const element=document.createElement('i');
 Object.assign(element.style,{position:'absolute',display:'block'},style);
 root.append(element);
 return element;
}

const palette=['#2f6fed','#f5a524','#17c964','#f31260','#9353d3','#06b7db'];

/** A burst of paper from a point, falling under its own weight. */
export function confetti(x:number,y:number,count=70){
 const root=layer(2400);
 for(let index=0;index<count;index++){
  const size=6+Math.random()*6;
  const bit=piece(root,{left:x+'px',top:y+'px',width:size+'px',height:size*(index%3?.5:1)+'px',background:palette[index%palette.length]!,borderRadius:index%3?'1px':'50%'});
  const angle=-Math.PI/2+(Math.random()-.5)*2.2,speed=120+Math.random()*260;
  const dx=Math.cos(angle)*speed,dy=Math.sin(angle)*speed,spin=(Math.random()-.5)*900;
  bit.animate([
   {translate:'0 0',rotate:'0deg',opacity:1},
   {translate:`${dx*.7}px ${dy}px`,rotate:spin*.5+'deg',opacity:1,offset:.35},
   {translate:`${dx*1.15}px ${dy+260+Math.random()*180}px`,rotate:spin+'deg',opacity:0}
  ],{duration:1300+Math.random()*900,easing:'cubic-bezier(.2,.6,.4,1)',fill:'forwards'});
 }
}

/** A small ring of sparks, for something ticked or unlocked. */
export function sparks(x:number,y:number,colour='#17c964'){
 const root=layer(700);
 const ring=piece(root,{left:x-14+'px',top:y-14+'px',width:'28px',height:'28px',border:'2px solid '+colour,borderRadius:'50%',boxSizing:'border-box'});
 ring.animate([{scale:.4,opacity:.9},{scale:1.8,opacity:0}],{duration:450,easing:ease.out,fill:'forwards'});
 for(let index=0;index<8;index++){
  const dot=piece(root,{left:x-3+'px',top:y-3+'px',width:'6px',height:'6px',borderRadius:'50%',background:colour});
  const angle=index*Math.PI/4;
  dot.animate([{translate:'0 0',scale:1},{translate:`${Math.cos(angle)*30}px ${Math.sin(angle)*30}px`,scale:0}],{duration:480,easing:ease.out,fill:'forwards'});
 }
}

/** A wash of colour spreading from where a button was pressed. */
export function ripple(rect:DOMRect,x:number,y:number,radius:string,colour:string){
 const root=layer(650);
 const clip=piece(root,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',borderRadius:radius,overflow:'hidden'});
 const reach=Math.hypot(Math.max(x-rect.left,rect.right-x),Math.max(y-rect.top,rect.bottom-y));
 const wave=piece(clip,{left:x-rect.left-reach+'px',top:y-rect.top-reach+'px',width:reach*2+'px',height:reach*2+'px',borderRadius:'50%',background:colour});
 wave.animate([{scale:.05,opacity:.28},{scale:1,opacity:.18,offset:.6},{scale:1.05,opacity:0}],{duration:600,easing:ease.out,fill:'forwards'});
}

/** Coins arcing from one place to another. */
export function coins(from:DOMRect,to:DOMRect,count=8){
 const root=layer(1600);
 const start={x:from.left+from.width/2,y:from.top+from.height/2},end={x:to.left+to.width/2,y:to.top+to.height/2};
 for(let index=0;index<count;index++){
  const coin=piece(root,{left:start.x-11+'px',top:start.y-11+'px',fontSize:'20px',lineHeight:'22px',fontStyle:'normal',opacity:'0'});
  coin.textContent='🪙';
  const dx=end.x-start.x,dy=end.y-start.y,lift=(Math.random()-.5)*120;
  coin.animate([
   {translate:'0 0',opacity:0,scale:.6},
   {opacity:1,scale:1.1,offset:.15},
   {translate:`${dx*.45+lift}px ${dy*.45-80}px`,opacity:1,offset:.55},
   {translate:`${dx}px ${dy}px`,opacity:.9,scale:.7}
  ],{duration:700,delay:index*70,easing:'cubic-bezier(.45,0,.3,1)',fill:'forwards'}).finished.then(()=>coin.remove(),()=>undefined);
 }
 return 700+count*70;
}

/** A moment of emphasis on something that has just changed. */
export function bump(element:Element){
 element.animate([{scale:1},{scale:1.14,offset:.4},{scale:1}],{duration:duration.sheet,easing:ease.out});
}
