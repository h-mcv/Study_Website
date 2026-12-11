import { isRecord } from '../../data/legacy-snapshot.ts';
import type { PaperDocument } from './paper-catalogue.ts';

type Row=Readonly<Record<string,unknown>>;
export type PaperAnswers=Row&{pageOrder:string[];boxes:Row[];strokes:unknown[]};
export type PaperDraft=Row&{updatedAt:number;data:PaperAnswers};
export type RecentPaper={file:string;at:number};
const bounded=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length>0&&value.length<=max;
const date=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const page=(v:unknown):v is string=>bounded(v,150)&&/^(?:pdf-[1-9]\d{0,3}|blank-[A-Za-z0-9_-]+)$/.test(v);
const slot=(v:unknown):v is Row=>isRecord(v)&&bounded(v.id,180)&&page(v.page);
export function readPaperDraft(raw:unknown):PaperDraft|null{
 if(!isRecord(raw)||!date(raw.updatedAt)||!isRecord(raw.data))return null;
 const {pageOrder,boxes,strokes}=raw.data;
 if(!Array.isArray(pageOrder)||!pageOrder.length||pageOrder.length>1000||!pageOrder.every(page)||new Set(pageOrder).size!==pageOrder.length
 ||!Array.isArray(boxes)||boxes.length>5000||!Array.isArray(strokes)||strokes.length>20000)return null;
 const ids=new Set<string>(),pages=new Set(pageOrder);
 for(const box of boxes){
  if(!slot(box)||typeof box.id!=='string'||typeof box.page!=='string'||ids.has(box.id)||!pages.has(box.page))return null;
  if(box.type==='text'&&typeof box.value!=='string'||box.type==='checkbox'&&typeof box.value!=='boolean')return null;
  ids.add(box.id);
 }
 // Unknown box types and stroke data are retained verbatim but not edited.
 return {...raw,updatedAt:raw.updatedAt,data:{...raw.data,pageOrder,boxes,strokes}};
}
export function createPaperDraft(pages:number,now:number):PaperDraft{
 if(!Number.isInteger(pages)||pages<1||pages>1000||!date(now))throw Error('Choose a valid PDF page count.');
 return {updatedAt:now,data:{pageOrder:Array.from({length:pages},(_,i)=>'pdf-'+(i+1)),boxes:[],strokes:[]}};
}
export function changePaperAnswer(draft:PaperDraft,id:string,value:string|boolean,now:number):PaperDraft{
 if(!date(now)||now<draft.updatedAt)throw Error('Invalid edit timestamp.');
 const old=draft.data.boxes.find(box=>box.id===id);
 if(!old||!(old.type==='text'&&typeof value==='string'&&value.length<=20000||old.type==='checkbox'&&typeof value==='boolean'))throw Error('Choose an editable answer box.');
 return {...draft,updatedAt:now,data:{...draft.data,boxes:draft.data.boxes.map(box=>box===old?{...box,value,auto:false}:box)}};
}
export function appendPaperAnswer(draft:PaperDraft,pageId:string,kind:'text'|'checkbox',now:number,position?:InkPoint):PaperDraft{
 if(!draft.data.pageOrder.includes(pageId)||draft.data.boxes.length>=5000||!date(now)||now<draft.updatedAt||!['text','checkbox'].includes(kind))throw Error('Cannot add this answer box.');
 if(position!==undefined&&!inkPoint(position))throw Error('Choose a position on the page.');
 const x=position?Math.min(kind==='text'?88:96,position[0]):10;
 const y=position?Math.min(kind==='text'?94:96,position[1]):10;
 const box={id:crypto.randomUUID(),type:kind,page:pageId,x,y,...(kind==='text'?{w:Math.min(26,100-x),value:''}:{value:false})};
 return {...draft,updatedAt:now,data:{...draft.data,boxes:[...draft.data.boxes,box]}};
}

/** Legacy answer geometry is stored as percentages of the page, not pixels.
 * Edit only recognized box types; retain fitting metadata and unrelated fields. */
