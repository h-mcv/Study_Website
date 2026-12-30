// Page layout for cut questions. Kept apart from the PDF library so the list can
// count worksheet pages without loading it.
import type {Region} from './topic-data.ts';

export const WIDTH=595,HEIGHT=842,MARGIN=30;
/** `span` marks a strip narrowed from the left edge: its share of the page's width. */
export type Size={width:number;height:number;span?:number|undefined};
type Box={block:number;page:number;top:number;height:number};
/** Where everything goes, measured from the top of each page. */
export function layout(blocks:readonly {sizes:readonly Size[];label?:boolean;answer?:number}[]){
 const items:(Box&{region:number;left:number;width:number;scale:number})[]=[],labels:Box[]=[],answers:Box[]=[],heights:number[]=[];
 let page=0,top=MARGIN;
 const room=(height:number)=>{
  if(top>MARGIN&&top+height>HEIGHT-MARGIN){heights[page]=top+MARGIN;page++;top=MARGIN;}
 };
 for(const [block,{sizes,label,answer}] of blocks.entries()){
  if(block)top+=18;
  for(const [region,size] of sizes.entries()){
   const head=label&&!region?18:0;
   // A narrowed strip keeps the scale and left edge of the full strips around it.
   const full=size.width/(size.span??1);
   const scale=Math.min(1,(WIDTH-2*MARGIN)/full,(HEIGHT-2*MARGIN-head)/size.height);
   const width=size.width*scale,height=size.height*scale;
   room(height+head);
   if(head){labels.push({block,page,top,height:head});top+=head;}
   items.push({block,region,page,top,height,left:(WIDTH-full*scale)/2,width,scale});
   top+=height+6;
  }
  if(answer){
   // A smaller box is better than a page holding nothing but the box.
   const left=HEIGHT-MARGIN-top,height=left>=Math.max(48,answer/2)?Math.min(answer,left):answer;
   room(height);answers.push({block,page,top,height});top+=height;
  }
 }
 heights[page]=top+MARGIN;
 return {items,labels,answers,heights};
}
/** Pages a worksheet will take, before downloading anything. SEC papers are A4. */
export const span=(r:Region)=>r[1]===0&&r[3]!<100?r[3]!/100:undefined;
export function estimatePages(blocks:readonly {regions:readonly Region[]}[]){
 const sizes=blocks.map(b=>({label:true,sizes:b.regions.map(r=>({width:(r[3]!-r[1]!)/100*WIDTH,height:(r[4]!-r[2]!)/100*HEIGHT,span:span(r)}))}));
 return blocks.length?layout(sizes).heights.length:0;
}

