/** Dependency-free PDF assembly of already re-encoded RGB JPEG pages.
 * Image dimensions are kept proportional; no edges are cropped. */
export type ExamJpegPage={bytes:Uint8Array;width:number;height:number};
const enc=new TextEncoder();
export function buildExamPdf(pages:readonly ExamJpegPage[]):Uint8Array<ArrayBuffer>{
 if(!pages.length||pages.length>60)throw Error('Choose between one and 60 pages.');
 const chunks:Uint8Array[]=[],offsets:number[]=[0];let length=0;
 function add(value:string|Uint8Array){const b=typeof value==='string'?enc.encode(value):value;chunks.push(b);length+=b.length;}
 function object(id:number,body:string,stream?:Uint8Array){offsets[id]=length;add(id+' 0 obj\n'+body);if(stream){add('\nstream\n');add(stream);add('\nendstream');}add('\nendobj\n');}
 add('%PDF-1.4\n%');add(new Uint8Array([226,227,207,211,10]));
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 for(const [i,p] of pages.entries()){
  if(!Number.isInteger(p.width)||!Number.isInteger(p.height)||p.width<1||p.height<1||p.width>4000||p.height>4000||p.bytes.length<4||p.bytes[0]!==255||p.bytes[1]!==216)throw Error('Invalid JPEG page.');
  const id=3+i*3,w=p.width>=p.height?842:595,h=p.width>=p.height?595:842;
  const scale=Math.min(w/p.width,h/p.height),iw=(p.width*scale).toFixed(3),ih=(p.height*scale).toFixed(3),x=((w-p.width*scale)/2).toFixed(3),y=((h-p.height*scale)/2).toFixed(3);
  object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
  object(id+1,'<< /Type /XObject /Subtype /Image /Width '+p.width+' /Height '+p.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.bytes.length+' >>',p.bytes);
  const content=enc.encode('q '+iw+' 0 0 '+ih+' '+x+' '+y+' cm /Im0 Do Q\n');
  object(id+2,'<< /Length '+content.length+' >>',content);
 }
 const start=length;
 add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 if(length>32*1024*1024)throw Error('Combined PDF exceeds 32 MB. Split the exam into smaller documents.');
 const result=new Uint8Array(length);let offset=0;for(const b of chunks){result.set(b,offset);offset+=b.length;}return result;
}