export function movePaperAnswer(draft:PaperDraft,id:string,x:number,y:number,now:number):PaperDraft{
 if(!date(now)||now<draft.updatedAt||![x,y].every(v=>Number.isFinite(v)&&v>=0&&v<=97))throw Error('Choose a position from 0 to 97%.');
 const box=draft.data.boxes.find(b=>b.id===id);
 if(!box||!['text','checkbox'].includes(String(box.type)))throw Error('Choose an editable answer box.');
 return {...draft,updatedAt:now,data:{...draft.data,boxes:draft.data.boxes.map(b=>b===box?{...b,x,y,auto:false}:b)}};
}
/** Choose a requested source page only when it exists in the current draft. */
export function requestedAnswerPage(draft:PaperDraft,requested?:number):string{
 const id=typeof requested==='number'&&Number.isInteger(requested)&&requested>=1?'pdf-'+requested:'';
 return draft.data.pageOrder.includes(id)?id:draft.data.pageOrder[0]??'';
}
export function resizePaperAnswer(draft:PaperDraft,id:string,width:number,now:number):PaperDraft{
 if(!date(now)||now<draft.updatedAt||!Number.isFinite(width)||width<3||width>100)throw Error('Choose a width from 3 to 100%.');
 const box=draft.data.boxes.find(b=>b.id===id);
 if(!box||box.type!=='text')throw Error('Choose a text answer box.');
 const x=typeof box.x==='number'&&Number.isFinite(box.x)?Math.min(97,Math.max(0,box.x)):10;
 if(width>100-x)throw Error('The answer box must fit within the page.');
 return {...draft,updatedAt:now,data:{...draft.data,boxes:draft.data.boxes.map(b=>b===box?{...b,w:width,auto:false}:b)}};
}
/** Render imported fitting geometry without modifying the saved record. */
export function paperAnswerLayout(box:Row){
 const number=(v:unknown,fallback:number,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback;
 const x=number(box.x,10,0,97),y=number(box.y,10,0,97);
 const dimension=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>0?Math.min(max,v):null;
 const fitted=box.fit===true;
 const width=box.type==='text'?number(box.w,Math.min(26,100-x),3,100-x):dimension(box.w,100-x);
 const height=dimension(box.h,100-y);
 const lineHeight=fitted&&height!==null&&typeof box.lh==='number'&&Number.isFinite(box.lh)&&box.lh>0&&box.lh<=100?box.lh:null;
 const indent=lineHeight!==null?number(box.ind,0,0,100):0;
 return {x,y,width,height,fitted,lineHeight,indent};
}
export function resizePaperAnswerHeight(draft:PaperDraft,id:string,height:number|null,now:number):PaperDraft{
 if(!date(now)||now<draft.updatedAt)throw Error('Invalid edit timestamp.');
 const box=draft.data.boxes.find(b=>b.id===id);
 if(!box||box.type!=='text')throw Error('Choose a text answer box.');
 const {y}=paperAnswerLayout(box);
 if(height!==null&&(!Number.isFinite(height)||height<1||height>100-y))throw Error('The answer box must fit within the page.');
 const next={...box,auto:false} as Record<string,unknown>;
 if(height===null){delete next.h;delete next.lh;delete next.ind;delete next.fit;}else next.h=height;
 return {...draft,updatedAt:now,data:{...draft.data,boxes:draft.data.boxes.map(b=>b===box?next:b)}};
}
export function removePaperAnswer(draft:PaperDraft,id:string,now:number):PaperDraft{
 if(!date(now)||now<draft.updatedAt)throw Error('Invalid edit timestamp.');
 const box=draft.data.boxes.find(b=>b.id===id);
 if(!box||!['text','checkbox'].includes(String(box.type)))throw Error('Choose an editable answer box.');
 return {...draft,updatedAt:now,data:{...draft.data,boxes:draft.data.boxes.filter(b=>b!==box)}};
}
export function insertBlankPaperPage(draft:PaperDraft,after:string,now:number):{draft:PaperDraft;pageId:string}{
 const index=draft.data.pageOrder.indexOf(after);
 if(index<0||draft.data.pageOrder.length>=1000||!date(now)||now<draft.updatedAt)throw Error('Cannot insert a blank page here.');
 const pageId='blank-'+crypto.randomUUID(),pageOrder=[...draft.data.pageOrder];
 pageOrder.splice(index+1,0,pageId);
 return {pageId,draft:{...draft,updatedAt:now,data:{...draft.data,pageOrder}}};
}
export function removeBlankPaperPage(draft:PaperDraft,pageId:string,now:number):PaperDraft{
 if(!pageId.startsWith('blank-')||!draft.data.pageOrder.includes(pageId)||draft.data.pageOrder.length<=1||!date(now)||now<draft.updatedAt)throw Error('Only inserted blank pages can be removed.');
 return {...draft,updatedAt:now,data:{...draft.data,pageOrder:draft.data.pageOrder.filter(p=>p!==pageId),boxes:draft.data.boxes.filter(b=>b.page!==pageId),strokes:draft.data.strokes.filter(s=>!isRecord(s)||s.page!==pageId)}};
}
export type InkPoint=readonly [number,number];
export type PaperInk={id:string;page:string;color:string;width:number;points:InkPoint[]};
export const paperInkColors=['#20202b','#bd3f53','#2E63F6'] as const;
const inkPoint=(v:unknown):v is InkPoint=>Array.isArray(v)&&v.length===2&&v.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100);
export function readablePaperInk(draft:PaperDraft,pageId:string):PaperInk[]{
 return draft.data.strokes.filter((s):s is PaperInk=>isRecord(s)&&s.page===pageId&&bounded(s.id,180)&&typeof s.color==='string'&&/^#[a-fA-F0-9]{6}$/.test(s.color)&&typeof s.width==='number'&&Number.isFinite(s.width)&&s.width>0&&s.width<=30&&Array.isArray(s.points)&&s.points.length>=2&&s.points.length<=10000&&s.points.every(inkPoint));
}
export function appendPaperInk(draft:PaperDraft,pageId:string,color:string,width:number,points:readonly InkPoint[],now:number):PaperDraft{
 if(!draft.data.pageOrder.includes(pageId)||draft.data.strokes.length>=20000||!date(now)||now<draft.updatedAt||!paperInkColors.some(c=>c===color)||!Number.isFinite(width)||width<1||width>12||points.length<2||points.length>10000||!points.every(inkPoint))throw Error('Invalid ink stroke.');
 const stroke:PaperInk={id:crypto.randomUUID(),page:pageId,color,width,points:points.map(p=>[p[0],p[1]])};
 return {...draft,updatedAt:now,data:{...draft.data,strokes:[...draft.data.strokes,stroke]}};
}
/** Remove only the nearest recognized stroke on this page. Unknown imported
 * records and ink on other pages are never removed by the eraser. */
export function erasePaperInk(draft:PaperDraft,pageId:string,point:InkPoint,now:number):PaperDraft{
 if(!date(now)||now<draft.updatedAt||!draft.data.pageOrder.includes(pageId)||!inkPoint(point))throw Error('Invalid ink edit.');
 let nearest:PaperInk|undefined, distance=3;
 for(const stroke of readablePaperInk(draft,pageId)){
  for(let i=1;i<stroke.points.length;i++){
   const a=stroke.points[i-1]!,b=stroke.points[i]!,dx=b[0]-a[0],dy=b[1]-a[1];
   const length=dx*dx+dy*dy;
   const t=length?Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/length)):0;
   const d=Math.hypot(point[0]-a[0]-t*dx,point[1]-a[1]-t*dy);
   if(d<distance){distance=d;nearest=stroke;}
  }
 }
 if(!nearest)return draft;
 const index=draft.data.strokes.lastIndexOf(nearest);
 return {...draft,updatedAt:now,data:{...draft.data,strokes:draft.data.strokes.filter((_,i)=>i!==index)}};
}
export function undoPaperInk(draft:PaperDraft,pageId:string,now:number):PaperDraft{
 if(!date(now)||now<draft.updatedAt||!draft.data.pageOrder.includes(pageId))throw Error('Invalid ink edit.');
 const stroke=readablePaperInk(draft,pageId).at(-1);
 if(!stroke)return draft;
 const index=draft.data.strokes.lastIndexOf(stroke);
 return {...draft,updatedAt:now,data:{...draft.data,strokes:draft.data.strokes.filter((_,i)=>i!==index)}};
}

export function recentPapers(raw:unknown,docs:readonly PaperDocument[]){
 if(!Array.isArray(raw)||raw.length>100)return [];
 const available=new Map(docs.map(doc=>[doc.id,doc])),seen=new Set<string>();
 return raw.filter((r):r is RecentPaper=>isRecord(r)&&typeof r.file==='string'&&available.has(r.file)&&date(r.at)).sort((a,b)=>b.at-a.at).filter(r=>{if(seen.has(r.file))return false;seen.add(r.file);return true;}).slice(0,12).map(r=>({file:r.file,at:r.at}));
}
export function touchRecent(raw:unknown,doc:PaperDocument,docs:readonly PaperDocument[],now:number){
 if(!date(now)||!docs.some(d=>d.id===doc.id))throw Error('Invalid recent document.');
 return [{file:doc.id,at:now},...recentPapers(raw,docs).filter(r=>r.file!==doc.id)].slice(0,12);
}
