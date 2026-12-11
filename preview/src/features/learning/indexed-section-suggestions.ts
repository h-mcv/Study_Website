import type {ClassCoverage} from './class-coverage.ts';
import type {IndexedExamQuestion} from './exam-question-index.ts';
/** Discovery-only title matches. No synonym guesses, substring matches,
 * completion inference or mutation of covered status. Ambiguous section
 * titles remain a choice for the student, even if only one is covered. */
export function indexedSectionSuggestions(entry:Pick<IndexedExamQuestion,'topics'>,coverage:ClassCoverage|null|undefined,subjectId:string){
 const key=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const sections=(coverage?.chapters??[]).filter(c=>c.subjectId===subjectId).flatMap(c=>c.sections.map(s=>({id:s.id,title:s.title,chapter:c.title,status:s.status})));
 const matches=entry.topics.map(topic=>{
  const normalized=key(topic);
  const candidates=normalized?sections.filter(s=>key(s.title)===normalized):[];
  return {topic,candidates};
 });
 const uniqueSectionIds=[...new Set(matches.flatMap(m=>m.candidates.length===1?[m.candidates[0]!.id]:[]))];
 return {matches,uniqueSectionIds,unmatched:matches.filter(m=>m.candidates.length===0).map(m=>m.topic),ambiguous:matches.filter(m=>m.candidates.length>1).map(m=>m.topic)};
}
