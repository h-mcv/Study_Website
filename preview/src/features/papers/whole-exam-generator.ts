import {archivedSpec,examReferencePairs,officialExamCurriculumId} from './exam-generator.ts';
import {courseSpecUrl} from '../classes/course-catalogue.ts';
import {documentUrl,type PaperDocument} from './paper-catalogue.ts';
import {fetchArchivePdf} from './pdf-renderer.ts';
import {readLocalArchivePdf} from './local-paper-archive.ts';
import {browserLayoutIssues,decodeWholeExam,type WholeExam} from './whole-exam-layout.ts';
import {isRecord} from '../../data/legacy-snapshot.ts';

export type WholeExamSource={label:string;data:string};
export type WholeExamRequest={stage:'generate'|'review'|'repair';identity:string;sources:WholeExamSource[];draft?:string;issues?:string};
export type WholeExamCall=(body:WholeExamRequest,signal:AbortSignal)=>Promise<unknown>;
function base64(data:Uint8Array){
 let binary='';for(let i=0;i<data.length;i+=32768)binary+=String.fromCharCode(...data.subarray(i,i+32768));return btoa(binary);
}
export function decodeWholeReview(value:unknown){
 if(!isRecord(value)||typeof value.pass!=='boolean'||!Array.isArray(value.issues)||value.issues.length>20||!value.issues.every(i=>typeof i==='string'&&i.trim()&&i.length<=500))return;
 if(value.pass&&value.issues.length||!value.pass&&!value.issues.length)return;
 return {pass:value.pass,issues:value.issues as string[]};
}
export async function generateWholeExam(input:{paper:PaperDocument;docs:readonly PaperDocument[];preferred?:string;folder?:ReadonlyMap<string,File>|null;loadCurriculum:(id:string,signal:AbortSignal)=>Promise<Uint8Array>;call:WholeExamCall;signal:AbortSignal;progress:(message:string)=>void}):Promise<WholeExam>{
 const {paper,signal,progress}=input;
 if(/\b(aural|listening|practical|oral|performance|source paper|map|illustration)\b/i.test(paper.label))throw Error('This component requires specialist resources that cannot reliably be generated.');
 const pairs=examReferencePairs(paper,input.docs,input.preferred).slice(0,2);
 const sources:WholeExamSource[]=[];let totalBytes=0;
 function add(label:string,data:Uint8Array){
  if(signal.aborted)throw Error('Generation cancelled.');
  totalBytes+=data.length;if(totalBytes>12_000_000)throw Error('The five reference PDFs exceed the 12 MB combined limit. No partial examination was generated.');
  sources.push({label,data:base64(data)});
 }
 async function load(p:PaperDocument){
  try{return await fetchArchivePdf(documentUrl(p),signal);}
  catch(error){const local=input.folder?.get(p.id);if(!local||signal.aborted)throw error;return readLocalArchivePdf(local,12_000_000);}
 }
 for(const [i,pair] of pairs.entries()){
  progress('Loading original '+pair.paper.year+' examination and marking scheme PDFs…');
  const label=i===0?'Primary':'Second';add(label+' question paper',await load(pair.paper));add(label+' marking scheme',await load(pair.scheme));
 }
 progress('Loading the official course specification PDF…');
 const spec=archivedSpec(paper);
 if(spec)add('Official course specification',await fetchArchivePdf(courseSpecUrl(spec),signal));
 else{const id=officialExamCurriculumId(paper);if(!id)throw Error('No matching official course specification is available.');add('Official course specification',await input.loadCurriculum(id,signal));}
 const identity=JSON.stringify({subject:paper.subjectName,cycle:paper.cycle,level:paper.level,language:paper.language,year:paper.year,component:paper.label});
 const request=async(stage:WholeExamRequest['stage'],draft?:unknown,issues?:string)=>{
  if(signal.aborted)throw Error('Generation cancelled.');
  return input.call({stage,identity,sources,...(draft!==undefined?{draft:JSON.stringify(draft)}:{}),...(issues?{issues}:{})},signal);
 };
 progress('Creating the complete exam and marking scheme from the five original PDFs…');
 let draft:unknown=await request('generate');
 for(let attempt=0;attempt<2;attempt++){
  if(isRecord(draft)&&typeof draft.unsupported==='string'&&draft.unsupported.trim())throw Error('This exam format is unsupported: '+draft.unsupported.slice(0,500));
  const result=decodeWholeExam(draft);
  let issues:string[];
  if(!result)issues=['The returned JSON fails the document contract: supply both complete page arrays, valid page and block coordinates, supported block types, all question and part identifiers, and exactly matching question, section and exam totals. Do not delete questions or solutions.'];
  else{
   progress('Checking both document layouts against actual browser font measurements…');
   issues=browserLayoutIssues(result);
   if(!issues.length){
    progress('Independently reviewing the complete examination, solutions and layouts…');
    const review=decodeWholeReview(await request('review',result));
    if(!review)throw Error('The AI could not verify the completed examination. No partial paper was saved.');
    if(review.pass)return result;
    issues=review.issues;
   }
  }
  if(attempt===1)throw Error('The revised examination did not pass review: '+issues.join('; ').slice(0,400));
  if(!isRecord(draft)||JSON.stringify(draft).length>600_000)throw Error('The AI returned an unusable examination draft.');
  progress('Correcting the issues found in the complete examination…');
  draft=await request('repair',result??draft,issues.join('\n').slice(0,4000));
 }

 throw Error('The examination did not pass verification.');
}
