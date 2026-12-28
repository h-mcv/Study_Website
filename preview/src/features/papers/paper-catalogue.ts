export const archiveRoot='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
export const manifestUrl=archiveRoot+'manifest.json';
export type ExamCycle='lc'|'jc';
export type PaperDocument={id:string;cycle:ExamCycle;subjectId:string;subjectName:string;year:number;label:string;language:string;kind:'paper'|'scheme';level:'higher'|'ordinary'|'foundation'|'common'|'unknown';bytes:number;schemeFile?:string;generated?:boolean};
const record=(value:unknown):value is Record<string,unknown>=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
const bounded=(value:unknown,max:number):value is string=>typeof value==='string'&&value.trim().length>0&&value.length<=max&&!Array.from(value).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
const validPath=(file:string)=>/^(lc|jc)\/[a-z0-9-]+\/\d{4}\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.pdf$/i.test(file)&&file.split('/').every(part=>part!=='.'&&part!=='..');
export function validPaperIdentity(document:PaperDocument){return validPath(document.id)&&document.id.startsWith(document.cycle+'/'+document.subjectId+'/'+document.year+'/');}
export function documentUrl(document:PaperDocument){
 if(document.generated)throw Error('Generated PDFs are stored privately, not in the official archive.');
 if(!validPath(document.id))throw Error('Invalid archive path.');
 return archiveRoot+document.id;
}
// The archive gives these editions only a level, or the wrong component. Each
// label is taken from the file's own cover, so the two booklets of a subject
// can be told apart.
const coverLabels:Record<string,string>={
 'lc/english/2026/paper-official-lc002alp200ev.pdf':'Paper Two / Higher Level',
 'lc/english/2026/paper-official-lc002glp200ev.pdf':'Paper Two / Ordinary Level',
 'lc/geography/2026/paper-official-lc005glp042ev.pdf':'Part 1 / Ordinary Level',
 'lc/geography/2026/paper-official-lc005glp043ev.pdf':'Part 2 / Ordinary Level',
 'lc/geography/2026/paper-official-lc005clp003ev.pdf':'Map / Common Level',
 'lc/french/2026/paper-official-lc010glpa00bv.pdf':'Aural Paper / Ordinary Level',
 'lc/computer-science/2026/paper-official-lc219glp040ev.pdf':'Section C / Ordinary Level',
 'lc/technology/2026/paper-official-lc065alp014ev.pdf':'Section A / Higher Level',
 'lc/technology/2026/paper-official-lc065glp014ev.pdf':'Section A / Ordinary Level',
 'lc/technology/2026/paper-official-lc065alp039ev.pdf':'Sections B & C / Higher Level',
 'lc/technology/2026/paper-official-lc065glp039ev.pdf':'Sections B & C / Ordinary Level',
 'lc/business/2026/paper-official-lc033alp041ev.pdf':'Sections 2 & 3 / Higher Level',
 'lc/business/2026/paper-official-lc033glp032ev.pdf':'Section 1 / Ordinary Level',
 'lc/business/2026/paper-official-lc033glp033ev.pdf':'Sections 2 & 3 / Ordinary Level',
 // The whole Foundation examination, not a first paper.
 'lc/irish/2026/paper-paper-one-foundation-level-iv.pdf':'Foundation Level'
};
/** The archive files some schemes under a second slug. Browsing shows one
 * subject; document IDs and scheme matching keep the archive's slug. */
