import { isRecord,type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { findProfileCourseSpec } from './course-catalogue.ts';
import { rawCurriculumCards,validCurriculumMapping } from './course-mapping.ts';
import { type CourseSpecReader } from './course-spec-reader.ts';

type SourceRef={key:string;deckId:string;cardId:string};
export type CurriculumGuidance={id:string;text:string;officialOutcome:string;dimension:string;sourceKeys:string[]};
function mappedSources(snapshot:LegacyStudySnapshot,sources:readonly SourceRef[]){
 const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(isRecord):[];
 const result: {key:string;deckId:string;cardId:string;spec:NonNullable<ReturnType<typeof findProfileCourseSpec>>;objectiveIds:string[]}[]=[];
 for(const subject of subjects){
  if(typeof subject.id!=='string'||typeof subject.name!=='string')continue;
  const spec=findProfileCourseSpec(subject.name,subject.taxonomyId);
  if(!spec)continue;
  const rows=rawCurriculumCards(snapshot,subject.id);
  for(const source of sources){
   const row=rows.find(r=>r.deck.id===source.deckId&&r.card.id===source.cardId);
   if(!row)continue;
   const mapping=validCurriculumMapping(snapshot,row,subject.id,spec);
   if(mapping&&mapping.confidence>=0.55&&mapping.objectiveIds.length)result.push({...source,spec,objectiveIds:mapping.objectiveIds});
  }
 }
 return result;
}
export async function buildCurriculumGuidance(snapshot:LegacyStudySnapshot,sources:readonly SourceRef[],reader:CourseSpecReader,signal:AbortSignal){
 const mapped=mappedSources(snapshot,sources);
 const specs=[...new Set(mapped.map(row=>row.spec))].slice(0,8),guidance=new Map<string,CurriculumGuidance>();
 for(const spec of specs){
  if(signal.aborted)return [];
  const cached=await reader(spec,signal,true);
  if(cached.status!=='ready')continue;
  const rows=mapped.filter(row=>row.spec===spec);
  for(const outcome of cached.record.outcomes){
   if(outcome.flashcardSuitability==='non_flashcard')continue;
   for(const sub of outcome.subObjectives){
    if(sub.flashcardSuitability==='non_flashcard'||sub.dimension==='practical')continue;
    const sourceKeys=[...new Set(rows.filter(row=>row.objectiveIds.includes(sub.id)).map(row=>row.key))];
    if(!sourceKeys.length||guidance.has(sub.id))continue;
    guidance.set(sub.id,{id:sub.id,text:sub.text.slice(0,250),officialOutcome:outcome.officialText.slice(0,200),dimension:sub.dimension,sourceKeys});
   }
  }
 }
 return [...guidance.values()].sort((a,b)=>b.sourceKeys.length-a.sourceKeys.length||a.id.localeCompare(b.id)).slice(0,8);
}
export function currentGuidance(snapshot:LegacyStudySnapshot,sources:readonly SourceRef[],guidance:readonly CurriculumGuidance[]){
 const mapped=mappedSources(snapshot,sources);
 return guidance.every(item=>item.sourceKeys.length>0&&item.sourceKeys.every(key=>mapped.some(row=>row.key===key&&row.objectiveIds.includes(item.id))));
}
