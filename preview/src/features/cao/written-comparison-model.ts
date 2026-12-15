import type {ComparisonGroup,UniversityCourse} from './university-model.ts';
export type WrittenComparison={id:string;title:string;codes:string[];sections:{title:string;entries:{heading:string;values:{label:string;value:string}[];note:string}[]}[];gaps:string[];sources:{title:string;url:string}[]};
export function comparisonName(group:ComparisonGroup,courses:readonly UniversityCourse[]){
 if(group.id==='psychology-ireland')return 'Psychology across Irish universities';
 if(group.id==='engineering-ireland')return 'Common-entry engineering across Ireland';
 return group.codes.map(code=>{const c=courses.find(item=>item.code===code);return c?c.title+' ('+c.college+')':code;}).join(' vs ');
}
export function validateComparisons(rows:WrittenComparison[],groups:readonly ComparisonGroup[]){
 const ids=new Set(rows.map(r=>r.id));
 if(ids.size!==rows.length||ids.size!==groups.length||groups.some(g=>!rows.some(r=>r.id===g.id&&r.codes.length===g.codes.length&&g.codes.every(c=>r.codes.includes(c))&&r.sections.some(s=>s.entries.length>0))))throw Error('Written comparisons do not match the reviewed catalogue groups.');
 return rows;
}
