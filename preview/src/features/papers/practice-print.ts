import {openRenderedPdf,pageRenderSize} from './pdf-renderer.ts';
import {validQuestionHit,questionKey,type QuestionHit} from './question-search.ts';
import type {PaperDocument} from './paper-catalogue.ts';

export function printPlan(hits:readonly QuestionHit[],documents:readonly PaperDocument[]){
 if(!hits.length||hits.length>40||new Set(hits.map(questionKey)).size!==hits.length||hits.some(hit=>!validQuestionHit(hit,documents)))throw Error('Choose one to forty distinct valid source pages.');
 const plan=hits.map(hit=>({hit,paper:documents.find(doc=>doc.id===hit.file)!}));
 const unique=[...new Map(plan.map(row=>[row.paper.id,row.paper])).values()];
 if(unique.some(doc=>!Number.isSafeInteger(doc.bytes)||doc.bytes<=0||doc.bytes>32*1024*1024)||unique.reduce((sum,doc)=>sum+doc.bytes,0)>64*1024*1024)throw Error('Choose source PDFs totalling no more than 64 MB (32 MB per paper).');
 return plan;
}

export async function printPracticeSet(hits:readonly QuestionHit[],documents:readonly PaperDocument[],signal:AbortSignal,onProgress:(message:string)=>void){
 const plan=printPlan(hits,documents);
 const popup=window.open('','_blank');
 if(!popup)throw Error('Allow pop-ups to prepare the printable practice set.');
 const check=()=>{if(signal.aborted||popup.closed)throw Error('Print preparation cancelled.');};
 const doc=popup.document;
 doc.title='Study practice set';
 const style=doc.createElement('style');
 style.textContent='body{margin:0;font:14px system-ui;color:#111;background:white} section{break-after:page;padding:8mm;box-sizing:border-box} section:last-child{break-after:auto} img{display:block;width:100%;height:auto;max-height:250mm;object-fit:contain} h2{font-size:12px;margin:0 0 3mm}@media print{@page{size:A4;margin:0} section{break-inside:avoid}}';
 doc.head.append(style);
 const status=doc.createElement('p');status.textContent='Preparing selected pages…';doc.body.append(status);
 const urls:string[]=[];
 let active:Awaited<ReturnType<typeof openRenderedPdf>>|null=null;
 let current='';
 try{
  for(const [index,row] of plan.entries()){
   check();onProgress('Preparing page '+(index+1)+' of '+plan.length+'…');
   if(current!==row.paper.id){await active?.destroy();active=null;check();active=await openRenderedPdf(row.paper,signal);current=row.paper.id;}
   if(!active||row.hit.page>active.numPages)throw Error('Selected PDF page does not exist: '+row.paper.label+' page '+row.hit.page+'.');
   const page=await active.getPage(row.hit.page);
   try{
    check();const size=pageRenderSize(page.getViewport({scale:1}));const canvas=document.createElement('canvas');
    canvas.width=size.width;canvas.height=size.height;
    const render=page.render({canvas,viewport:page.getViewport({scale:size.scale}),annotationMode:0});
    const cancel=()=>render.cancel();signal.addEventListener('abort',cancel,{once:true});
    try{await render.promise;}finally{signal.removeEventListener('abort',cancel);}
    check();const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error('Page image could not be prepared.')),'image/jpeg',0.92));
    canvas.width=0;canvas.height=0;
    const url=URL.createObjectURL(blob);urls.push(url);
    const section=doc.createElement('section'),heading=doc.createElement('h2'),img=doc.createElement('img');
    heading.textContent=(index+1)+'. '+row.paper.subjectName+' · '+row.paper.year+' · '+row.paper.label+' · original page '+row.hit.page;
    img.alt=heading.textContent;img.src=url;section.append(heading,img);doc.body.append(section);await img.decode();
   }finally{page.cleanup();}
  }
  check();status.remove();await active?.destroy();active=null;
  popup.addEventListener('pagehide',()=>{for(const url of urls)URL.revokeObjectURL(url);},{once:true});
  popup.focus();popup.print();onProgress('Printable pages prepared. Use Save as PDF or print.');
 }catch(error){popup.close();for(const url of urls)URL.revokeObjectURL(url);throw error;}
 finally{await active?.destroy().catch(()=>{});}
}
