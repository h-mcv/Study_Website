import {isRecord} from '../../data/legacy-snapshot.ts';
import {openPdfData,type RenderedPdf} from '../papers/pdf-renderer.ts';
import type {PastedCard} from './paste-cards.ts';

export type QuizletOptions={termSep:'tab'|'comma'|'custom'|'auto';rowSep:'newline'|'semicolon'|'custom';termCustom:string;rowCustom:string;joinOrphans:boolean};
export const defaultQuizletOptions:QuizletOptions={termSep:'tab',rowSep:'newline',termCustom:'-',rowCustom:'\\n\\n',joinOrphans:true};
export function readQuizletOptions(raw:string):QuizletOptions|null{
 try{const o:unknown=JSON.parse(raw);if(!isRecord(o)||!['tab','comma','custom','auto'].includes(String(o.termSep))||!['newline','semicolon','custom'].includes(String(o.rowSep))||typeof o.termCustom!=='string'||o.termCustom.length>100||typeof o.rowCustom!=='string'||o.rowCustom.length>100||typeof o.joinOrphans!=='boolean')return null;
 return {termSep:o.termSep as QuizletOptions['termSep'],rowSep:o.rowSep as QuizletOptions['rowSep'],termCustom:o.termCustom,rowCustom:o.rowCustom,joinOrphans:o.joinOrphans};
 }catch{return null;}
}
export type ReviewedPair=PastedCard&{include:boolean};
export type QuizletResult={cards:PastedCard[];invalid:number[];tooLarge:boolean};
const unescapeSeparator=(value:string)=>value.replace(/\\n/g,'\n').replace(/\\t/g,'\t');
const limit=1_000_000;
export function validQuizletPair(value:unknown):value is PastedCard{
 return isRecord(value)&&typeof value.front==='string'&&!!value.front.trim()&&value.front.length<=2000&&typeof value.back==='string'&&!!value.back.trim()&&value.back.length<=20000;
}
export function parseQuizletPaste(input:string,options:QuizletOptions):QuizletResult{
 const cards:PastedCard[]=[],invalid:number[]=[];
 if(typeof input!=='string'||input.length>limit)return {cards,invalid,tooLarge:true};
 if(!['tab','comma','custom','auto'].includes(options.termSep)||!['newline','semicolon','custom'].includes(options.rowSep)||typeof options.joinOrphans!=='boolean'||typeof options.termCustom!=='string'||typeof options.rowCustom!=='string'||options.termCustom.length>100||options.rowCustom.length>100)return {cards,invalid:[1],tooLarge:false};
 const text=input.replace(/\r\n?/g,'\n'),rowSep=options.rowSep==='semicolon'?';':options.rowSep==='custom'?unescapeSeparator(options.rowCustom):'\n';
 const seps=options.termSep==='tab'?['\t']:options.termSep==='comma'?[',']:options.termSep==='custom'?[unescapeSeparator(options.termCustom)]:text.includes('\t')?['\t']:[' - ',' – ',' — ',' : ',':',','];
 if(!rowSep||seps.some(s=>!s||s===rowSep))return {cards,invalid:[1],tooLarge:false};
 let previous:PastedCard|undefined;
 for(const [index,raw] of text.split(rowSep).entries()){
  if(!raw.trim())continue;
  const sep=seps.find(s=>raw.includes(s));
  if(!sep){
   if(options.joinOrphans&&previous){previous.back+='\n'+raw.trim();if(!validQuizletPair(previous)){invalid.push(index+1);previous=undefined;}}
   else invalid.push(index+1);
   continue;
  }
  const at=raw.indexOf(sep),card={front:raw.slice(0,at).trim(),back:raw.slice(at+sep.length).trim()};
  if(!validQuizletPair(card)){invalid.push(index+1);previous=undefined;continue;}
  cards.push(card);previous=card;
  if(cards.length>200)return {cards:[],invalid,tooLarge:true};
 }
 return {cards,invalid,tooLarge:false};
}
export function readReviewedPairs(raw:string):ReviewedPair[]|null{
 if(raw.length>limit+30000)return null;
 try{const rows:unknown=JSON.parse(raw);if(!Array.isArray(rows)||rows.length>200)return null;
  if(rows.some(row=>!isRecord(row)||typeof row.include!=='boolean'||typeof row.front!=='string'||row.front.length>2000||typeof row.back!=='string'||row.back.length>20000))return null;
  return rows.map(row=>({front:row.front,back:row.back,include:row.include}));
 }catch{return null;}
}
type Positioned={s:string;x:number;y:number};
function position(item:unknown):Positioned|null{
 if(!isRecord(item)||typeof item.str!=='string'||!item.str.trim()||!Array.isArray(item.transform)||typeof item.transform[4]!=='number'||typeof item.transform[5]!=='number'||!Number.isFinite(item.transform[4])||!Number.isFinite(item.transform[5]))return null;
 const s=item.str.replace(/\u00a0/g,' ').trim();
 return /^\d+\s*\/\s*\d+$/.test(s)?null:{s,x:item.transform[4],y:item.transform[5]};
}
function combine(items:Positioned[]){
 const lines:{y:number;parts:string[]}[]=[];
 for(const item of items.slice().sort((a,b)=>Math.abs(a.y-b.y)>3?b.y-a.y:a.x-b.x)){
  const last=lines.at(-1);
  if(last&&Math.abs(last.y-item.y)<=3)last.parts.push(item.s);else lines.push({y:item.y,parts:[item.s]});
 }
 return lines.map(line=>line.parts.join(' ')).join('\n').replace(/\u00ad/g,'').trim();
}
/** The legacy numbered Quizlet table layout: identify the row and two fixed columns.
 * Ambiguous pages are rejected, not silently interpreted as complete. */
