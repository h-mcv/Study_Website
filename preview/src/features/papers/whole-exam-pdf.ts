import {hasScripts,plainText,scriptRuns,scriptScale,styledWidth} from './exam-notation.ts';
import {layoutFont,layoutTextRows,type LayoutPage,type LayoutBlock,type LayoutText,type WholeExam} from './whole-exam-layout.ts';
const ascii=(s:string)=>new TextEncoder().encode(s);
const n=(v:number)=>v.toFixed(3);
const hex=(s:string)=>Array.from(s,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
const ansi=(s:string)=>Array.from(s).every(c=>{const code=c.codePointAt(0)!;return code>=32&&code<=126||code>=160&&code<=255;});
const fonts=['Helvetica','Helvetica-Bold','Helvetica-Oblique','Helvetica-BoldOblique','Times-Roman','Times-Bold','Times-Italic','Times-BoldItalic','Courier','Courier-Bold','Courier-Oblique','Courier-BoldOblique'];
function fontId(b:LayoutText){return (b.font==='serif'?4:b.font==='mono'?8:0)+(b.bold?1:0)+(b.italic?2:0)+1;}
type PdfObject={head:string;data?:Uint8Array};
function encodePdf(objects:PdfObject[]){
 const chunks:Uint8Array<ArrayBuffer>[]=[];const offsets=[0];let length=0;
 const push=(data:Uint8Array)=>{const copy=new Uint8Array(data);chunks.push(copy);length+=copy.length;};
 const text=(s:string)=>push(ascii(s));
 text('%PDF-1.4\n');
 for(const [i,obj] of objects.entries()){offsets.push(length);text((i+1)+' 0 obj\n'+obj.head);if(obj.data){text('\nstream\n');push(obj.data);text('\nendstream');}text('\nendobj\n');}
 const xref=length;text('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
export type PdfFigure={type:'figure';x:number;y:number;width:number;height:number;svg:string};
export type PdfLayoutPage=Omit<LayoutPage,'blocks'>&{blocks:(LayoutBlock|PdfFigure)[]};
export async function renderWholeExamPdf(pages:PdfLayoutPage[],scheme:boolean,signal:AbortSignal){
 const objects:PdfObject[]=[{head:'<< /Type /Catalog /Pages 2 0 R >>'},{head:''}],pageIds:number[]=[];
 const add=(head:string,data?:Uint8Array)=>{objects.push({head,...(data?{data}:{})});return objects.length;};
 const fontResources=fonts.map((name,i)=>'/F'+(i+1)+' '+add('<< /Type /Font /Subtype /Type1 /BaseFont /'+name+' /Encoding /WinAnsiEncoding >>')+' 0 R').join(' ');
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Exam rendering unavailable.');
 let rasterBytes=0;
 try{
  for(const [i,page] of pages.entries()){
   if(signal.aborted)throw Error('Generation cancelled.');
   const commands:string[]=[],images:string[]=[];
   const y=(v:number)=>n(page.height-v);
   const blocks=page.blocks.slice();
   if(i===0)blocks.push({type:'text',x:0,y:2,width:page.width,height:18,size:10,text:scheme?'AI MARKING SCHEME - NOT AN OFFICIAL SEC DOCUMENT':'AI PAPER - NOT AN OFFICIAL SEC DOCUMENT',font:'sans',bold:true,align:'center'});
   for(const b of blocks){
    if(signal.aborted)throw Error('Generation cancelled.');
    if(b.type==='figure'){
     // The caller supplies only sanitized, standalone SVG with no external
     // resources, script, CSS or links. Render into a bounded image XObject.
     if(!Number.isFinite(b.width)||!Number.isFinite(b.height)||b.width<=0||b.height<=0||b.svg.length>100_000)throw Error('Invalid examination diagram.');
     const url=URL.createObjectURL(new Blob([b.svg],{type:'image/svg+xml'}));
     try{
      const image=new Image();
      await new Promise<void>((resolve,reject)=>{
       const timer=setTimeout(()=>reject(Error('Diagram rendering timed out.')),8000);
       image.onload=()=>{clearTimeout(timer);resolve();};image.onerror=()=>{clearTimeout(timer);reject(Error('An examination diagram could not be rendered.'));};image.src=url;
      });
      if(signal.aborted)throw Error('Generation cancelled.');
      const scale=3;canvas.width=Math.ceil(b.width*scale);canvas.height=Math.ceil(b.height*scale);
      ctx.setTransform(scale,0,0,scale,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,b.width,b.height);ctx.drawImage(image,0,0,b.width,b.height);
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error('Diagram encoding failed.')),'image/jpeg',.92));
      const data=new Uint8Array(await blob.arrayBuffer());rasterBytes+=data.length;if(rasterBytes>8_000_000)throw Error('Generated examination exceeds the account storage limit.');
      const name='Im'+(images.length+1),id=add('<< /Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+data.length+' >>',data);images.push('/'+name+' '+id+' 0 R');
      commands.push('q '+n(b.width)+' 0 0 '+n(b.height)+' '+n(b.x)+' '+y(b.y+b.height)+' cm /'+name+' Do Q');
     }finally{URL.revokeObjectURL(url);}
    }else if(b.type==='text'){
     ctx.font=layoutFont(b);
     const measure=(s:string)=>styledWidth(s,t=>ctx.measureText(t).width);
     const rows=layoutTextRows(b.text,b.width,measure,b.font==='mono'),leading=b.size*1.16;
     if(rows.length*leading>b.height+1||rows.some(row=>measure(row)>b.width+.1))throw Error('Generated text does not fit its page area ('+(scheme?'scheme':'paper')+' page '+(i+1)+', block '+(blocks.indexOf(b)+1)+', '+rows.length+' lines at '+b.size+' pt, '+b.width.toFixed(1)+' × '+b.height.toFixed(1)+' pt). No clipped examination was saved.');
     for(const [j,row] of rows.entries()){
      if(!row)continue;
      ctx.font=layoutFont(b);const width=measure(row),x=b.x+(b.align==='center'?(b.width-width)/2:b.align==='right'?b.width-width:0),top=b.y+j*leading;
      const styled=hasScripts(row),baseline=top+b.size*.9;
      if(ansi(plainText(row))){
       if(!styled){commands.push('0 g BT /F'+fontId(b)+' '+n(b.size)+' Tf 1 0 0 1 '+n(x)+' '+y(baseline)+' Tm <'+hex(row)+'> Tj ET');continue;}
       let at=x;
       for(const run of scriptRuns(row)){
        const small=run.style==='sup'||run.style==='sub',size=small?b.size*scriptScale:b.size;
        ctx.font=layoutFont(b);const w=ctx.measureText(run.text).width*(small?scriptScale:1);
        commands.push('0 g BT /F'+fontId(b)+' '+n(size)+' Tf 1 0 0 1 '+n(at)+' '+y(baseline-(run.style==='sup'?b.size*.36:run.style==='sub'?-b.size*.16:0))+' Tm <'+hex(run.text)+'> Tj ET');
        if(run.style==='vec'){const line=baseline-b.size*.88,end=at+w;commands.push('q .6 w 0 G '+n(at)+' '+y(line)+' m '+n(end)+' '+y(line)+' l '+n(end-2.4)+' '+y(line-1.6)+' m '+n(end)+' '+y(line)+' l '+n(end-2.4)+' '+y(line+1.6)+' l S Q');}
        at+=w;
       }
       continue;
      }
      // Preserve unsupported Unicode visually, but ordinary text, rules and answer fields remain vector PDF content.
      const scale=3,w=Math.ceil(width+4),h=Math.ceil(b.size*(styled?1.6:1.4)),lift=styled?b.size*.15:0;
      canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);ctx.setTransform(scale,0,0,scale,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.fillStyle='#000';ctx.font=layoutFont(b);ctx.textBaseline='top';ctx.textAlign='left';
      if(!styled)ctx.fillText(row,1,0);
      else{
       ctx.textBaseline='alphabetic';let at=1;
       for(const run of scriptRuns(row)){
        const small=run.style==='sup'||run.style==='sub',base=lift+b.size*.9;
        ctx.font=layoutFont(small?{...b,size:b.size*scriptScale}:b);
        ctx.fillText(run.text,at,base-(run.style==='sup'?b.size*.36:run.style==='sub'?-b.size*.16:0));
        const used=ctx.measureText(run.text).width;
        if(run.style==='vec'){const line=base-b.size*.88;ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(at,line);ctx.lineTo(at+used,line);ctx.moveTo(at+used-2.4,line-1.6);ctx.lineTo(at+used,line);ctx.lineTo(at+used-2.4,line+1.6);ctx.stroke();}
        at+=used;
       }
      }
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error('Unicode text rendering failed.')),'image/jpeg',.95));
      const data=new Uint8Array(await blob.arrayBuffer());rasterBytes+=data.length;if(rasterBytes>8_000_000)throw Error('Generated examination exceeds the account storage limit.');
      const name='Im'+(images.length+1),id=add('<< /Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+data.length+' >>',data);images.push('/'+name+' '+id+' 0 R');
      commands.push('q '+n(w)+' 0 0 '+n(h)+' '+n(x-1)+' '+y(top-lift+h)+' cm /'+name+' Do Q');
     }
    }else{
     const path=b.type==='line'?n(b.x)+' '+y(b.y)+' m '+n(b.x2)+' '+y(b.y2)+' l':b.type==='rect'?n(b.x)+' '+y(b.y+b.height)+' '+n(b.width)+' '+n(b.height)+' re':(()=>{
      const x=b.x+b.width/2,cy=page.height-b.y-b.height/2,rx=b.width/2,ry=b.height/2,k=.5522847498;
      return n(x+rx)+' '+n(cy)+' m '+[ [x+rx,cy+k*ry,x+k*rx,cy+ry,x,cy+ry],[x-k*rx,cy+ry,x-rx,cy+k*ry,x-rx,cy],[x-rx,cy-k*ry,x-k*rx,cy-ry,x,cy-ry],[x+k*rx,cy-ry,x+rx,cy-k*ry,x+rx,cy] ].map(v=>v.map(n).join(' ')+' c').join(' ')+' h';
     })();
     commands.push('q '+n(b.weight)+' w '+n(b.gray??0)+' G '+(b.type!=='line'&&b.fill!==undefined?n(b.fill)+' g '+path+' B':path+' S')+' Q');
    }
   }
   const data=ascii(commands.join('\n')),content=add('<< /Length '+data.length+' >>',data);
   pageIds.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+n(page.width)+' '+n(page.height)+'] /Resources << /Font << '+fontResources+' >> /XObject << '+images.join(' ')+' >> >> /Contents '+content+' 0 R >>'));
  }
  objects[1]={head:'<< /Type /Pages /Count '+pageIds.length+' /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] >>'};
  const pdf=encodePdf(objects);if(pdf.size>8_500_000)throw Error('Generated examination exceeds the account storage limit.');return pdf;
 }finally{canvas.width=1;canvas.height=1;}
}
export async function renderWholeExamPair(exam:WholeExam,signal:AbortSignal){
 const paperPdf=await renderWholeExamPdf(exam.paper,false,signal),schemePdf=await renderWholeExamPdf(exam.scheme,true,signal);
 return {paperPdf,schemePdf};
}
