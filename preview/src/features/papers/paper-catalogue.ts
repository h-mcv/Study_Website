export const archiveRoot='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
export const manifestUrl=archiveRoot+'manifest.json';
export type ExamCycle='lc'|'jc';
export type PaperDocument={id:string;cycle:ExamCycle;subjectId:string;subjectName:string;year:number;label:string;language:string;kind:'paper'|'scheme';level:'higher'|'ordinary'|'foundation'|'common'|'unknown';bytes:number;schemeFile?:string};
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
  const explicit=typeof item.markingSchemeFile==='string'?item.markingSchemeFile:typeof item.markingSchemeUrl==='string'&&item.markingSchemeUrl.startsWith(archiveRoot)?item.markingSchemeUrl.slice(archiveRoot.length):null;
  papers.push({id:item.file,cycle,subjectId:item.subjectId,subjectName:item.subjectName,year:item.year,label:item.label,language:item.language,kind,level,bytes:item.bytes,...(explicit&&validPath(explicit)?{schemeFile:explicit}:{})});
 }
 return {documents:papers.sort((a,b)=>a.subjectName.localeCompare(b.subjectName)||b.year-a.year||a.label.localeCompare(b.label)||a.id.localeCompare(b.id)),skipped};
}
function part(label:string){
 const text=label.toLowerCase();
 const paper=/\bpaper\s+(one|two|[12])\b/.exec(text)?.[1];
 if(paper)return 'paper-'+(paper==='one'||paper==='1'?'1':'2');
 const section=/\bsection\s+([a-c1-3](?:\s*&\s*[a-c1-3])?)\b/.exec(text)?.[1];
 if(section)return 'section-'+section.replace(/\s+/g,'');
 const portion=/\bpart\s+([12])\b/.exec(text)?.[1];
 if(portion)return 'part-'+portion;
 const practical=/\bpractical\s+test\s+day\s+(\d+)\b/.exec(text)?.[1];
 if(practical)return 'practical-'+practical;
 if(/\baural\b/.test(text))return 'aural';
 if(/\bsource paper\b/.test(text))return 'source';
 if(/\bmap\b/.test(text))return 'map';
 if(/\bcomposing\b/.test(text))return 'composing';
 if(/\bpicture\/illustration\b/.test(text))return 'illustration';
 return '';
}
function sameEdition(a:PaperDocument,b:PaperDocument){
 return a.cycle===b.cycle&&a.subjectId===b.subjectId&&a.year===b.year&&a.level===b.level&&a.language===b.language;
}
export function schemeCandidates(document:PaperDocument,catalogue:readonly PaperDocument[]){
 if(document.kind!=='paper'||document.level==='unknown')return [];
 const expected=part(document.label);
 return catalogue.filter(item=>item.kind==='scheme'&&sameEdition(document,item)&&(!part(item.label)||!expected||part(item.label)===expected||item.id===document.schemeFile))
 .sort((a,b)=>Number(b.id===document.schemeFile)-Number(a.id===document.schemeFile)||Number(part(b.label)===expected)-Number(part(a.label)===expected)||a.label.localeCompare(b.label)||a.id.localeCompare(b.id));
}
/** Only offer a one-click match when explicit archive metadata or a unique
 * same-edition, same-part label resolves it. Generic schemes for multi-part
 * papers stay selectable candidates rather than asserted exact matches. */
export function matchingScheme(document:PaperDocument,catalogue:readonly PaperDocument[]){
 const candidates=schemeCandidates(document,catalogue);
 if(document.schemeFile){
  const explicit=candidates.find(s=>s.id===document.schemeFile);
  if(explicit)return explicit;
 }
 const expected=part(document.label);
 const matching=candidates.filter(s=>part(s.label)===expected);
 if(matching.length!==1)return null;
 if(!expected&&catalogue.filter(item=>item.kind==='paper'&&sameEdition(document,item)).length!==1)return null;
 return matching[0]??null;
}
