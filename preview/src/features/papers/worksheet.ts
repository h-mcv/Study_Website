import {attachFields,sourceFields,placeFields} from './source-fields.ts';
import type {DetectedPaperField} from './paper-field-geometry.ts';
import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
import {snippet,type Entry,paperLabel} from './topic-data.ts';
export async function worksheet(rows:Entry[],signal:AbortSignal,progress:(n:number)=>void){
 if(!rows.length)throw Error('Choose a topic');
 const output=await PDFDocument.create();
 const font=await output.embedFont(StandardFonts.HelveticaBold);
 let done=0;
 // Download several PDFs at once. A large topic has hundreds, and one slow
 // response should be retried rather than losing the whole worksheet.
 const downloads=new Map<string,Uint8Array>();
 const queue=[false,true].flatMap(scheme=>rows.map(row=>({row,scheme})));
 let next=0,failed=false;
 // The first failure stops the other downloads and their progress reports.
 const stop=new AbortController(),active=AbortSignal.any([signal,stop.signal]);
 await Promise.all(Array.from({length:6},async()=>{
  for(let job=queue[next++];job&&!failed;job=queue[next++]){
   try{
    active.throwIfAborted();
    const bytes=await snippet(job.row,job.scheme,active).catch(()=>{active.throwIfAborted();return snippet(job!.row,job!.scheme,active);});
    downloads.set(job.scheme+job.row.id,bytes);
    if(!failed)progress(++done);
   }catch(error){
    failed=true;stop.abort();
    signal.throwIfAborted();
    if(!(error instanceof Error)||error.name!=='TimeoutError')throw error;
    throw new Error('Downloading '+paperLabel(job.row)+' took too long. Check your connection and try again.',{cause:error});
   }
  }
 }));
 const options={updateFieldAppearances:false,useObjectStreams:true};
 const questions:File[]=[];
 const fields:DetectedPaperField[]=[];
 // Saved answers are tied to page positions. Without printed answer areas the
 // pages match earlier worksheets, so those answers keep their identity.
 // Which rows lose the writing box is part of the identity, so improved field
 // data starts a new worksheet instead of moving answers on an old one.
 const printed=rows.map(()=>0);
 // Keep online volumes within the editor's size and field detection limits.
 // Print output always includes every page in one file.
 async function volume(indices:number[]){
  signal.throwIfAborted();
  const part=await PDFDocument.create();
  for(const copy of await part.copyPages(output,indices))part.addPage(copy);
  const bytes=new Uint8Array(await part.save(options));
  if(bytes.length>32*1024*1024&&indices.length>1){
   const mid=Math.ceil(indices.length/2);
   await volume(indices.slice(0,mid));await volume(indices.slice(mid));
  }else{
   const file=new File([bytes],'worksheet-'+(questions.length+1)+'.pdf',{type:'application/pdf'});
   const local=indices.flatMap((original,i)=>fields.filter(f=>f.page==='pdf-'+(original+1)).map(f=>({...f,page:'pdf-'+(i+1)})));
   questions.push(attachFields(file,local));
  }
 }
 for(const scheme of [false,true]){
  let sheet=output.addPage([595,842]),top=800;
  for(const [index,r] of rows.entries()){
   signal.throwIfAborted();
   const src=await PDFDocument.load(downloads.get(scheme+r.id)!);
   const mapped=scheme?[]:await sourceFields(r.id);
   if(mapped.length)printed[index]=1;
   for(const [part,page] of src.getPages().entries()){
    const embedded=await output.embedPage(page);
    // Questions with printed answer areas already have fields. Only the rest
    // (essays and the like) need an added writing box.
    const answer=!scheme&&!mapped.length&&part===src.getPageCount()-1?66:0;
    const scale=Math.min(515/embedded.width,(708-answer)/embedded.height);
    const height=embedded.height*scale;
    if(top-height-answer<75){sheet=output.addPage([595,842]);top=800;}
    const label=(scheme?'Marking scheme ':'Question ')+(index+1)+'   |   '+paperLabel(r)+'   |   '+r.level+(part?' (continued)':'');
    sheet.drawText(label,{x:40,y:top-11,size:10,font,color:rgb(.05,.3,.34)});
    top-=height+22;
    sheet.drawPage(embedded,{x:40,y:top,xScale:scale,yScale:scale});
    if(!scheme)fields.push(...placeFields(mapped,part+1,output.getPageCount(),40,top,embedded.width*scale,height));
    if(answer){
     top-=answer;
     fields.push({type:'text',page:'pdf-'+output.getPageCount(),x:4200/595,y:100*(842-top-answer+10)/842,w:51100/595,h:100*(answer-12)/842});
     sheet.drawRectangle({x:40,y:top,width:515,height:answer-8,borderWidth:0.8,borderColor:rgb(.55,.58,.64)});
    }
    top-=26;
   }
  }
  if(!scheme){
   await output.flush();
   const indices=output.getPageIndices();
   for(let i=0;i<indices.length;i+=50)await volume(indices.slice(i,i+50));
  }
 }
 const combined=new File([new Uint8Array(await output.save(options))],'worksheet-with-schemes.pdf',{type:'application/pdf'});
 const layout=printed.includes(1)?'worksheet-v3:'+printed.join(''):'worksheet-v2';
 return {combined,questions,layout};
}
