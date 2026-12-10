import {type PaperDocument,schemeMatches} from '../papers/paper-catalogue.ts';
export type IndexedExamQuestion={id:string;paperId:string;schemeId:string;reference:string;paperPage:number;schemePage:number;marks:number;minutes:number;topics:readonly string[];requiresOriginalPage:boolean;sourcePaper:string;sourceScheme:string};
const paperId='lc/physics/2025/paper-higher-level-ev.pdf';
const schemeId='lc/physics/2025/sec-marking-schemes/LC021ALP000EV.pdf';
const sourcePaper='https://archive.maths.nuim.ie/staff/dmalone/StateExamPapers/Physics-LC-H-2025.pdf';
const sourceScheme='https://blob-static.studyclix.ie/cms/media/c3360249-544e-46c9-80b2-691be6ffac24.pdf';
/** Starter index of independently inspected SEC paper and marking-scheme
 * pages (physical PDF page numbers, not printed footer numbers). Topic tags
 * are editorial, not official learning outcomes or proof of coverage.
 * Archive files must still be checked in the viewer on import. */
export const EXAM_QUESTION_INDEX:readonly IndexedExamQuestion[]=[
 {id:'lc-physics-2025-h-q1',paperId,schemeId,reference:'Question 1',paperPage:2,schemePage:6,marks:40,minutes:17,topics:['Static equilibrium','Moments','Force diagrams','Experimental measurement'],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q2',paperId,schemeId,reference:'Question 2',paperPage:3,schemePage:7,marks:40,minutes:17,topics:['Conservation of momentum','Velocity','External forces','Experimental uncertainty'],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q3',paperId,schemeId,reference:'Question 3',paperPage:4,schemePage:8,marks:40,minutes:17,topics:['Resonance','Speed of sound','Graph interpretation','End correction'],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q4',paperId,schemeId,reference:'Question 4',paperPage:5,schemePage:9,marks:40,minutes:17,topics:['Refraction','Snell’s law','Graph analysis','Experimental uncertainty'],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q5',paperId,schemeId,reference:'Question 5',paperPage:6,schemePage:10,marks:40,minutes:17,topics:['Electrical resistance','Current and potential difference','Circuit diagrams','Non-ohmic conductors','Graph analysis'],requiresOriginalPage:true,sourcePaper,sourceScheme}
];
export function resolveIndexedQuestion(entry:IndexedExamQuestion,documents:readonly PaperDocument[]){
 const paper=documents.find(d=>d.id===entry.paperId&&d.kind==='paper'),scheme=documents.find(d=>d.id===entry.schemeId&&d.kind==='scheme');
 if(!paper||!scheme||!schemeMatches(paper,documents).some(m=>m.document.id===scheme.id))return null;
 return {entry,paper,scheme};
}
export function findIndexedQuestions(documents:readonly PaperDocument[],subject:string,search:string){
 const query=search.trim().toLowerCase();
 return EXAM_QUESTION_INDEX.flatMap(entry=>{
  const resolved=resolveIndexedQuestion(entry,documents);
  if(!resolved||subject&&resolved.paper.subjectId!==subject||query&&!([entry.reference,...entry.topics,String(resolved.paper.year)].join(' ').toLowerCase().includes(query)))return [];
  return [resolved];
 });
}
