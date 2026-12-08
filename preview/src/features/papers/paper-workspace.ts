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
export function appendPaperAnswer(draft:PaperDraft,pageId:string,kind:'text'|'checkbox',now:number):PaperDraft{
 if(!draft.data.pageOrder.includes(pageId)||draft.data.boxes.length>=5000||!date(now)||now<draft.updatedAt||!['text','checkbox'].includes(kind))throw Error('Cannot add this answer box.');
 const box={id:crypto.randomUUID(),type:kind,page:pageId,x:10,y:10,...(kind==='text'?{w:26,value:''}:{value:false})};
 return {...draft,updatedAt:now,data:{...draft.data,boxes:[...draft.data.boxes,box]}};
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
