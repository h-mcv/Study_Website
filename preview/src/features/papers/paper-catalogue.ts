export const archiveRoot='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
export const manifestUrl=archiveRoot+'manifest.json';
export type ExamCycle='lc'|'jc';
export type PaperDocument={id:string;cycle:ExamCycle;subjectId:string;subjectName:string;year:number;label:string;language:string;kind:'paper'|'scheme';level:'higher'|'ordinary'|'foundation'|'common'|'unknown';bytes:number};
const record=(value:unknown):value is Record<string,unknown>=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
const bounded=(value:unknown,max:number):value is string=>typeof value==='string'&&value.trim().length>0&&value.length<=max&&!Array.from(value).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
const validPath=(file:string)=>/^(lc|jc)\/[a-z0-9-]+\/\d{4}\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.pdf$/i.test(file)&&file.split('/').every(part=>part!=='.'&&part!=='..');
export function documentUrl(document:PaperDocument){
 if(!validPath(document.id))throw Error('Invalid archive path.');
 return archiveRoot+document.id;
}
export function readPaperCatalogue(raw:unknown,cycle:ExamCycle){
 if(!Array.isArray(raw)||raw.length>20000)throw Error('The exam archive manifest is unavailable or too large.');
 const papers:PaperDocument[]=[],seen=new Set<string>();
 let skipped=0;
 for(const item of raw){
  if(!record(item)){skipped++;continue;}
  if(item.level!==cycle){if(item.level!=='lc'&&item.level!=='jc')skipped++;continue;}
  if(!bounded(item.subjectId,100)||!/^[a-z0-9-]+$/.test(item.subjectId)||!bounded(item.subjectName,200)||!bounded(item.label,240)||!bounded(item.language,80)||
    typeof item.year!=='number'||!Number.isInteger(item.year)||item.year<1900||item.year>2100||typeof item.bytes!=='number'||!Number.isSafeInteger(item.bytes)||item.bytes<=0||
    !bounded(item.file,600)||!validPath(item.file)||!item.file.startsWith(cycle+'/'+item.subjectId+'/'+item.year+'/')||seen.has(item.file)){skipped++;continue;}
  seen.add(item.file);
  const label=item.label.toLowerCase();
  const level=label.includes('higher level')?'higher':label.includes('ordinary level')?'ordinary':label.includes('foundation level')?'foundation':label.includes('common level')?'common':'unknown';
  const kind=/marking.?scheme/i.test(item.label)||/marking.?scheme/i.test(item.file)?'scheme':'paper';
  papers.push({id:item.file,cycle,subjectId:item.subjectId,subjectName:item.subjectName,year:item.year,label:item.label,language:item.language,kind,level,bytes:item.bytes});
 }
 return {documents:papers.sort((a,b)=>a.subjectName.localeCompare(b.subjectName)||b.year-a.year||a.label.localeCompare(b.label)||a.id.localeCompare(b.id)),skipped};
}
export function schemeCandidates(document:PaperDocument,catalogue:readonly PaperDocument[]){
 if(document.kind!=='paper'||document.level==='unknown')return [];
 return catalogue.filter(item=>item.kind==='scheme'&&item.cycle===document.cycle&&item.subjectId===document.subjectId&&item.year===document.year&&item.level===document.level&&item.language===document.language);
}
