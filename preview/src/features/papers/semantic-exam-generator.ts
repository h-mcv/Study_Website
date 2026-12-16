import {isRecord} from '../../data/legacy-snapshot.ts';
import {loadWholeExamSources,decodeWholeReview,type WholeExamInputs,type WholeExamRequest,type WholeExamSource} from './whole-exam-generator.ts';
import {composeInBrowser,readSemanticExam,semanticTemplate,templateMatches,type SemanticExam} from './semantic-exam.ts';
import {readWholeExam,browserLayoutIssues} from './whole-exam-layout.ts';
import {renderWholeExamPair} from './whole-exam-pdf.ts';
import {openPdfData} from './pdf-renderer.ts';

const prefix='studylc:semantic-exam:v1:',ttl=7*24*60*60*1000;
const maxDraft=600_000;
async function digest(text:string){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
function get(key:string):unknown{
 try{
  const value=localStorage.getItem(key);if(!value)return;
  const row=JSON.parse(value);
  if(!isRecord(row)||typeof row.at!=='number'||Date.now()-row.at>ttl){localStorage.removeItem(key);return;}
  return row.value;
 }catch{return;}
}
function put(key:string,value:unknown){try{const data=JSON.stringify({at:Date.now(),value});if(data.length<=maxDraft+20000)localStorage.setItem(key,data);}catch{/* Storage may be unavailable; this does not change validation. */}}
function remove(key:string){try{localStorage.removeItem(key);}catch{/* Storage is optional. */}}
async function scopePrefix(scope:string,paperId:string){return prefix+await digest(scope+'\n'+paperId)+':';}
export async function discardSemanticDraft(scope:string,paperId:string){
 const base=await scopePrefix(scope,paperId);
 try{const keys:string[]=[];for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith(base)&&key.endsWith(':run'))keys.push(key);}keys.forEach(remove);}catch{/* Storage is optional. */}
}
type Run={draft:unknown;repairs:number;issues?:string[];approval?:string};
function readRun(value:unknown):Run|undefined{
 if(!isRecord(value)||!isRecord(value.draft)||!Number.isInteger(value.repairs)||typeof value.repairs!=='number'||value.repairs<0||value.repairs>1)return;
 if(value.issues!==undefined&&(!Array.isArray(value.issues)||!value.issues.length||value.issues.length>40||!value.issues.every(i=>typeof i==='string'&&i.length<=1000)))return;
 if(value.approval!==undefined&&(typeof value.approval!=='string'||!/^[a-f0-9]{64}$/.test(value.approval)))return;
 return {draft:value.draft,repairs:value.repairs,...(Array.isArray(value.issues)?{issues:value.issues as string[]}:{}),...(typeof value.approval==='string'?{approval:value.approval}:{})};
}
/** Restricted replacement paths. Never execute arbitrary JSON paths. */
export function applySemanticRepair(draft:unknown,patch:unknown):unknown{
 if(!isRecord(draft)||!isRecord(patch)||!Array.isArray(patch.changes)||!patch.changes.length||patch.changes.length>60||JSON.stringify(patch).length>maxDraft)throw Error('The model returned an invalid targeted correction.');
 const copy:Record<string,unknown>=structuredClone(draft),used=new Set<string>();
 const permitted=/^(?:minutes|total|title|instructions|markingInstructions|style(?:\.(?:font|size|margin|answerStyle|sectionBreak|questionBreak|paperMarks|instructionsPage))?|sections(?:\.\d+(?:\.(?:heading|instructions|choose|adjustment)(?:\.(?:maximum|rule|evidence))?|\.questions(?:\.\d+(?:\.(?:id|heading|stimulus|figure)|\.parts(?:\.\d+(?:\.(?:id|marks|prompt|answer|notes|space|choice|figure|solutionFigure)|\.criteria(?:\.\d+(?:\.(?:marks|description|bands))?)?)?)?)?)?)?)?)$/;
 for(const change of patch.changes){
  if(!isRecord(change)||typeof change.path!=='string'||!permitted.test(change.path)||typeof change.valueJson!=='string')throw Error('Unsupported examination correction path.');
  const path=change.path;if([...used].some(p=>p===path||p.startsWith(path+'.')||path.startsWith(p+'.')))throw Error('Overlapping examination correction paths.');used.add(path);
  const keys=path.split('.');let parent:unknown=copy;
  for(const key of keys.slice(0,-1)){
   if(Array.isArray(parent)){const n=Number(key);if(!Number.isSafeInteger(n)||n<0||n>=parent.length)throw Error('Correction points outside existing document.');parent=parent[n];}
   else if(isRecord(parent)&&Object.hasOwn(parent,key))parent=parent[key];
   else throw Error('Correction parent does not exist.');
  }
  let value:unknown;try{value=JSON.parse(change.valueJson);}catch{throw Error('Invalid examination correction value.');}
  const last=keys[keys.length-1]!;
  if(Array.isArray(parent)){const n=Number(last);if(!Number.isSafeInteger(n)||n<0||n>=parent.length)throw Error('Correction points outside existing document.');parent[n]=value;}
  else if(isRecord(parent))(parent as Record<string,unknown>)[last]=value;
  else throw Error('Invalid examination correction target.');
 }
 return copy;
}
function encode(data:Uint8Array){
 let binary='';for(let i=0;i<data.length;i+=32768)binary+=String.fromCharCode(...data.subarray(i,i+32768));return btoa(binary);
}
const normalize=(text:string)=>text.normalize('NFKC').replace(/\u00ad/g,'').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/\s+/g,' ').trim().toLowerCase();
async function verifyAdjustmentEvidence(exam:SemanticExam,sources:WholeExamSource[],signal:AbortSignal){
 if(!exam.sections.some(s=>s.adjustment))return [];
 const source=sources.find(s=>s.label==='Primary marking scheme');if(!source)throw Error('The primary marking scheme is unavailable.');
 const pdf=await openPdfData(Uint8Array.from(atob(source.data),c=>c.charCodeAt(0)),signal);
 let text='';
 try{
  if(pdf.numPages>180)throw Error('The official marking scheme is too long to check special scoring rules.');
  for(let i=1;i<=pdf.numPages;i++){
   if(signal.aborted)throw Error('Generation cancelled.');
   const page=await pdf.getPage(i);
   try{const content=await page.getTextContent();text+=' '+content.items.map(x=>isRecord(x)&&typeof x.str==='string'?x.str:'').join(' ');}
   finally{page.cleanup();}
  }
 }finally{await pdf.destroy().catch(()=>{});}
 const canonical=normalize(text);
 return exam.sections.flatMap((s,i)=>s.adjustment&&(normalize(s.adjustment.evidence).length<20||!canonical.includes(normalize(s.adjustment.evidence)))?['sections.'+i+'.adjustment: the claimed scoring-rule quotation is not present verbatim in the primary official marking scheme; do not invent an adjustment.']:[]);
}
export async function checkRenderedPdf(blob:Blob,expectedPages:number,signal:AbortSignal){
 const pdf=await openPdfData(new Uint8Array(await blob.arrayBuffer()),signal);
 try{
  if(pdf.numPages!==expectedPages)throw Error('Rendered PDF page count does not match the composed exam.');
  for(let n=1;n<=pdf.numPages;n++){
   if(signal.aborted)throw Error('Generation cancelled.');
   const page=await pdf.getPage(n);try{const v=page.getViewport({scale:1});if(!Number.isFinite(v.width)||!Number.isFinite(v.height)||v.width<=0||v.height<=0)throw Error('Invalid rendered page dimensions.');await page.getTextContent();}finally{page.cleanup();}
  }
 }finally{await pdf.destroy().catch(()=>{});}
}
export async function generateSemanticWholeExam(input:WholeExamInputs&{scope:string;verifyPdf?:typeof checkRenderedPdf}){
 const {signal,progress}=input,{identity,sources}=await loadWholeExamSources(input);
 const hashes=await Promise.all(sources.map(s=>digest(s.label+'\n'+s.data)));
 const base=await scopePrefix(input.scope,input.paper.id)+await digest(identity+'\n'+hashes.join('\n'));
 const runKey=base+':run',templateKey=base+':template';
 const template=get(templateKey);
 const complete=()=>remove(runKey);
 const request=(stage:WholeExamRequest['stage'],draft?:unknown,issues?:string[],rendered?:WholeExamRequest['rendered'])=>{
  if(signal.aborted)throw Error('Generation cancelled.');
  return input.call({stage,identity,sources,format:'semantic-v1',...(template!==undefined?{template:JSON.stringify(template)}:{}),...(draft!==undefined?{draft:JSON.stringify(draft)}:{}),...(issues?{issues:issues.join('\n').slice(0,4000),repairMode:'semantic-patch' as const}:{}),...(rendered?{rendered}:{})},signal);
 };
 let state=readRun(get(runKey));
 if(!state){
  progress(template!==undefined?'Writing a new complete exam using the verified reference structure…':'Writing the full exam and marking scheme from the original PDFs…');
  const draft=await request('generate');
  if(!isRecord(draft)||JSON.stringify(draft).length>maxDraft)throw Error('The AI returned an unusable exam document.');
  if(typeof draft.unsupported==='string'&&draft.unsupported.trim())throw Error('This exam component is not supported: '+draft.unsupported.slice(0,400));
  state={draft,repairs:0};put(runKey,state);
 }else progress('Resuming the previously generated examination…');
 for(;;){
  if(signal.aborted)throw Error('Generation cancelled.');
  if(state.issues){
   if(state.repairs>=1){complete();throw Error('The examination still failed verification: '+state.issues.join('; ').slice(0,500));}
   progress('Correcting '+state.issues.length+' specific content or structure issues…');
   const patch=await request('repair',state.draft,state.issues);
   try{state={draft:applySemanticRepair(state.draft,patch),repairs:state.repairs+1};}
   catch(error){complete();throw error;}
   put(runKey,state);
  }
  const decoded=readSemanticExam(state.draft),exam=decoded.value;
  let issues=decoded.issues;
  if(exam){
   if(template!==undefined&&!templateMatches(exam,template))issues=['document: structure differs from the accepted reference template. Preserve its duration, titles, instructions, choices, part IDs, marks, figure types and layout settings exactly. Change only new question content, data, answers and criteria.'];
   else issues=await verifyAdjustmentEvidence(exam,sources,signal);
  }
  if(issues.length||!exam){state={draft:state.draft,repairs:state.repairs,issues:issues.length?issues:['document: incomplete semantic examination']};put(runKey,state);continue;}
  progress('Composing both documents from the shared question and marking ledger…');
  const layout=composeInBrowser(exam),validated=readWholeExam(layout);
  if(!validated.value)throw Error('Local document composition failed: '+validated.issues.join('; ').slice(0,500));
  const preflight=browserLayoutIssues(validated.value);
  if(preflight.length)throw Error('Local document layout failed: '+preflight.join('; ').slice(0,500));
  const pair=await renderWholeExamPair(validated.value,signal),verify=input.verifyPdf??checkRenderedPdf;
  await verify(pair.paperPdf,layout.paper.length,signal);
  await verify(pair.schemePdf,layout.scheme.length,signal);
  const rendered={paper:encode(new Uint8Array(await pair.paperPdf.arrayBuffer())),scheme:encode(new Uint8Array(await pair.schemePdf.arrayBuffer()))};
  const totalEncoded=sources.reduce((sum,s)=>sum+s.data.length,0)+rendered.paper.length+rendered.scheme.length;
  if(totalEncoded>19_000_000)throw Error('The reference and generated PDF pair is too large for full-document verification. No unverified paper was published.');
  const approval=await digest(JSON.stringify(exam)+'\n'+await digest(rendered.paper)+'\n'+await digest(rendered.scheme));
  if(state.approval!==approval){
   progress('Independently checking the actual rendered question paper and marking scheme against the originals…');
   const review=decodeWholeReview(await request('review',exam,undefined,rendered));
   if(!review)throw Error('The reviewer returned an invalid result; the draft is retained for retry.');
   if(!review.pass){state={draft:exam,repairs:state.repairs,issues:review.issues};put(runKey,state);continue;}
   state={draft:exam,repairs:state.repairs,approval};put(runKey,state);
  }
  put(templateKey,semanticTemplate(exam));
  return {exam:validated.value,...pair,complete};
 }
}
