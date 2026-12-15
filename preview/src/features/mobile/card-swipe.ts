import { useRef, type TouchEvent } from 'react';
import { beginCardSwipe, continueCardSwipe, finishCardSwipe, type TouchPoint, type SwipeDirection } from './swipe-gesture';

function point(touch:{clientX:number;clientY:number;identifier:number}|undefined):TouchPoint|undefined{
 return touch?{x:touch.clientX,y:touch.clientY,identifier:touch.identifier}:undefined;
}

// Never turn a control interaction, a vertical scroll or a pinch into a card
// transition. Keyboard and explicit buttons remain available on every device.
export function useMobileCardSwipe(enabled:boolean,move:(direction:SwipeDirection)=>void){
 const start=useRef<TouchPoint|null>(null);
 const cancel=()=>{start.current=null;};
 return {
  onTouchStart(event:TouchEvent<HTMLElement>){
   const control=event.target instanceof Element?event.target.closest('button,input,textarea,select,a,audio,video,canvas,[contenteditable=true],[role=button],[role=slider],[data-no-card-swipe]'):null;
   const blocked=!!control&&!(control===event.currentTarget&&control.getAttribute('data-card-face')==='true');
   start.current=beginCardSwipe(point(event.touches[0]),event.touches.length,!enabled||blocked);
  },
  onTouchMove(event:TouchEvent<HTMLElement>){
   start.current=continueCardSwipe(start.current,point(event.touches[0]),event.touches.length);
  },
  onTouchEnd(event:TouchEvent<HTMLElement>){
   const direction=finishCardSwipe(start.current,point(event.changedTouches[0]),event.touches.length,event.changedTouches.length);
   cancel();
   if(enabled&&direction)move(direction);
  },
  onTouchCancel:cancel
 };
}
