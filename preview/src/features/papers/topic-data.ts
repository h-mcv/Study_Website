import {readPdfResponse} from './pdf-renderer.ts';
const revision='5b02d6c3b9dd1aca4aca76f1a0b0e1bd57e7111b';
const base='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@'+revision+'/questions-v1/';
// The CDN sometimes refuses a file it has not cached yet. GitHub serves the same
// pinned revision.
const mirror='https://raw.githubusercontent.com/h-mcv/sec-exam-papers-public/'+revision+'/questions-v1/';
export type Entry={id:string;cycle:'jc'|'lc';subject:string;level:string;year:number;key:string;topics:string[];paper:string;questionPages?:number[]};
export function valid(row:unknown):row is Entry{
 if(!row||typeof row!=='object')return false;
 const r=row as Partial<Entry>;
 return typeof r.id==='string'&&/^[a-f0-9]{24}$/.test(r.id)
  &&(r.cycle==='lc'||r.cycle==='jc')&&typeof r.subject==='string'&&/^[a-z ]{1,60}$/.test(r.subject)
  &&typeof r.year==='number'&&Number.isInteger(r.year)&&r.year>=1990&&r.year<=2100
  &&typeof r.level==='string'&&['higher','ordinary','foundation','common'].includes(r.level)
  &&typeof r.key==='string'&&/^Q[A-Z0-9]{1,14}$/.test(r.key)
  &&typeof r.paper==='string'&&/^(lc|jc)\/[a-z0-9-]+\/\d{4}\/[a-z0-9-]+\.pdf$/.test(r.paper)
  &&Array.isArray(r.topics)&&r.topics.length>0&&r.topics.length<=12
  &&r.topics.every(t=>typeof t==='string'&&t.length>0&&t.length<150);
}
/** Rows that may supply a filter's choices: only what the earlier choices allow,
 * so no dropdown offers a value that can never match. */
export function filterPool<T extends {cycle:string;subject:string}>(rows:readonly T[],filters:{cycle:string;subject:string},key:string){
 return rows.filter(r=>key==='cycle'||(!filters.cycle||r.cycle===filters.cycle)&&(key==='subject'||!filters.subject||r.subject===filters.subject));
}
/** The filters for a link or a subject page. Subjects use the archive's or the
 * account's IDs; a topic may name a subtopic. A subject with no questions for
 * this exam is reported, so the list does not look as if it belongs to it. */
export function openingFilters(rows:readonly (Entry&{chapters:Record<string,string>})[],cycle:string,subject:string,topic:string){
 const wanted=({maths:'mathematics','physics-chemistry':'physics and chemistry','irish-t1':'irish'} as Record<string,string>)[subject]??subject.replace(/-{2,}.*$/,'').replaceAll('-',' ');
 const known=rows.some(r=>r.cycle===cycle&&r.subject===wanted);
 const pool=rows.filter(r=>r.cycle===cycle&&(!known||r.subject===wanted));
 const filters={cycle,subject:known?wanted:'',topic:'',detail:'',level:'',year:''};
 if(topic&&(known||!wanted)){
  const sub=pool.flatMap(r=>Object.entries(r.chapters)).find(([,detail])=>detail===topic);
  if(pool.some(r=>Object.hasOwn(r.chapters,topic)))filters.topic=topic;
  else if(sub){filters.topic=sub[0];filters.detail=topic;}
  else filters.topic=Object.keys(pool.find(r=>r.topics.includes(topic))?.chapters??{})[0]??'';
 }
 return {filters,missing:known?'':wanted};
}
export const urlFor=(entry:Entry,scheme=false)=>base+entry.id.slice(0,2)+'/'+entry.id+'/'+(scheme?'scheme':'question')+'.pdf';
/** The paper a question was cut from, opened at its page. Parts often rely on
 * figures or data given earlier in the question. */
export function fullPaperUrl(r:Entry){
 const page=r.questionPages?.[0];
 return 'https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/'+r.paper+(Number.isInteger(page)&&page!>0?'#page='+page:'');
}
// Crops known to leave out something the question cannot be answered without.
const earlierPage:Record<string,string>={
 '869e59eeeca4262c0be16ffe':'This uses a graph printed on the previous page. Open the full paper.',
 bc8991ef9deae07af22f1b22:'This uses a table printed on the previous page. Open the full paper.'
};
export function materialNote(r:Entry){
 if(r.cycle==='lc'&&r.subject==='spanish'&&/^Q2[A-D]$/.test(r.key))return 'The reading passage was printed on a separate sheet, which is not in the archive.';
 return earlierPage[r.id]??'';
}
export const paperLabel=(r:Entry)=>r.year+(r.paper.includes('paper-one')?' · Paper 1':r.paper.includes('paper-two')?' · Paper 2':'')+' · '+r.key;
export const title=(v:string)=>v==='lc'?'Leaving Certificate':v==='jc'?'Junior Cycle':v.charAt(0).toUpperCase()+v.slice(1);
export async function loadBank(signal:AbortSignal){
 const response=await fetch(base+'index.json',{credentials:'omit',signal});
 if(!response.ok)throw Error('Index unavailable');
 const data:unknown=await response.json();
 if(!Array.isArray(data)||!data.length||data.length>30000||!data.every(valid)||new Set(data.map(r=>r.id)).size!==data.length)throw Error('Invalid bank');
 return data;
}
export async function snippet(r:Entry,scheme:boolean,signal:AbortSignal){
 if(!valid(r))throw Error('Unknown question');
 const load=(url:string)=>fetch(url,{credentials:'omit',signal:AbortSignal.any([signal,AbortSignal.timeout(45000)])});
 let response=await load(urlFor(r,scheme));
 if(!response.ok)response=await load(urlFor(r,scheme).replace(base,mirror));
 if(!response.ok)throw Error('Cannot load '+paperLabel(r));
 return readPdfResponse(response);
}
