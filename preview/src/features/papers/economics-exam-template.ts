import type {PdfLayoutPage} from './whole-exam-pdf.ts';
import type {LayoutText} from './whole-exam-layout.ts';
import type {PaperDocument} from './paper-catalogue.ts';

// Visual baseline: 2025 LC Economics HL question paper, pp. 1–3, 13.
// https://cdn.simplestudy.io/assets/backend/uploads/exam_papers/lc-economics-2025-qp-qnxik.pdf
// Fixed visual components; no provider HTML, coordinates, or official crest.
export const economicsLayout={width:595.28,height:841.89,margin:56.5,bottom:760,bodySize:11.5,lineHeight:25.5} as const;
export function ownsEconomicsLayout(p:PaperDocument|undefined){return !!p&&p.cycle==='lc'&&p.subjectName.trim().toLowerCase()==='economics'&&p.level==='higher'&&p.year>=2025&&p.year<=2026&&/^english(?:-version)?$/i.test(p.language.trim());}
const {width,height,margin}=economicsLayout;
const w=width-2*margin;
function text(x:number,y:number,width:number,value:string,size:number,options:Partial<Pick<LayoutText,'font'|'align'|'bold'|'italic'>>={}):LayoutText{
 return {type:'text',x,y,width,height:size*1.25,text:value,size,font:'sans',...options};
}
export function economicsCover(scheme:boolean):PdfLayoutPage{
 const center=(y:number,value:string,size:number,bold=false)=>text(margin,y,w,value,size,{font:'serif',align:'center',bold});
 const blocks:PdfLayoutPage['blocks']=[
  {type:'figure',x:0,y:0,width,height,svg:'<svg xmlns="http://www.w3.org/2000/svg" width="595.28" height="841.89" viewBox="0 0 595.28 841.89"><rect width="595.28" height="841.89" fill="#f3a5bd"/><path d="M0 85 C320 85 570 220 570 420 S320 757 0 757 Z" fill="white"/><rect x="397" y="29" width="140" height="56" rx="13" fill="white"/><rect x="374" y="757" width="163" height="56" rx="13" fill="white"/></svg>'},
  text(397,50,140,'STUDYLC AI',10,{align:'center',bold:true}),
  center(183,'StudyLC Practice Examination',17),
  center(273,'Leaving Certificate AI Paper',21),
  center(308,'Economics',27,true),
  center(349,'Higher Level',21),
  center(389,scheme?'Marking Scheme':'2 hours 30 minutes',20),
  center(424,'400 marks',17)
 ];
 if(!scheme){
  blocks.push(text(65,532,140,'Practice candidate number',10,{bold:true}));
  for(let i=0;i<6;i++)blocks.push({type:'rect',x:217+i*32,y:521,width:27,height:27,weight:.6,gray:.5});
  blocks.push(text(65,600,140,'Name (optional)',10,{bold:true}),{type:'rect',x:211,y:586,width:224,height:38,weight:.6,gray:.5});
 }
 return {width,height,blocks};
}
export function economicsSectionBar(section:'A'|'B',y:number):PdfLayoutPage['blocks']{
 const a=section==='A';
 return [{type:'rect',x:margin,y,width:w,height:29,fill:.85,gray:0,weight:.7},
 text(margin+8,y+7,80,'Section '+section,14,{font:'serif',bold:true}),
 text(margin+88,y+7,w-180,a?'Short Response Questions':'Extended Response Questions',14,{font:'serif',bold:true,align:'center'}),
 text(width-margin-90,y+7,82,a?'100 Marks':'300 marks',14,{font:'serif',bold:true,align:'right'})];
}
export function economicsFooter(n:number,scheme:boolean):PdfLayoutPage['blocks']{
 return [text(margin,779,w/2,'Leaving Certificate AI Practice Examination',9,{italic:true}),
 text(margin,792,w/2,scheme?'Economics – Higher Level – Marking Scheme':'Economics – Higher Level',9,{italic:true}),
 text(width/2-30,779,60,String(n),10,{align:'center'})];
}
export function economicsQuestionIds(ids:readonly number[]){return ids.length===16&&ids.every((id,i)=>id===i+1);}
