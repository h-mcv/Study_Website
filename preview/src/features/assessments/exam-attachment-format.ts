export const examAttachmentAccept='.pdf,application/pdf,.heic,.heif,image/heic,image/heif,image/heic-sequence,image/heif-sequence,.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
export type ExamAttachmentKind='pdf'|'heic'|'jpeg'|'png'|'webp';
export function attachmentKind(header:Uint8Array,name='',mime=''):ExamAttachmentKind|null{
 const text=new TextDecoder('latin1').decode(header);
 if(text.includes('%PDF-'))return 'pdf';
 if(header[0]===255&&header[1]===216&&header[2]===255)return 'jpeg';
 if(header[0]===137&&text.slice(1,4)==='PNG')return 'png';
 if(text.startsWith('RIFF')&&text.slice(8,12)==='WEBP')return 'webp';
 if(text.slice(4,8)==='ftyp'&&/^(heic|heix|hevc|hevx|heim|heis|hevm|hevs|mif1|msf1)$/.test(text.slice(8,12)))return 'heic';
 const ext=name.split('.').pop()?.toLowerCase();
 const type=mime.toLowerCase();
 if(ext==='pdf'||type==='application/pdf')return 'pdf';
 if(ext==='heic'||ext==='heif'||/^image\/hei[cf](?:-sequence)?$/.test(type))return 'heic';
 if(ext==='jpg'||ext==='jpeg'||type==='image/jpeg')return 'jpeg';
 if(ext==='png'||type==='image/png')return 'png';
 if(ext==='webp'||type==='image/webp')return 'webp';
 return null;
}
export async function detectExamAttachment(file:File){return attachmentKind(new Uint8Array(await file.slice(0,1024).arrayBuffer()),file.name,file.type);}
export async function decodeExamImage(file:File,kind:Exclude<ExamAttachmentKind,'pdf'>):Promise<ImageBitmap>{
 const normalised=new Blob([file],{type:kind==='heic'?'image/heic':'image/'+kind});
 try{return await createImageBitmap(normalised);}catch{
  if(kind!=='heic')throw Error('This image could not be opened: '+file.name);
 }
 try{
  // Use the CSP-compatible decoder and keep the original photograph in the browser.
  const {heicTo}=await import('heic-to/csp');
  return await heicTo({blob:normalised,type:'bitmap'});
 }catch{throw Error('Could not decode '+file.name+'. The HEIC/HEIF file may be damaged or use an unsupported image variant.');}
}
