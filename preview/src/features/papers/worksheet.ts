import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
import {snippet,type Entry,paperLabel} from './topic-data.ts';
export async function worksheet(rows:Entry[],signal:AbortSignal,progress:(n:number)=>void){
 if(!rows.length)throw Error('Choose a topic');
 const output=await PDFDocument.create();
 const font=await output.embedFont(StandardFonts.HelveticaBold);
 let done=0;
 const options={updateFieldAppearances:false,useObjectStreams:true};
 const questions:File[]=[];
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
  }else questions.push(new File([bytes],'worksheet-'+(questions.length+1)+'.pdf',{type:'application/pdf'}));
 }
 for(const scheme of [false,true]){
  let sheet=output.addPage([595,842]),top=800;
  for(const [index,r] of rows.entries()){
   signal.throwIfAborted();
   const bytes=await snippet(r,scheme,signal);
   const src=await PDFDocument.load(bytes);
   for(const [part,page] of src.getPages().entries()){
    const embedded=await output.embedPage(page);
    const answer=!scheme&&part===src.getPageCount()-1?66:0;
    const scale=Math.min(515/embedded.width,(708-answer)/embedded.height);
    const height=embedded.height*scale;
    if(top-height-answer<75){sheet=output.addPage([595,842]);top=800;}
    const label=(scheme?'Marking scheme ':'Question ')+(index+1)+'   |   '+paperLabel(r)+'   |   '+r.level+(part?' (continued)':'');
    sheet.drawText(label,{x:40,y:top-11,size:10,font,color:rgb(.05,.3,.34)});
    top-=height+22;
    sheet.drawPage(embedded,{x:40,y:top,xScale:scale,yScale:scale});
    if(answer){
     top-=answer;
     sheet.drawRectangle({x:40,y:top,width:515,height:answer-8,borderWidth:0.8,borderColor:rgb(.55,.58,.64)});
    }
    top-=26;
   }
   progress(++done);
  }
  if(!scheme){
   await output.flush();
   const indices=output.getPageIndices();
   for(let i=0;i<indices.length;i+=50)await volume(indices.slice(i,i+50));
  }
 }
 const combined=new File([new Uint8Array(await output.save(options))],'worksheet-with-schemes.pdf',{type:'application/pdf'});
 return {combined,questions};
}
