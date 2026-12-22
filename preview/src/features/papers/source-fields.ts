import type {DetectedPaperField} from './paper-field-geometry.ts';

// Keep source geometry bound to the exact in-memory PDF, never a filename,
// account row or imported draft. Empty lists are meaningful (essay prompts).
const byFile=new WeakMap<File,readonly DetectedPaperField[]>();
export function attachFields(file:File,fields:readonly DetectedPaperField[]){
 byFile.set(file,fields);
 return file;
}
export function fieldsForFile(file?:File){
 return file?byFile.get(file):undefined;
}
export async function sourceFields(id:string):Promise<DetectedPaperField[]>{
 const index:Record<string,number[][]>=(await import('./source-fields.json',{with:{type:'json'}})).default;
 const rows=index[id];
 if(!Array.isArray(rows))return [];
 return rows.map(row=>{
  const [page,check,x,y,right,bottom,lh,ind]=row as [number,number,number,number,number,number,number,number];
  return {page:'pdf-'+page,type:check?'checkbox':'text',x,y,w:right-x,h:bottom-y,...(lh?{lh}:{}),...(ind?{ind}:{})};
 });
}

// pdf-lib places content from the bottom left. The editor uses percentages
// from the top left. Relative line spacing and indentation do not change.
export function placeFields(fields:readonly DetectedPaperField[],sourcePage:number,targetPage:number,left:number,bottom:number,width:number,height:number){
 return fields.filter(field=>field.page==='pdf-'+sourcePage).map(field=>({
  ...field,page:'pdf-'+targetPage,x:(100*left+field.x*width)/595,y:(100*(842-bottom-height)+field.y*height)/842,
  w:field.w*width/595,h:field.h*height/842
 }));
}
