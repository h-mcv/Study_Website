import { useRef, type TouchEvent } from 'react';

type Point=Readonly<{x:number;y:number}>;
export type SwipeDirection='previous'|'next';

export function cardSwipeDirection(from:Point,to:Point):SwipeDirection|null{
 const dx=to.x-from.x,dy=to.y-from.y;
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)<55||Math.abs(dx)<=Math.abs(dy)*1.5)return null;
 return dx<0?'next':'previous';
}

// Never turn a control interaction, a vertical scroll or a pinch into a card
// transition. Keyboard and explicit buttons remain available on every device.
export function useMobileCardSwipe(enabled:boolean,move:(direction:SwipeDirection)=>void){
 const start=useRef<{point:Point;identifier:number}|null>(null);
 const cancel=()=>{start.current=null;};
 const handlers={
  onTouchStart(event:TouchEvent<HTMLElement>){
   cancel();
   if(!enabled||event.touches.length!==1)return;
   if(event.target instanceof Element&&event.target.closest('button,input,textarea,select,a,audio,video,canvas,[contenteditable=true],[role=button],[role=slider],[data-no-card-swipe]'))return;
   const touch=event.touches[0];
   if(touch)start.current={point:{x:touch.clientX,y:touch.clientY},identifier:touch.identifier};
  },
  onTouchMove(event:TouchEvent<HTMLElement>){
   const initial=start.current;
   if(!initial||event.touches.length!==1){cancel();return;}
   const touch=event.touches[0];
   if(!touch||touch.identifier!==initial.identifier){cancel();return;}
   const dx=Math.abs(touch.clientX-initial.point.x),dy=Math.abs(touch.clientY-initial.point.y);
   if(dy>18&&dy>=dx)cancel();
  },
  onTouchEnd(event:TouchEvent<HTMLElement>){
   const initial=start.current;
   cancel();
   if(!enabled||!initial||event.touches.length!==0||event.changedTouches.length!==1)return;
   const touch=event.changedTouches[0];
   if(!touch||touch.identifier!==initial.identifier)return;
   const direction=cardSwipeDirection(initial.point,{x:touch.clientX,y:touch.clientY});
   if(direction)move(direction);
  },
  onTouchCancel:cancel
 };
 return handlers;
}
