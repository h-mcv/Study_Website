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
