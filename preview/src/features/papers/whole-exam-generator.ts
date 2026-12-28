import {languageReferences,technologyBooklet} from './lc-booklet.ts';
import {archivedSpec,examReferencePairs,officialExamCurriculumId} from './exam-generator.ts';
import {courseSpecUrl} from '../classes/course-catalogue.ts';
import {documentUrl,type PaperDocument} from './paper-catalogue.ts';
import {fetchArchivePdf} from './pdf-renderer.ts';
import {readLocalArchivePdf} from './local-paper-archive.ts';
import {browserLayoutIssues,readWholeExam,type WholeExam} from './whole-exam-layout.ts';
import {isRecord} from '../../data/legacy-snapshot.ts';

export type WholeExamSource={label:string;data:string};
/** The original PDFs are too large to send. Their text may still fit. */
export class ReferenceLimitError extends Error {}
export type WholeExamRequest={stage:'generate'|'review'|'repair';identity:string;sources:WholeExamSource[];draft?:string;issues?:string;repairMode?:'patch'|'semantic-patch';format?:'semantic-v1'|'one-shot-v1'|'one-shot-html-v2'|'one-shot-quality-v3'|'one-shot-balanced-v4'|'one-shot-compact-v5';template?:string;rendered?:{paper:string;scheme:string}};
export type WholeExamCall=(body:WholeExamRequest,signal:AbortSignal,onResult?:(result:unknown)=>Promise<void>)=>Promise<unknown>;
function base64(data:Uint8Array){
 let binary='';for(let i=0;i<data.length;i+=32768)binary+=String.fromCharCode(...data.subarray(i,i+32768));return btoa(binary);
}
export function decodeWholeReview(value:unknown){
 if(!isRecord(value)||typeof value.pass!=='boolean'||!Array.isArray(value.issues)||value.issues.length>20||!value.issues.every(i=>typeof i==='string'&&i.trim()&&i.length<=500))return;
 if(value.pass&&value.issues.length||!value.pass&&!value.issues.length)return;
 return {pass:value.pass,issues:value.issues as string[]};
}
/** Replace only specified existing subtrees, never execute a provider-supplied path.
 * A missing top-level field can be supplied; document pages cannot be deleted. */
export function applyExamRepair(draft:unknown,patch:unknown):unknown{
 if(!isRecord(draft)||!isRecord(patch)||!Array.isArray(patch.changes)||!patch.changes.length||patch.changes.length>60)throw Error('The AI did not return valid targeted examination corrections.');
 const copy:Record<string,unknown>=structuredClone(draft);
 const paths=new Set<string>();
 for(const change of patch.changes){
  if(!isRecord(change)||typeof change.path!=='string'||typeof change.valueJson!=='string'||change.valueJson.length>600_000)throw Error('Invalid examination correction.');
  const path=change.path;
  if(!/^(?:minutes|total|questions(?:\.\d+(?:\.(?:id|marks|parts)(?:\.\d+(?:\.(?:id|marks))?)?)?)?|sections(?:\.\d+(?:\.(?:choose|ids)(?:\.\d+)?)?)?|(?:paper|scheme)(?:\.\d+(?:\.(?:width|height|blocks)(?:\.\d+(?:\.(?:x|y|x2|y2|width|height|size|font|bold|italic|align|weight|gray|fill|text|type))?)?)?)?)$/.test(path))throw Error('Unsupported examination correction path.');
  if([...paths].some(p=>p===path||p.startsWith(path+'.')||path.startsWith(p+'.')))throw Error('Conflicting examination corrections.');
  paths.add(path);
  const keys=path.split('.');let parent:unknown=copy;
  for(const key of keys.slice(0,-1)){
   if(Array.isArray(parent)){const n=Number(key);if(!Number.isSafeInteger(n)||n<0||n>=parent.length)throw Error('Correction points outside existing document.');parent=parent[n];}
   else if(isRecord(parent)&&Object.hasOwn(parent,key))parent=parent[key];
   else throw Error('Correction parent does not exist.');
  }
  let value:unknown;try{value=JSON.parse(change.valueJson);}catch{throw Error('Invalid correction value JSON.');}
  const last=keys[keys.length-1]!;
  if(Array.isArray(parent)){const index=Number(last);if(!Number.isSafeInteger(index)||index<0||index>=parent.length)throw Error('Correction points outside existing document.');parent[index]=value;}
  else if(isRecord(parent))(parent as Record<string,unknown>)[last]=value;
  else throw Error('Invalid correction target.');
 }
 return copy;
}

