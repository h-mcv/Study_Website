import type {GeneratedExam} from './exam-generator.ts';
import type {PaperDocument} from './paper-catalogue.ts';

const W=595.28,H=841.89,M=48;
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const ansi=(text:string)=>Array.from(text).every(c=>{const n=c.codePointAt(0)!;return n>=32&&n<=126||n>=160&&n<=255;});
const number=(n:number)=>n.toFixed(2);
type Measure=(text:string,size:number,bold:boolean)=>number;
type Page={commands:string[];images:{name:string;data:string;width:number;height:number}[]};
function wrap(text:string,size:number,bold:boolean,width:number,measure:Measure){
 const lines:string[]=[];
 for(const paragraph of text.split(/\r?\n/)){
  let line='';
  for(const word of paragraph.split(/\s+/).filter(Boolean)){
   if(measure(word,size,bold)>width){
    if(line){lines.push(line);line='';}
    for(const c of word){if(line&&measure(line+c,size,bold)>width){lines.push(line);line='';}line+=c;}
   }else if(line&&measure(line+' '+word,size,bold)>width){lines.push(line);line=word;}else line+=(line?' ':'')+word;
  }
  lines.push(line);
 }
 return lines;
}

/** PDF is generated locally: vector text, genuine stroke paths for answer lines,
 * and raster fallback for Unicode glyphs outside the standard PDF font. */
export function renderGeneratedPdf(exam:GeneratedExam,source:PaperDocument,scheme:boolean):Blob{
 const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
 if(!context)throw Error('PDF generation is unavailable in this browser.');
 const ctx=context;
 const measure:Measure=(text,size,bold)=>{ctx.font=(bold?'bold ':'')+size+'px Arial, sans-serif';return ctx.measureText(text).width;};
 const pages:Page[]=[];let page:Page,y=0;
 function addPage(){if(pages.length>=180)throw Error('Generated PDF exceeds 180 pages.');page={commands:[],images:[]};pages.push(page);y=H-M;}
 function draw(text:string,x:number,baseline:number,size:number,bold=false){
  if(!text)return;
  if(ansi(text)){
   const data=hex(Uint8Array.from(Array.from(text,c=>c.charCodeAt(0))));
   page.commands.push('BT /'+(bold?'F2':'F1')+' '+size+' Tf 1 0 0 1 '+number(x)+' '+number(baseline)+' Tm <'+data+'> Tj ET');
   return;
  }
  const scale=3,width=Math.ceil(measure(text,size,bold)+4),height=Math.ceil(size*1.6);
  canvas.width=width*scale;canvas.height=height*scale;
  ctx.scale(scale,scale);ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.fillStyle='#000';ctx.font=(bold?'bold ':'')+size+'px Arial, sans-serif';ctx.textBaseline='alphabetic';ctx.fillText(text,1,size);
  const bytes=Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.97).split(',')[1]!),c=>c.charCodeAt(0));
  const name='Im'+(page.images.length+1);page.images.push({name,data:hex(bytes)+'>',width:canvas.width,height:canvas.height});
  page.commands.push('q '+number(width)+' 0 0 '+number(height)+' '+number(x-1)+' '+number(baseline-height+size)+' cm /'+name+' Do Q');
 }
 function ensure(height:number){if(y-height<M+28)addPage();}
 function text(value:string,size=12,bold=false,indent=0){
  for(const line of wrap(value,size,bold,W-2*M-indent-4,measure)){ensure(size+6);draw(line,M+indent,y-size,size,bold);y-=size+5;}y-=5;
 }
 function answerLines(marks:number){
  const count=Math.max(2,Math.min(16,Math.ceil(marks/2)+1));
  for(let i=0;i<count;i++){ensure(22);y-=20;page.commands.push('0.45 w 0.55 G '+number(M+18)+' '+number(y)+' m '+number(W-M)+' '+number(y)+' l S 0 G');}
  y-=14;
 }
 addPage();
 text('AI PRACTICE EXAMINATION',18,true);text(source.cycle==='lc'?'Leaving Certificate':'Junior Cycle',16,true);text(source.subjectName,22,true);text(source.label,14);text(scheme?'MARKING SCHEME':'QUESTION PAPER',16,true);
 text(exam.plan.minutes+' minutes  |  '+exam.plan.total+' marks',13,true);text('AI-generated practice material. Not an official SEC examination.',11);text(exam.plan.instructions);
 if(scheme&&exam.generalMarkingRules?.length){text('General marking instructions',14,true);for(const rule of exam.generalMarkingRules)text(rule,11);}
 for(const section of exam.plan.sections){
  addPage();text(section.title,17,true);text(section.instructions);text('Answer '+section.choose+' of '+section.questions.length+' questions.',12,true);
  for(const slot of section.questions){
   ensure(100);const q=exam.questions.find(x=>x.id===slot.id)!;
   text('Question '+slot.id+'    ('+slot.marks+' marks)',14,true);
   if(scheme){text(q.topic+' - '+q.outcome,11);}else if(q.stimulus)text(q.stimulus);
   for(const p of q.parts){
    ensure(70);text(p.label+'   ['+p.marks+' marks]',12,true,8);
    text(scheme?p.answer:p.prompt,12,false,12);
    if(scheme){
     for(const c of p.criteria){
      text(c.marks+' marks maximum: '+c.description,11,false,18);
      if(c.bands?.length){text('Award ONE of the following:',10,true,22);for(const b of c.bands)text(b.marks+' marks: '+b.description,10,false,26);}
     }
     if(p.markingNotes)text(p.markingNotes,10,false,18);
    }else answerLines(p.marks);
   }
   y-=12;
  }
 }
 pages.forEach((p,i)=>{
  page=p;draw('StudyLC / StudyJC - AI practice',M,27,9);draw(String(i+1)+' / '+pages.length,W-M-48,27,9);
 });
 const objects:string[]=['',''];
 const add=(value:string)=>{objects.push(value);return objects.length;};
 const f1=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),f2=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 const ids:number[]=[];
 for(const p of pages){
  const images=p.images.map(im=>'/'+im.name+' '+add('<< /Type /XObject /Subtype /Image /Width '+im.width+' /Height '+im.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length '+im.data.length+' >>\nstream\n'+im.data+'\nendstream')+' 0 R').join(' ');
  const stream=p.commands.join('\n'),content=add('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
  ids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 '+f1+' 0 R /F2 '+f2+' 0 R >> /XObject << '+images+' >> >> /Contents '+content+' 0 R >>'));
 }
 objects[0]='<< /Type /Catalog /Pages 2 0 R >>';objects[1]='<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.map(id=>id+' 0 R').join(' ')+'] >>';
 let pdf='%PDF-1.4\n';const offsets=[0];
 for(const [i,obj] of objects.entries()){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}
 const xref=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return new Blob([pdf],{type:'application/pdf'});
}
