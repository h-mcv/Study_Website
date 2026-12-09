import { isRecord,type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type CourseSpec,parserVersion } from './course-catalogue.ts';
import { readLegacyFlashcardLibrary } from '../flashcards/legacy-library.ts';
import { buildQuestionIndex } from '../flashcards/legacy-review-sessions.ts';

type Suitability='flashcard'|'mixed'|'non_flashcard';
type Dimension='recall'|'understanding'|'application'|'analysis'|'practical';
export type SpecObjective={id:string;text:string;dimension:Dimension;flashcardSuitability:Suitability};
export type SpecOutcome={id:string;section:string;strand:string;officialText:string;page:number|null;kind:string;flashcardSuitability:Suitability;subObjectives:SpecObjective[]};
export type CachedCourseSpec={pageCount:number;analysedPages:number;outcomes:SpecOutcome[]};
const str=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max;
const nonempty=(v:unknown,max:number):v is string=>str(v,max)&&!!v.trim();
const int=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const suitability=(v:unknown):v is Suitability=>v==='flashcard'||v==='mixed'||v==='non_flashcard';
const dimension=(v:unknown):v is Dimension=>v==='recall'||v==='understanding'||v==='application'||v==='analysis'||v==='practical';
export function readCachedCourseSpec(value:unknown,spec:CourseSpec,owner:string):CachedCourseSpec|null{
 if(!isRecord(value)||value.user_id!==owner||value.spec_id!==spec.id||value.source_sha!==spec.sha||value.source_path!==spec.file||value.parser_version!==parserVersion||!int(value.page_count,1,5000)||!int(value.analysed_pages,1,value.page_count)||!Array.isArray(value.outcomes)||!value.outcomes.length||value.outcomes.length>1600)return null;
 const ids=new Set<string>(),outcomes:SpecOutcome[]=[];
 for(const raw of value.outcomes){
  if(!isRecord(raw)||!nonempty(raw.id,200)||ids.has(raw.id)||!str(raw.section,180)||!str(raw.strand,160)||!nonempty(raw.officialText,1800)||!(raw.page===null||int(raw.page,1,value.page_count))||!str(raw.kind,100)||!suitability(raw.flashcardSuitability)||!Array.isArray(raw.subObjectives)||!raw.subObjectives.length||raw.subObjectives.length>50)return null;
  ids.add(raw.id);const subObjectives:SpecObjective[]=[];
  for(const sub of raw.subObjectives){
   if(!isRecord(sub)||!nonempty(sub.id,250)||ids.has(sub.id)||!nonempty(sub.text,1800)||!dimension(sub.dimension)||!suitability(sub.flashcardSuitability))return null;
   ids.add(sub.id);subObjectives.push({id:sub.id,text:sub.text,dimension:sub.dimension,flashcardSuitability:sub.flashcardSuitability});
  }
  outcomes.push({id:raw.id,section:raw.section,strand:raw.strand,officialText:raw.officialText,page:raw.page,kind:raw.kind,flashcardSuitability:raw.flashcardSuitability,subObjectives});
 }
 return {pageCount:value.page_count,analysedPages:value.analysed_pages,outcomes};
}
function hash(value:string){let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
export function curriculumCardSignature(deck:Readonly<Record<string,unknown>>,card:Readonly<Record<string,unknown>>){
 const sections=Array.isArray(deck.sections)?deck.sections.filter(isRecord):[];
 const sec=sections.find(s=>s.id===card.secId),sub=sec&&Array.isArray(sec.subs)?sec.subs.filter(isRecord).find(s=>s.id===card.subId):null;
 return hash(JSON.stringify([deck.topic,card.front,card.back,card.type||'term',card.data||null,sec?sec.name:'',sub?sub.name:'']));
}
export function courseCoverage(snapshot:LegacyStudySnapshot,subjectId:string,spec:CourseSpec,record:CachedCourseSpec){
 const library=readLegacyFlashcardLibrary(snapshot),learning=isRecord(snapshot.flashcardLearning)?snapshot.flashcardLearning:{};
 const map=isRecord(learning.curriculumCardMap)?learning.curriculumCardMap:{};
 const counts=new Map<string,number>(),questionCounts=new Map<string,{count:number;secure:number;weak:number}>(),attempts=new Map<string,number>(),keys=new Set<string>(),collisions=new Set<string>();
 const candidates: {key:string;sig:string}[]=[];
 const tombstones=snapshot.flashcardDeckTombstones;
 let incomplete=library.status!=='ready',total=0,checked=0;
 if(library.status==='ready')for(const entry of library.decks){
  if(!isRecord(entry.raw)||entry.raw.subjectId!==subjectId)continue;
  if(entry.status!=='identified'||entry.raw._flashcardCardsMissing||isRecord(tombstones)&&Object.hasOwn(tombstones,entry.raw.id)){incomplete=true;continue;}
  for(const card of entry.cards){total++;if(card.status!=='identified'){incomplete=true;continue;}
   const key=entry.raw.id+':'+card.raw.id;if(keys.has(key))collisions.add(key);keys.add(key);
   candidates.push({key,sig:curriculumCardSignature(entry.raw,card.raw)});
  }
 }
 for(const {key,sig} of candidates){
  const mapping=map[key];
  if(collisions.has(key)||!isRecord(mapping)||mapping.subjectId!==subjectId||mapping.specId!==spec.id||mapping.specSha!==spec.sha||mapping.sourceSig!==sig||!Array.isArray(mapping.objectiveIds)||!mapping.objectiveIds.every(id=>typeof id==='string')||typeof mapping.confidence!=='number'||!Number.isFinite(mapping.confidence)||mapping.confidence<0||mapping.confidence>1)continue;
  checked++;
  if(mapping.confidence>=0.55)for(const id of new Set<string>(mapping.objectiveIds))counts.set(id,(counts.get(id)??0)+1);
 }
 const deckIds=new Set((Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[]).filter(isRecord).filter(d=>d.subjectId===subjectId&&typeof d.id==='string').map(d=>d.id));
 const {questions}=buildQuestionIndex(snapshot),scoped=new Map<string,Set<string>>();
 for(const q of questions.values()){
  if(!q||!Array.isArray(q.sourceRefs)||!q.sourceRefs.length||!q.sourceRefs.every(ref=>isRecord(ref)&&deckIds.has(ref.deckId))||!Array.isArray(q.curriculumRefs))continue;
  const refs=new Set<string>(q.curriculumRefs.filter((id):id is string=>typeof id==='string'));scoped.set(q.id,refs);
  const secure=typeof q.successfulSessionStreak==='number'&&q.successfulSessionStreak>=3&&typeof q.intervalDays==='number'&&q.intervalDays>=7;
  const weak=!secure&&(q.struggling===true||typeof q.attempts==='number'&&q.attempts>0&&typeof q.lastScore==='number'&&q.lastScore<0.85);
  for(const id of refs){const s=questionCounts.get(id)??{count:0,secure:0,weak:0};s.count++;if(secure)s.secure++;if(weak)s.weak++;questionCounts.set(id,s);}
 }
 if(Array.isArray(learning.reviewHistory))for(const event of learning.reviewHistory){
  if(!isRecord(event)||typeof event.questionId!=='string'||!Array.isArray(event.curriculumRefs))continue;
  const refs=scoped.get(event.questionId);if(!refs)continue;
  for(const id of new Set<string>(event.curriculumRefs.filter((id):id is string=>typeof id==='string'&&refs.has(id))))attempts.set(id,(attempts.get(id)??0)+1);
 }
 const complete=!incomplete&&total>0&&checked===total;
 const groups=record.outcomes.map(outcome=>({...outcome,objectives:outcome.subObjectives.map(sub=>{
  const cards=counts.get(sub.id)??0,q=questionCounts.get(sub.id),practical=outcome.flashcardSuitability==='non_flashcard'||sub.flashcardSuitability==='non_flashcard'||sub.dimension==='practical',practised=(attempts.get(sub.id)??0)>0;
  const status=practical?'practical':!cards?(complete?'missing':'unchecked'):q?.weak?'review':q&&q.count>0&&q.secure===q.count&&practised?'secure':practised?'learning':'untested';
  return {...sub,cards,practised,status};
 })}));
 const eligible=groups.flatMap(g=>g.objectives).filter(o=>o.status!=='practical');
 return {groups,total,checked,complete,eligible:eligible.length,covered:eligible.filter(o=>o.cards>0).length,practised:eligible.filter(o=>o.practised).length,secure:eligible.filter(o=>o.status==='secure').length};
}