export type WholeExamInputs={paper:PaperDocument;docs:readonly PaperDocument[];preferred?:string;folder?:ReadonlyMap<string,File>|null;loadCurriculum:(id:string,signal:AbortSignal)=>Promise<Uint8Array>;call:WholeExamCall;signal:AbortSignal;progress:(message:string)=>void};
export async function loadWholeExamSources(input:WholeExamInputs,referenceCount:1|2|3=2,extract?:(source:WholeExamSource)=>Promise<WholeExamSource>){
 // Compact booklets are decoded one PDF at a time, before the transport
 // limit. Each original is still checked by the archive reader.
 const decodedLimit=extract?96_000_000:12_000_000;
 const {paper,signal,progress}=input;
 if(/\b(aural|listening|practical|oral|performance|source paper|map|illustration)\b/i.test(paper.label))throw Error('This component requires specialist resources that cannot reliably be generated.');
 const language=extract&&paper.kind==='scheme'?languageReferences(input.docs,paper.subjectId):undefined;
 if(language&&(language.length!==2||language[0]?.id!==paper.id))throw Error('Two matching language schemes are required.');
 const pairs=language?[]:examReferencePairs(paper,input.docs,input.preferred,referenceCount===1||extract&&technologyBooklet(paper)?1:2)
  // Technology booklets send one pair: the server accepts exactly three sources.
  .slice(0,extract&&technologyBooklet(paper)?1:referenceCount);
 const sources:WholeExamSource[]=[];let totalBytes=0;
 async function add(label:string,data:Uint8Array){
  if(signal.aborted)throw Error('Generation cancelled.');
  totalBytes+=data.length;if(totalBytes>decodedLimit)throw new ReferenceLimitError('The reference PDFs exceed the combined limit. No partial examination was generated.');
  const source={label,data:base64(data)};
  sources.push(extract?await extract(source):source);
 }
 async function load(p:PaperDocument){
  try{return await fetchArchivePdf(documentUrl(p),signal);}
  catch(error){const local=input.folder?.get(p.id);if(!local||signal.aborted)throw error;return readLocalArchivePdf(local,12_000_000);}
 }
 // Reserve the entire official specification and both required pairs before
 // considering a third pair. Never silently omit the syllabus or a scheme.
 if(language){
  progress('Reading two official marking schemes for language practice…');
  for(const [i,d] of language.entries())await add(i?'Second marking scheme':'Primary marking scheme',await load(d));
  const spec=archivedSpec(paper);
  if(paper.subjectId==='arabic')await add('Official course specification',await input.loadCurriculum('lc-arabic',signal));
  else if(spec)await add('Official course specification',await fetchArchivePdf(courseSpecUrl(spec),signal));
  const identity=JSON.stringify({subject:paper.subjectName,cycle:paper.cycle,level:paper.level,referenceYears:language.map(d=>d.year),references:'language-schemes'});
  return {sources,identity};
 }
 progress('Loading the official course specification PDF…');
 const spec=archivedSpec(paper);
 let specBytes:Uint8Array;
 if(spec)specBytes=await fetchArchivePdf(courseSpecUrl(spec),signal);
 else{const id=officialExamCurriculumId(paper);if(!id)throw Error('No matching official course specification is available.');specBytes=await input.loadCurriculum(id,signal);}
 if(specBytes.length>=12_000_000)throw new ReferenceLimitError('The official course specification exceeds the combined reference limit.');
 const years:number[]=[];
 for(const [i,pair] of pairs.entries()){
  const label=['Primary','Second','Third'][i]!;
  progress('Loading original '+pair.paper.year+' examination and marking scheme PDFs…');
  // A third year is useful but optional under the provider's request limit.
  try{
   const paperBytes=await load(pair.paper),schemeBytes=await load(pair.scheme);
   if(totalBytes+paperBytes.length+schemeBytes.length+specBytes.length>decodedLimit){
    if(i===2)break;
    throw new ReferenceLimitError('The two reference pairs and official specification exceed the 12 MB combined limit.');
   }
   await add(label+' question paper',paperBytes);
   if(extract){
    const companion:Record<string,string>={technology:'paper-official-lc065alp039ev.pdf',biology:'paper-section-c-higher-level-ev.pdf','computer-science':'paper-section-c-higher-level-ev.pdf',geography:'paper-part-2-higher-level-ev.pdf',dcg:'paper-section-b-c-higher-level-ev.pdf',business:'paper-official-lc033alp041ev.pdf'};
    // Those are Leaving Certificate Higher Level booklets.
    const file=paper.cycle==='lc'&&paper.level==='higher'?companion[paper.subjectId]:undefined;
    if(file){
     const id='lc/'+paper.subjectId+'/'+pair.paper.year+'/'+file;
     const other=input.docs.find(d=>d.id===id&&d.kind==='paper'&&!d.generated&&d.language===paper.language&&d.level===paper.level);
     if(other){
      const bytes=await load(other);
      totalBytes+=bytes.length;
      if(totalBytes>decodedLimit)throw Error('Combined booklets exceed the local reading budget.');
      const supplement=await extract({label,data:base64(bytes)});
      sources[sources.length-1]!.data+='\n[Companion booklet]\n'+supplement.data;
     }else if(!i)throw Error('The required companion booklet is missing from this year.');
    }
   }
   await add(label+' marking scheme',schemeBytes);years.push(pair.paper.year);
  }catch(error){if(i===2&&!signal.aborted)break;throw error;}
 }
 await add('Official course specification',specBytes);
 const identity=JSON.stringify({subject:paper.subjectName,cycle:paper.cycle,level:paper.level,language:paper.language,year:paper.year,component:technologyBooklet(paper)?'Higher Level':paper.label,referenceYears:years,...(technologyBooklet(paper)?{references:"technology-2026"}:{})});
 return {sources,identity};
}
export async function generateWholeExam(input:WholeExamInputs):Promise<WholeExam>{
 const {signal,progress}=input,{sources,identity}=await loadWholeExamSources(input);
 const request=async(stage:WholeExamRequest['stage'],draft?:unknown,issues?:string)=>{
  if(signal.aborted)throw Error('Generation cancelled.');
  return input.call({stage,identity,sources,...(draft!==undefined?{draft:JSON.stringify(draft)}:{}),...(issues?{issues,repairMode:'patch' as const}:{})},signal);
 };
 progress('Creating the complete exam and marking scheme from the five original PDFs…');
 let draft:unknown=await request('generate');
 for(let attempt=0;attempt<2;attempt++){
  if(isRecord(draft)&&typeof draft.unsupported==='string'&&draft.unsupported.trim())throw Error('This exam format is unsupported: '+draft.unsupported.slice(0,500));
  const decoded=readWholeExam(draft),result=decoded.value;
  let issues:string[];
  if(!result)issues=decoded.issues;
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
  progress('Correcting '+issues.length+' specific examination issue'+(issues.length===1?'':'s')+' without regenerating the entire paper…');
  const base=result??draft;
  const correction=await request('repair',base,issues.join('\n').slice(0,4000));
  draft=applyExamRepair(base,correction);
 }

 throw Error('The examination did not pass verification.');
}
