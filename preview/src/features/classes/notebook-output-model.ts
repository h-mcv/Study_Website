export type NoteCrop={x:number;y:number;width:number;height:number};
type Dimensions={width:number;height:number};
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);
/** Convert a selection in displayed CSS coordinates to a bounded source crop. */
export function noteCropFromPoints(display:Dimensions,source:Dimensions,start:{x:number;y:number},end:{x:number;y:number}):NoteCrop|null{
 if(![display.width,display.height,source.width,source.height,start.x,start.y,end.x,end.y].every(finite)||display.width<=0||display.height<=0||source.width<1||source.height<1||!Number.isInteger(source.width)||!Number.isInteger(source.height)||source.width*source.height>32000000)return null;
 const clamp=(n:number,max:number)=>Math.max(0,Math.min(max,n));
 const x1=clamp(Math.min(start.x,end.x),display.width),x2=clamp(Math.max(start.x,end.x),display.width);
 const y1=clamp(Math.min(start.y,end.y),display.height),y2=clamp(Math.max(start.y,end.y),display.height);
 if(x2-x1<8||y2-y1<8)return null;
 const x=Math.floor(x1/display.width*source.width),y=Math.floor(y1/display.height*source.height);
 const right=Math.ceil(x2/display.width*source.width),bottom=Math.ceil(y2/display.height*source.height);
 return {x,y,width:Math.min(source.width,right)-x,height:Math.min(source.height,bottom)-y};
}
export function boundedNoteCrop(source:Dimensions,crop:NoteCrop,max=1700):Dimensions|null{
 if(![source.width,source.height,crop.x,crop.y,crop.width,crop.height,max].every(value=>Number.isSafeInteger(value))||source.width<1||source.height<1||source.width*source.height>32000000||crop.x<0||crop.y<0||crop.width<1||crop.height<1||crop.x+crop.width>source.width||crop.y+crop.height>source.height||max<1||max>2000)return null;
 const scale=Math.min(1,max/Math.max(crop.width,crop.height));
 return {width:Math.max(1,Math.round(crop.width*scale)),height:Math.max(1,Math.round(crop.height*scale))};
}
