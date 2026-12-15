import type {UniversityCatalogue,UniversityRow} from './university-model';
const parts=import.meta.glob('./catalogue/part-*.json',{import:'default'});
let pending:Promise<UniversityCatalogue>|undefined;
export function loadUniversityCatalogue(){
 if(!pending)pending=Promise.all(Object.values(parts).map(load=>load())).then(chunks=>{
  const rows=chunks.flatMap(chunk=>{if(!Array.isArray(chunk))throw Error('Invalid university catalogue.');return chunk as UniversityRow[];});
  const courses=rows.filter(row=>row.type==='course'),colleges=rows.filter(row=>row.type==='college'),groups=rows.filter(row=>row.type==='group');
  const codes=new Set(courses.map(c=>c.code)),ids=new Set(colleges.map(c=>c.institution));
  if(!courses.length||codes.size!==courses.length||ids.size!==colleges.length||courses.some(c=>!ids.has(c.institution)||!c.title||!c.category.length))throw Error('University catalogue failed validation.');
  return {courses,colleges,groups};
 }).catch(error=>{pending=undefined;throw error;});
 return pending;
}
