import {PDFDocument} from 'pdf-lib';
import {compose,placeFields,scanFields,type Block} from './bank-pdf.ts';
import {attachFields} from './source-fields.ts';
import type {BankItem} from './topic-data.ts';
import type {DetectedPaperField} from './paper-field-geometry.ts';

const options={updateFieldAppearances:false,useObjectStreams:true};
const pdfFile=(bytes:Uint8Array,name:string)=>new File([new Uint8Array(bytes)],name,{type:'application/pdf'});
const block=(item:BankItem,scheme:boolean,label?:string):Block=>({path:scheme?item.scheme:item.paper,regions:scheme?item.s:item.r,...(label?{label}:{})});

/** Saved answers are tied to page positions, so the name changes with anything
 * that moves them. */
async function identity(parts:readonly string[]){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(['bank-v2',...parts].join('|')));
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function schemeBytes(item:BankItem,signal:AbortSignal){
 return new Uint8Array(await (await compose([block(item,true,item.label)],signal)).document.save(options));
}
export async function previewBytes(item:BankItem,scheme:boolean,signal:AbortSignal){
 return new Uint8Array(await (await compose([block(item,scheme,item.label)],signal)).document.save(options));
}

async function questionPdf(items:readonly BankItem[],labels:boolean,signal:AbortSignal,progress?:(done:number,total:number)=>void){
 const plain=items.map((item,i)=>block(item,false,labels?(i+1)+'.  '+item.label:undefined));
 const fields=await scanFields(plain,signal);
 // Questions with printed answer spaces already have somewhere to write. Only
 // the rest (essays and the like) get an added writing box.
 const spaces=plain.map(b=>b.regions.some(([page,x0,y0,x1,y1])=>fields(b.path,page!).some(f=>f.x+f.w>x0!&&f.x<x1!&&f.y+f.h>y0!&&f.y<y1!)));
 const blocks=plain.map((b,i)=>spaces[i]?b:{...b,answer:labels?90:260});
 const made=await compose(blocks,signal,{a4:labels,...(progress?{progress}:{})});
 const all:DetectedPaperField[]=[...placeFields(made.placed,made.pageHeights,fields),...made.answers];
 return {...made,fields:all,layout:spaces.map(Number).join('')};
}

/** One question or part, ready to be answered in the editor. */
export async function answerFile(item:BankItem,signal:AbortSignal){
 const made=await questionPdf([item],false,signal);
 const id=await identity([item.id,made.layout]);
 const file=pdfFile(await made.document.save(options),'question.pdf');
 return {id,file:attachFields(file,made.fields)};
}

export async function worksheet(items:readonly BankItem[],signal:AbortSignal,progress:(done:number,total:number)=>void=()=>{}){
 if(!items.length)throw Error('Add some questions first.');
 const made=await questionPdf(items,true,signal,progress);
 const schemes=await compose(items.map((item,i)=>block(item,true,(i+1)+'.  '+item.label)),signal,{a4:true,progress});
 const id=await identity([...items.map(item=>item.id),made.layout]);
 // Keep online volumes within the editor's size and field detection limits.
 // The printed worksheet is always one file.
 const volumes:File[]=[];
 async function volume(indices:number[]){
  signal.throwIfAborted();
  const part=await PDFDocument.create();
  for(const page of await part.copyPages(made.document,indices))part.addPage(page);
  const bytes=await part.save(options);
  if(bytes.length>32*1024*1024&&indices.length>1){
   const mid=Math.ceil(indices.length/2);
   await volume(indices.slice(0,mid));await volume(indices.slice(mid));
   return;
  }
  const local=indices.flatMap((original,i)=>made.fields.filter(f=>f.page==='pdf-'+(original+1)).map(f=>({...f,page:'pdf-'+(i+1)})));
  volumes.push(attachFields(pdfFile(bytes,'worksheet-'+(volumes.length+1)+'.pdf'),local));
 }
 const indices=made.document.getPageIndices();
 for(let i=0;i<indices.length;i+=50)await volume(indices.slice(i,i+50));
 const print=pdfFile(await made.document.save(options),'worksheet.pdf');
 const answers=pdfFile(await schemes.document.save(options),'worksheet-marking-schemes.pdf');
 signal.throwIfAborted();
 return {id,volumes,print,schemes:answers};
}
