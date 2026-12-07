import { expression } from '../../../../study-prep/math.js';

export type GraphBounds={xmin:number;xmax:number;ymin:number;ymax:number};
export type GraphSource={label:string;lower:string;upper:string};
export type GraphFunction={label:string;fn:(x:number)=>number;lower:number;upper:number};

export function validateGraphBounds(bounds:GraphBounds):GraphBounds {
 const {xmin,xmax,ymin,ymax}=bounds;
 if([xmin,xmax,ymin,ymax].some(value=>!Number.isFinite(value)||Math.abs(value)>1e8)
 ||bounds.xmin>=bounds.xmax||bounds.ymin>=bounds.ymax
 ||bounds.xmax-bounds.xmin<1e-8||bounds.ymax-bounds.ymin<1e-8)
  throw new Error('Use increasing x and y bounds within ±100 million. Each axis needs a span of at least 0.00000001.');
 return {xmin,xmax,ymin,ymax};
}

export function compileGraph(sources:readonly GraphSource[]):GraphFunction[]{
 if(!sources.length||sources.length>3)throw new Error('Enter one to three functions.');
 return sources.map((source,index)=>{
  const label=source.label.trim();
  if(!label||label.length>200||/(?:\d|\.)\s+(?:\d|\.)/.test(label))throw new Error('Check function '+(index+1)+'.');
  const lower=source.lower.trim()?Number(source.lower):-Infinity;
  const upper=source.upper.trim()?Number(source.upper):Infinity;
  if((source.lower.trim()&&!Number.isFinite(lower))||(source.upper.trim()&&!Number.isFinite(upper))||lower>=upper)
   throw new Error('Use increasing domain bounds for function '+(index+1)+'.');
  const evaluate=expression(label);
  return {label,lower,upper,fn:(x:number)=>x<lower||x>upper?NaN:evaluate(x)};
 });
}

export type GraphViewAction='zoom-in'|'zoom-out'|'left'|'right'|'up'|'down';
export function transformGraphBounds(input:GraphBounds,action:GraphViewAction):GraphBounds{
 const b=validateGraphBounds(input);
 const width=b.xmax-b.xmin,height=b.ymax-b.ymin;
 if(action==='zoom-in'||action==='zoom-out'){
  const factor=action==='zoom-in'?.5:2;
  const x=b.xmin+width/2,y=b.ymin+height/2;
  return validateGraphBounds({xmin:x-width*factor/2,xmax:x+width*factor/2,ymin:y-height*factor/2,ymax:y+height*factor/2});
 }
 const dx=action==='left'?-width/4:action==='right'?width/4:0;
 const dy=action==='down'?-height/4:action==='up'?height/4:0;
 return validateGraphBounds({xmin:b.xmin+dx,xmax:b.xmax+dx,ymin:b.ymin+dy,ymax:b.ymax+dy});
}

export function inspectGraph(functions:readonly GraphFunction[],x:number){
 if(!Number.isFinite(x)||Math.abs(x)>1e8)throw new Error('Enter a finite x-coordinate within ±100 million.');
 return functions.map(fn=>{const value=fn.fn(x);return Number.isFinite(value)?value:null;});
}
