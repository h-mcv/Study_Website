import {normal,searchTerms} from './university-model';
import deepManifest from './deep-research/manifest.json';
export type ResearchFact={label:string;value:unknown};
export type ResearchSection={title:string;text:string;kind:string};
export type ResearchModule={year:number|string;subject?:string;title:string;code?:string;ects?:number|string;status?:string;term?:string;pathway?:string;selection_rule?:string;exam_coursework?:unknown;cohort?:string;selection_group?:unknown;additional?:unknown};
export type CourseResearchProfile={code:string;checked:string;facts:ResearchFact[];sections:ResearchSection[];details:{title:string;value:unknown}[];caveats:string[];modules:ResearchModule[]};
const files=import.meta.glob('./research/[A-Z]*.json',{import:'default'});
const deepFiles=import.meta.glob('./deep-research/part-*.json',{import:'default'});
const chunkCache=new Map<string,Promise<CourseResearchProfile[]>>();
const cache=new Map<string,Promise<CourseResearchProfile|null>>();
const index:Record<string,string>=deepManifest;
export function mergeResearch(current:CourseResearchProfile|null,deep:CourseResearchProfile|null):CourseResearchProfile|null{
 if(!current)return deep;if(!deep)return current;
 const sections=[...current.sections],details=[...current.details],modules=[...current.modules],facts=[...current.facts];
 for(const row of deep.sections)if(!sections.some(r=>normal(r.text)===normal(row.text)))sections.push(row);
 for(const row of deep.details)if(!details.some(r=>JSON.stringify(r)===JSON.stringify(row)))details.push(row);
 for(const row of deep.facts)if(!facts.some(r=>JSON.stringify(r)===JSON.stringify(row)))facts.push(row);
 for(const row of deep.modules){
  const pos=modules.findIndex(m=>String(m.year)===String(row.year)&&!!row.code&&m.code===row.code&&(!m.pathway||!row.pathway||m.pathway===row.pathway)&&(!m.term||!row.term||m.term===row.term||normal(m.term)===normal(row.term)));
  if(pos>=0)modules[pos]={...row,...modules[pos]};else if(!modules.some(m=>JSON.stringify(m)===JSON.stringify(row)))modules.push(row);
 }
 return {code:current.code,checked:[...new Set([current.checked,deep.checked])].filter(Boolean).join(' / '),facts,sections,details,modules,caveats:[...new Set([...current.caveats,...deep.caveats])]};
}
async function loadDeep(code:string){
 const name=index[code];if(!name)return null;
 let pending=chunkCache.get(name);
 if(!pending){
  const load=deepFiles['./deep-research/'+name];if(!load)throw Error('Missing course research chunk');
  pending=load().then(rows=>{if(!Array.isArray(rows))throw Error('Invalid research chunk');return rows as CourseResearchProfile[];}).catch(error=>{chunkCache.delete(name);throw error;});
  chunkCache.set(name,pending);
 }
 const row=(await pending).find(p=>p.code===code);if(!row)throw Error('Missing indexed course research');return row;
}
export function loadResearch(code:string):Promise<CourseResearchProfile|null>{
 const previous=cache.get(code);if(previous)return previous;
 const load=files['./research/'+code+'.json'];
 const pending=Promise.all([load?load().then(row=>row as CourseResearchProfile):Promise.resolve(null),loadDeep(code)]).then(([current,deep])=>mergeResearch(current,deep)).catch(error=>{cache.delete(code);throw error;});
 cache.set(code,pending);return pending;
}
const supplementalFacts=import.meta.glob('./supplemental/facts-*.json',{import:'default'});
type AdditionalFactRow={code:string;facts:ResearchFact[]};
let extras:Promise<Map<string,ResearchFact[]>>|undefined;
export function loadAdditionalFacts(){
 if(!extras)extras=Promise.all([import('./research/extra-facts.json').then(m=>m.default),...Object.values(supplementalFacts).map(load=>load())]).then(chunks=>{
  const result=new Map<string,ResearchFact[]>();
  for(const chunk of chunks){
   if(!Array.isArray(chunk))throw Error('Invalid supplemental admissions data');
   for(const row of chunk as AdditionalFactRow[]){
    const facts=result.get(row.code)??[];
    for(const fact of row.facts)if(!facts.some(f=>normal(f.label)===normal(fact.label)&&JSON.stringify(f.value)===JSON.stringify(fact.value)))facts.push(fact);
    result.set(row.code,facts);
   }
  }
  return result;
 }).catch(error=>{extras=undefined;throw error;});
 return extras;
}
export async function researchEvidence(codes:readonly string[],question:string,budget=4500){
 const terms=searchTerms(question).filter(t=>t.length>2);
 const rank=(value:unknown)=>{const s=normal(typeof value==='string'?value:JSON.stringify(value));return terms.reduce((n,t)=>n+(s.includes(t)?1:0),0);};
 const profiles=await Promise.all(codes.slice(0,6).map(code=>loadResearch(code).catch(()=>null)));
 const facts=await loadAdditionalFacts().catch(()=>new Map<string,ResearchFact[]>());
 const evidence:unknown[]=[];
 function append(row:unknown){if(JSON.stringify([...evidence,row]).length<=budget)evidence.push(row);}
 for(let i=0;i<codes.slice(0,6).length;i++){
  const code=codes[i]!,p=profiles[i];const extra=facts.get(code);
  if(extra?.length||p?.facts.length)append({code,facts:[...(p?.facts??[]),...(extra??[])],checked:p?.checked});
 }
 const candidates=profiles.flatMap(p=>p?[...p.sections.map(s=>({code:p.code,section:s.title,text:s.text,kind:s.kind})),...p.details.map(d=>({code:p.code,detail:d.title,value:d.value})),...p.modules.map(m=>({code:p.code,module:m})),...p.caveats.map(c=>({code:p.code,verificationGap:c}))]:[]);
 for(const row of candidates.sort((a,b)=>rank(b)-rank(a)))if(rank(row)>0)append(row);
 return evidence;
}
