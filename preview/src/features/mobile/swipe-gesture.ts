export type TouchPoint=Readonly<{x:number;y:number;identifier:number}>;
export type SwipeDirection='previous'|'next';

export function beginCardSwipe(point:TouchPoint|undefined,count:number,blocked:boolean):TouchPoint|null{
 return !blocked&&count===1&&point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?point:null;
}

export function continueCardSwipe(start:TouchPoint|null,point:TouchPoint|undefined,count:number):TouchPoint|null{
 if(!start||!point||count!==1||point.identifier!==start.identifier)return null;
 const dx=Math.abs(point.x-start.x),dy=Math.abs(point.y-start.y);
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||dy>18&&dy>=dx)return null;
 return start;
}

export function finishCardSwipe(start:TouchPoint|null,point:TouchPoint|undefined,remaining:number,changed:number):SwipeDirection|null{
 if(!start||!point||remaining!==0||changed!==1||point.identifier!==start.identifier)return null;
 const dx=point.x-start.x,dy=point.y-start.y;
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)<55||Math.abs(dx)<=Math.abs(dy)*1.5)return null;
 return dx<0?'next':'previous';
}
