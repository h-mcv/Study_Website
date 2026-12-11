import { MAX_STUDY_AI_IMAGE_BASE64, type StudyAiImage } from '../../data/study-ai-json.ts';

export const MAX_MATHS_PHOTO_BYTES=8*1024*1024;
const formats=new Set(['image/jpeg','image/png','image/webp']);

/** Re-encode locally to remove metadata and fit the existing AI request limit.
 * No object URL, original filename, image metadata or storage write is sent.
 */
export async function compressMathsPhoto(file:File,maxBase64=MAX_STUDY_AI_IMAGE_BASE64):Promise<StudyAiImage>{
 if(!Number.isInteger(maxBase64)||maxBase64<20000||maxBase64>MAX_STUDY_AI_IMAGE_BASE64)throw Error('Unsupported image budget.');
 if(!formats.has(file.type)||file.size<=0||file.size>MAX_MATHS_PHOTO_BYTES)throw Error('Choose a JPEG, PNG or WebP image up to 8 MB.');
 let bitmap:ImageBitmap;
 try{bitmap=await createImageBitmap(file);}catch{throw Error('This image could not be opened. Try a different JPEG, PNG or WebP file.');}
 try{
  if(bitmap.width<1||bitmap.height<1||bitmap.width*bitmap.height>48_000_000)throw Error('Choose a smaller image.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Image processing is unavailable in this browser.');
  for(const edge of [1400,1100,850,650]){
   const scale=Math.min(1,edge/Math.max(bitmap.width,bitmap.height));
   canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   for(const quality of [.84,.72,.60,.48]){
    const encoded=canvas.toDataURL('image/jpeg',quality);
    if(!encoded.startsWith('data:image/jpeg;base64,'))continue;
    const data=encoded.slice('data:image/jpeg;base64,'.length);
    if(data.length<=maxBase64&&data.startsWith('/9j/'))return {mimeType:'image/jpeg',data};
   }
  }
  throw Error('This image is too complex to send. Crop it to the relevant question and try again.');
 }finally{bitmap.close();}
}
