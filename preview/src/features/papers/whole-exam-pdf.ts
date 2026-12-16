import {drawLayoutPage,type LayoutPage,type WholeExam} from './whole-exam-layout.ts';
const ascii=(s:string)=>new TextEncoder().encode(s);
function makePdf(images:{width:number;height:number;pixelWidth:number;pixelHeight:number;data:Uint8Array}[]):Blob{
 const chunks:Uint8Array<ArrayBuffer>[]=[];const offsets=[0];let length=0;
 const push=(data:Uint8Array)=>{const copy=new Uint8Array(data);chunks.push(copy);length+=copy.length;};
 const text=(s:string)=>push(ascii(s));
 const obj=(id:number,head:string,stream?:Uint8Array)=>{offsets[id]=length;text(id+' 0 obj\n'+head);if(stream){text('\nstream\n');push(stream);text('\nendstream');}text('\nendobj\n');};
 text('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 for(const [i,p] of images.entries()){
  const page=3+i*3,image=page+1,content=page+2;
  obj(page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+p.width+' '+p.height+'] /Resources << /XObject << /Im0 '+image+' 0 R >> >> /Contents '+content+' 0 R >>');
  obj(image,'<< /Type /XObject /Subtype /Image /Width '+p.pixelWidth+' /Height '+p.pixelHeight+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.data.length+' >>',p.data);
  const command=ascii('q '+p.width+' 0 0 '+p.height+' 0 0 cm /Im0 Do Q');obj(content,'<< /Length '+command.length+' >>',command);
 }
 const xref=length;text('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
export async function renderWholeExamPdf(pages:LayoutPage[],scheme:boolean,signal:AbortSignal){
 const images:{width:number;height:number;pixelWidth:number;pixelHeight:number;data:Uint8Array}[]=[];let bytes=0;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Exam rendering unavailable.');
 try{
  for(const [i,page] of pages.entries()){
   if(signal.aborted)throw Error('Generation cancelled.');
   const scale=2.4;canvas.width=Math.ceil(page.width*scale);canvas.height=Math.ceil(page.height*scale);ctx.setTransform(scale,0,0,scale,0,0);
   drawLayoutPage(ctx,page,i===0?(scheme?'AI MARKING SCHEME — NOT AN OFFICIAL SEC DOCUMENT':'AI PAPER — NOT AN OFFICIAL SEC DOCUMENT'):undefined);
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Page rendering failed.')),'image/jpeg',.92));
   const data=new Uint8Array(await blob.arrayBuffer());bytes+=data.length;if(bytes>8_500_000)throw Error('The rendered examination is too large for account storage.');
   images.push({width:page.width,height:page.height,pixelWidth:canvas.width,pixelHeight:canvas.height,data});
  }
  return makePdf(images);
 }finally{canvas.width=1;canvas.height=1;}
}
export async function renderWholeExamPair(exam:WholeExam,signal:AbortSignal){
 const paperPdf=await renderWholeExamPdf(exam.paper,false,signal),schemePdf=await renderWholeExamPdf(exam.scheme,true,signal);
 return {paperPdf,schemePdf};
}
