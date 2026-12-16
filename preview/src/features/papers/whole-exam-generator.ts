import {isRecord} from '../../data/legacy-snapshot.ts';
import {examReferencePairs,archivedSpec,officialExamCurriculumId} from './exam-generator.ts';
import {documentUrl,type PaperDocument} from './paper-catalogue.ts';
import {courseSpecUrl} from '../classes/course-catalogue.ts';
import {fetchArchivePdf} from './pdf-renderer.ts';
import {decodeWholeExam,renderWholeExamPdf,type WholeExam} from './whole-exam-layout.ts';
export type ExamAttachment={role:'reference-paper'|'reference-scheme'|'specification'|'draft-paper'|'draft-scheme';label:string;data:string};
export type DocumentExamRequest={phase:'generate'|'audit'|'repair';exam:{cycle:string;level:string;subject:string;component:string;language:string;year:number};files:ExamAttachment[];candidate?:WholeExam;issues?:string};
export type DocumentExamCall=(body:DocumentExamRequest,signal:AbortSignal)=>Promise<unknown>;
const MAX_ENCODED=15_500_000;
async function attachment(role:ExamAttachment['role'],label:string,bytes:Uint8Array):Promise<ExamAttachment>{
 if(bytes.length<5||String.fromCharCode(...bytes.slice(0,5))!=='%PDF-'||Math.ceil(bytes.length/3)*4>MAX_ENCODED)throw Error('An examination source is not a valid or supported PDF.');
 let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
 return {role,label:label.slice(0,160),data:btoa(binary)};
}
function ensureSize(files:readonly ExamAttachment[]){if(files.reduce((sum,f)=>sum+f.data.length,0)>MAX_ENCODED)throw Error('The combined original PDF sources exceed the current document generation size limit.');}
export function decodeDocumentAudit(v:unknown):{pass:boolean;issues:string[]}|undefined{
 if(!isRecord(v)||typeof v.pass!=='boolean'||!Array.isArray(v.issues)||v.issues.length>12||!v.issues.every(s=>typeof s==='string'&&s.trim()&&s.length<=330)||v.pass!==(v.issues.length===0))return;
 return {pass:v.pass,issues:v.issues as string[]};
}
export async function generateWholeExam(input:{paper:PaperDocument;docs:readonly PaperDocument[];preferred?:string;folder?:ReadonlyMap<string,File>|null;call:DocumentExamCall;loadCurriculum:(id:string,signal:AbortSignal)=>Promise<Uint8Array>;signal:AbortSignal;progress:(message:string)=>void}):Promise<{paperPdf:Blob;schemePdf:Blob}>{
 const {paper,signal,progress}=input;
 if(/\b(aural|listening|practical|oral|performance|source paper|map|illustration)\b/i.test(paper.label)||paper.level==='unknown')throw Error('This component requires external examination materials and is not supported by the written generator.');
 const exam={cycle:paper.cycle,level:paper.level,subject:paper.subjectName,component:paper.label,language:paper.language,year:paper.year};
 const files:ExamAttachment[]=[];
 const current=()=>{if(signal.aborted)throw Error('Generation cancelled.');};
 async function load(doc:PaperDocument){
  current();
  try{return await fetchArchivePdf(documentUrl(doc),signal);}
  catch(error){current();const local=input.folder?.get(doc.id);if(!local||local.size>12*1024*1024)throw error;return new Uint8Array(await local.arrayBuffer());}
 }
 for(const pair of examReferencePairs(paper,input.docs,input.preferred).slice(0,2)){
  progress('Loading original '+pair.paper.year+' examination and marking scheme…');
  files.push(await attachment('reference-paper',String(pair.paper.year)+' '+pair.paper.label,await load(pair.paper)));
  files.push(await attachment('reference-scheme',String(pair.scheme.year)+' '+pair.scheme.label,await load(pair.scheme)));ensureSize(files);
 }
 progress('Loading original course specification…');
 const spec=archivedSpec(paper);
 if(spec)files.push(await attachment('specification',spec.file,await fetchArchivePdf(courseSpecUrl(spec),signal)));
 else{const id=officialExamCurriculumId(paper);if(!id)throw Error('No matching official course specification is available.');files.push(await attachment('specification',id,await input.loadCurriculum(id,signal)));}
 ensureSize(files);current();
 let calls=0;
 const ask=async(body:DocumentExamRequest,stage:string)=>{current();progress(stage+' · AI request '+(++calls));const result=await input.call(body,signal);current();return result;};
 const raw=await ask({phase:'generate',exam,files},'Creating complete question paper and marking scheme…');
 let candidate=decodeWholeExam(raw);
 if(!candidate)throw Error('The AI returned an invalid or incomplete document layout. No paper was saved.');
 for(let attempt=0;attempt<2;attempt++){
  current();
  let paperPdf:Blob,schemePdf:Blob;
  try{progress('Rendering subject-specific PDF layouts…');paperPdf=renderWholeExamPdf(candidate.paper,false);schemePdf=renderWholeExamPdf(candidate.scheme,true);}
  catch(error){
   if(attempt===1)throw error;
   const issues=error instanceof Error?error.message:'Layout failed rendering.';
   candidate=decodeWholeExam(await ask({phase:'repair',exam,files,candidate,issues},'Repairing document layout…'));
   if(!candidate)throw Error('The corrected layout did not pass validation.');
   continue;
  }
  const auditFiles=[...files,await attachment('draft-paper','Generated question paper',new Uint8Array(await paperPdf.arrayBuffer())),await attachment('draft-scheme','Generated marking scheme',new Uint8Array(await schemePdf.arrayBuffer()))];
  ensureSize(auditFiles);
  const review=decodeDocumentAudit(await ask({phase:'audit',exam,files:auditFiles},'Independently checking both rendered PDFs against the official references…'));
  if(!review)throw Error('The AI returned an invalid audit. No paper was saved.');
  if(review.pass)return {paperPdf,schemePdf};
  if(attempt===1)throw Error('The completed examination did not pass the audit: '+review.issues.join('; '));
  candidate=decodeWholeExam(await ask({phase:'repair',exam,files,candidate,issues:review.issues.join('\n')},'Correcting specific examination and marking issues…'));
  if(!candidate)throw Error('The corrected documents did not pass layout validation.');
 }
 throw Error('Document generation did not complete.');
}
