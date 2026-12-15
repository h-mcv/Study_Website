import {normal,searchTerms} from './university-model';
export type ResearchFact={label:string;value:unknown};
export type ResearchSection={title:string;text:string;kind:string};
export type ResearchModule={year:number|string;subject?:string;title:string;code?:string;ects?:number|string;status?:string;term?:string;pathway?:string;selection_rule?:string;exam_coursework?:unknown;cohort?:string;selection_group?:unknown};
export type CourseResearchProfile={code:string;checked:string;facts:ResearchFact[];sections:ResearchSection[];details:{title:string;value:unknown}[];caveats:string[];modules:ResearchModule[]};
const files=import.meta.glob('./research/[A-Z]*.json',{import:'default'});
const cache=new Map<string,Promise<CourseResearchProfile|null>>();
export function loadResearch(code:string):Promise<CourseResearchProfile|null>{
 const load=files['./research/'+code+'.json'];if(!load)return Promise.resolve(null);
 const previous=cache.get(code);if(previous)return previous;
 const pending=load().then(row=>row as CourseResearchProfile).catch(error=>{cache.delete(code);throw error;});
 cache.set(code,pending);return pending;
}
let extras:Promise<Map<string,ResearchFact[]>>|undefined;
export function loadAdditionalFacts(){
 if(!extras)extras=import('./research/extra-facts.json').then(m=>new Map((m.default as {code:string;facts:ResearchFact[]}[]).map(row=>[row.code,row.facts]))).catch(error=>{extras=undefined;throw error;});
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