export function extractQuizletTable(pages:readonly (readonly unknown[])[]){
 const cards:PastedCard[]=[],skipped:number[]=[],unreadable:number[]=[];
 let row=0;
 for(const [pageIndex,raw] of pages.entries()){
  const items=raw.map(position).filter((item):item is Positioned=>item!==null);
  if(!items.length||items.length>15000){unreadable.push(pageIndex+1);continue;}
  const minX=Math.min(...items.map(item=>item.x));
  const anchors=items.filter(item=>/^\d{1,4}$/.test(item.s)&&item.x<=minX+6).sort((a,b)=>b.y-a.y);
  if(!anchors.length||anchors.some((a,i)=>i>0&&Number(a.s)!==Number(anchors[i-1]!.s)+1)){unreadable.push(pageIndex+1);continue;}
  const body=items.filter(item=>item.y<=anchors[0]!.y+4&&!anchors.includes(item)&&!(item.s==='.'&&item.x<minX+18)&&item.x>minX+10);
  if(!body.length){unreadable.push(pageIndex+1);continue;}
  const termX=Math.min(...body.map(item=>item.x));
  const far=body.filter(item=>item.x>termX+60),freq=new Map<number,number>();
  for(const item of far){const x=Math.round(item.x);freq.set(x,(freq.get(x)??0)+1);}
  const defX=[...freq].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0];
  if(defX===undefined){unreadable.push(pageIndex+1);continue;}
  const cols=anchors.map(()=>({term:[] as Positioned[],definition:[] as Positioned[]}));
  for(const item of body){
   let i=-1;anchors.forEach((a,k)=>{if(a.y+4>=item.y)i=k;});
   const col=cols[i];if(col)(item.x>=defX-4?col.definition:col.term).push(item);
  }
  for(const col of cols){
   row++;
   const card={front:combine(col.term),back:combine(col.definition)};
   if(validQuizletPair(card))cards.push(card);else skipped.push(row);
   if(row>200||JSON.stringify(cards).length>limit)return {cards:[],skipped,unreadable,tooLarge:true};
  }
 }
 return {cards,skipped,unreadable,tooLarge:false};
}
export async function readQuizletPdf(data:Uint8Array,signal:AbortSignal,open:(data:Uint8Array,signal:AbortSignal)=>Promise<RenderedPdf>=openPdfData){
 if(data.length<5||data.length>16*1024*1024||!new TextDecoder().decode(data.slice(0,1024)).includes('%PDF-'))throw Error('Choose a PDF up to 16 MB.');
 const pdf=await open(data,signal),abort=()=>{void pdf.destroy().catch(()=>{});};signal.addEventListener('abort',abort,{once:true});
 try{
  if(signal.aborted||pdf.numPages>30)throw Error('Choose a table PDF of up to 30 pages.');
  const pages:unknown[][]=[];let total=0;
  for(let n=1;n<=pdf.numPages;n++){
   if(signal.aborted)throw Error('Import cancelled.');
   const page=await pdf.getPage(n);try{const content=await page.getTextContent();total+=content.items.length;if(total>100000)throw Error('PDF is too complex. Import a shorter table.');pages.push(content.items);}finally{page.cleanup();}
  }
  if(signal.aborted)throw Error('Import cancelled.');
  return extractQuizletTable(pages);
 }finally{signal.removeEventListener('abort',abort);await pdf.destroy().catch(()=>{});}
}