const secondSlugs:Record<string,string>={'mandarin-chinese':'mandarin','history--early-modern':'history-early-modern'};
export const browseSubjectId=(subjectId:string)=>secondSlugs[subjectId]??subjectId;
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
  const schemeFile=kind==='paper'&&explicit&&validPath(explicit)&&explicit.startsWith(cycle+'/'+item.subjectId+'/'+item.year+'/')&&explicit!==item.file?explicit:null;
  const displayLabel=coverLabels[item.file]??item.label;
  papers.push({id:item.file,cycle,subjectId:item.subjectId,subjectName:item.subjectName,year:item.year,label:displayLabel,language:item.language,kind,level,bytes:item.bytes,...(schemeFile?{schemeFile}:{})});
 }
 // Later uploads spell some subjects differently ("Home Economics S & S"). One
 // subject keeps one name: the spelling most of its documents already use.
 const spellings=new Map<string,Map<string,number>>();
 for(const paper of papers){const counts=spellings.get(paper.subjectId)??new Map<string,number>();counts.set(paper.subjectName,(counts.get(paper.subjectName)??0)+1);spellings.set(paper.subjectId,counts);}
 // Business has long shown as "Business Studies", so it keeps that.
 for(const paper of papers)paper.subjectName=paper.subjectId==='business'&&spellings.get('business')!.has('Business Studies')?'Business Studies'
  :[...spellings.get(paper.subjectId)!].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]![0];
 return {documents:papers.sort((a,b)=>a.subjectName.localeCompare(b.subjectName)||b.year-a.year||a.label.localeCompare(b.label)||a.id.localeCompare(b.id)),skipped};
}
// The archive uses both "Paper One" and "Paper 1", as well as shared,
// unnumbered schemes. Never treat a known different paper as a match.
function component(label:string):string|null {
 const value=label.toLowerCase();
 const paper=/\bpaper\s+(one|two|three|[123])\b/.exec(value)?.[1];
 if(paper)return 'paper-'+(({one:'1',two:'2',three:'3'} as Record<string,string>)[paper]??paper);
 const part=/\bpart\s+([123])\b/.exec(value)?.[1];
 if(part)return 'part-'+part;
 const section=/\bsection\s+([a-c1-3](?:\s*&\s*[a-c])?)(?![a-z0-9])/i.exec(value)?.[1];
 if(section)return 'section-'+section.replaceAll(' ','');
 if(/\baural\b/.test(value))return 'aural';
 const day=/\bpractical\s+test\s+day\s+([123])\b/.exec(value)?.[1];
 if(day)return 'practical-'+day;
 if(/\bsource\s+paper\b/.test(value))return 'source';
 if(/\bmap\b/.test(value))return 'map';
 if(/\bcomposing\b/.test(value))return 'composing';
 if(/\bpicture\/illustration\b/.test(value))return 'illustration';
 return null;
}
const wholeSubjectScheme=/\/sec-marking-schemes\/[A-Z]{2}\d{3}[A-Z]{3}000[A-Z]{2}\.pdf$/i;
export type SchemeMatch={document:PaperDocument;part:'same-component'|'unnumbered'|'unconfirmed-component';sameLanguage:boolean;specialCode:boolean;explicit:boolean};
export function schemeMatches(document:PaperDocument,catalogue:readonly PaperDocument[]):SchemeMatch[]{
 if(document.kind!=='paper'||document.level==='unknown')return [];
 if(document.generated)return catalogue.filter(item=>item.generated&&item.kind==='scheme'&&item.id===document.schemeFile).map(item=>({document:item,part:'same-component',sameLanguage:true,specialCode:false,explicit:true}));
 const part=component(document.label);
 const matches:SchemeMatch[]=[];
 for(const item of catalogue){
  if(item.generated||item.kind!=='scheme'||item.cycle!==document.cycle||item.subjectId!==document.subjectId||item.year!==document.year||item.level!==document.level)continue;
  const schemePart=component(item.label);
  if(part&&schemePart&&part!==schemePart)continue;
  matches.push({document:item,part:schemePart?(part?'same-component':'unconfirmed-component'):'unnumbered',sameLanguage:item.language===document.language,explicit:item.id===document.schemeFile,specialCode:/\bsec code\s+(?!000\b)\d+\b/i.test(item.label)});
 }
 // Preserve the original language preference, but allow another edition
 // when the catalogue has no compatible scheme in the paper's language.
 const preferred=matches.some(m=>m.sameLanguage)?matches.filter(m=>m.sameLanguage):matches;
 const rank=(m:SchemeMatch)=>m.part==='same-component'?0:m.part==='unnumbered'?1:2;
 return preferred.sort((a,b)=>Number(b.explicit)-Number(a.explicit)||rank(a)-rank(b)||Number(a.specialCode)-Number(b.specialCode)||a.document.label.localeCompare(b.document.label)||a.document.id.localeCompare(b.document.id));
}
export function schemeCandidates(document:PaperDocument,catalogue:readonly PaperDocument[]){
 return schemeMatches(document,catalogue).map(match=>match.document);
}
export function suggestedScheme(document:PaperDocument,catalogue:readonly PaperDocument[]):PaperDocument|null{
 const matches=schemeMatches(document,catalogue);
 const exact=matches.find(m=>m.explicit&&m.sameLanguage);
 if(exact)return exact.document;
 const first=matches[0];
 if(!first||!first.sameLanguage||first.specialCode||first.part==='unconfirmed-component')return null;
 // Only suggest a unique best metadata match; duplicate archives and
 // ambiguous SEC codes must remain an explicit student choice.
 if(matches.filter(m=>m.part===first.part).length!==1)return null;
 // SEC component code 000 is the one scheme for the whole subject at that level,
 // so it still applies when the subject sits more than one paper. Not for
 // listening, aural or elective booklets: marking cannot find their section in
 // it and would read another paper's answers.
 const wholeSubject=wholeSubjectScheme.test(first.document.id)&&!/\b(aural|listening|elective)\b/i.test(document.label);
 if(first.part==='unnumbered'&&!wholeSubject&&catalogue.filter(item=>!item.generated&&item.kind==='paper'&&item.cycle===document.cycle&&item.subjectId===document.subjectId&&item.year===document.year&&item.level===document.level&&item.language===document.language).length!==1)return null;
 return first.document;
}

// A single displayed title can represent several official language or format
// variants. Group only the search presentation. Keep each file's own draft ID.
export function groupSearchResults(docs:readonly PaperDocument[]){
 const groups=new Map<string,PaperDocument[]>(),seen=new Set<string>();
 for(const doc of docs){
  if(seen.has(doc.id))continue;
  seen.add(doc.id);
  const key=JSON.stringify([doc.cycle,doc.subjectName,doc.year,doc.kind,doc.label.trim().replace(/\s+/g,' ').toLowerCase()]);
  const group=groups.get(key);
  if(group)group.push(doc);else groups.set(key,[doc]);
 }
 return [...groups.values()];
}
