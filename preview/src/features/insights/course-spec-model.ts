import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readLegacyFlashcardLibrary} from '../flashcards/legacy-library.ts';
import {readDeckSections} from '../flashcards/backup-decks.ts';
import {findCourseSpec,type CourseSpec} from './course-spec-catalogue.ts';
export const parserVersion=2;
type Suitability='flashcard'|'mixed'|'non_flashcard';
type Dimension='recall'|'understanding'|'application'|'analysis'|'practical';
export type SpecObjective={id:string;text:string;dimension:Dimension;flashcardSuitability:Suitability};
export type SpecOutcome={id:string;section:string;strand:string;officialText:string;page:number|null;kind:string;flashcardSuitability:Suitability;subObjectives:SpecObjective[]};
export type SpecRecord={specId:string;subjectName:string;sourcePath:string;sourceSha:string;parserVersion:number;pageCount:number;analysedPages:number;outcomes:SpecOutcome[]};
const str=(v:unknown):v is string=>typeof v==='string';
const integer=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=max;
const suitable=(v:unknown):v is Suitability=>['flashcard','mixed','non_flashcard'].includes(String(v));
const dimension=(v:unknown):v is Dimension=>['recall','understanding','application','analysis','practical'].includes(String(v));
const bounded=(v:unknown,max:number):v is string=>str(v)&&v.length<=max;
const shortId=(v:unknown):v is string=>str(v)&&/^[a-zA-Z0-9_-]{1,200}$/.test(v);
export function legacySpecHash(value:string){let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return(h>>>0).toString(36);}
function outcomes(value:unknown,pageCount:number):SpecOutcome[]|null{
 if(!Array.isArray(value)||!value.length||value.length>1600||JSON.stringify(value).length>2_000_000)return null;
 const ids=new Set<string>(),result:SpecOutcome[]=[];
 for(const raw of value){
  if(!isRecord(raw)||!shortId(raw.id)||ids.has(raw.id)||!bounded(raw.section,180)||!bounded(raw.strand,160)||!bounded(raw.officialText,1800)||!raw.officialText.trim()||!(raw.page===null||integer(raw.page,pageCount)&&raw.page>0)||!bounded(raw.kind,100)||!suitable(raw.flashcardSuitability)||!Array.isArray(raw.subObjectives)||!raw.subObjectives.length||raw.subObjectives.length>50)return null;
  ids.add(raw.id);const subs:SpecObjective[]=[];
  for(const s of raw.subObjectives){
   if(!isRecord(s)||!shortId(s.id)||ids.has(s.id)||!bounded(s.text,500)||!s.text.trim()||!dimension(s.dimension)||!suitable(s.flashcardSuitability))return null;
   ids.add(s.id);subs.push({id:s.id,text:s.text,dimension:s.dimension,flashcardSuitability:s.flashcardSuitability});
  }
  result.push({id:raw.id,section:raw.section,strand:raw.strand,officialText:raw.officialText,page:raw.page,kind:raw.kind,flashcardSuitability:raw.flashcardSuitability,subObjectives:subs});
 }
 return result;
}
export function readSpecRecord(raw:unknown,spec:CourseSpec,owner:string):SpecRecord|null{
 if(!isRecord(raw)||raw.user_id!==owner||raw.spec_id!==spec.id||raw.source_sha!==spec.sha||raw.source_path!==spec.file||raw.parser_version!==parserVersion||!integer(raw.page_count,5000)||!integer(raw.analysed_pages,raw.page_count)||!raw.page_count||!raw.analysed_pages)return null;
 const parsed=outcomes(raw.outcomes,raw.page_count);
 return parsed?{specId:spec.id,subjectName:spec.name,sourcePath:spec.file,sourceSha:spec.sha,parserVersion,pageCount:raw.page_count,analysedPages:raw.analysed_pages,outcomes:parsed}:null;
}
export function specSubjects(snapshot:LegacyStudySnapshot){
 return (Array.isArray(snapshot.subjects)?snapshot.subjects:[]).flatMap(s=>{
  if(!isRecord(s)||s.active===false||!str(s.id)||!str(s.name))return [];
  const spec=findCourseSpec(s.name);return spec?[{id:s.id,label:s.name,spec}]:[];
 });
}
export function cardSpecSignature(deck:Readonly<Record<string,unknown>>,card:Readonly<Record<string,unknown>>){
 const section=readDeckSections(deck.sections).find(s=>s.id===card.secId);
 const sub=section?.subs.find(s=>s.id===card.subId);
 return legacySpecHash(JSON.stringify([deck.topic,card.front,card.back,card.type||'term',card.data||null,section?.name??'',sub?.name??'']));
}
export function specProgress(snapshot:LegacyStudySnapshot,subjectId:string,record:SpecRecord){
 const learning=isRecord(snapshot.flashcardLearning)?snapshot.flashcardLearning:{};
 const mappings=isRecord(learning.curriculumCardMap)?learning.curriculumCardMap:{};
 const library=readLegacyFlashcardLibrary(snapshot),decks=library.status==='ready'?library.decks.filter(d=>d.status==='identified'&&d.raw.subjectId===subjectId&&!d.raw._flashcardCardsMissing&&!(isRecord(snapshot.flashcardDeckTombstones)&&Object.hasOwn(snapshot.flashcardDeckTombstones,d.raw.id))):[];
 const allowed=new Set(record.outcomes.flatMap(o=>o.subObjectives.map(s=>s.id)));
 const cardsByObjective=new Map<string,number>(),validCards=new Map<string,Set<string>>();
 let total=0,checked=0;
 for(const deck of decks){
  if(deck.status!=='identified')continue;
  const ids=new Set<string>();validCards.set(deck.raw.id,ids);
  for(const card of deck.cards){
   total++;
   if(card.status!=='identified')continue;
   ids.add(card.raw.id);
   const map=mappings[deck.raw.id+':'+card.raw.id];
   if(!isRecord(map)||map.subjectId!==subjectId||map.specId!==record.specId||map.specSha!==record.sourceSha||map.sourceSig!==cardSpecSignature(deck.raw,card.raw)||!Array.isArray(map.objectiveIds)||!map.objectiveIds.every(id=>str(id)&&allowed.has(id)))continue;
   checked++;
   for(const id of new Set(map.objectiveIds))cardsByObjective.set(id,(cardsByObjective.get(id)??0)+1);
  }
 }
 const bank:Readonly<Record<string,unknown>>[]=[];
 for(const deck of decks)if(deck.status==='identified'&&isRecord(deck.raw.aiQuiz)&&Array.isArray(deck.raw.aiQuiz.questions))for(const q of deck.raw.aiQuiz.questions)if(isRecord(q)&&str(q.id)&&Array.isArray(q.sourceRefs)&&q.sourceRefs.length>0&&q.sourceRefs.every(ref=>isRecord(ref)&&str(ref.deckId)&&str(ref.cardId)&&validCards.get(ref.deckId)?.has(ref.cardId)))bank.push(q);
 const counts=new Map<string,number>();for(const q of bank)if(str(q.id))counts.set(q.id,(counts.get(q.id)??0)+1);
 const questions=bank.filter(q=>str(q.id)&&counts.get(q.id)===1);
 const history=Array.isArray(learning.reviewHistory)?learning.reviewHistory:[];
 const complete=total>0&&total===checked;
 const groups=record.outcomes.map(parent=>({parent,objectives:parent.subObjectives.map(sub=>{
  const practical=parent.flashcardSuitability==='non_flashcard'||sub.flashcardSuitability==='non_flashcard'||sub.dimension==='practical';
  const qs=questions.filter(q=>Array.isArray(q.curriculumRefs)&&q.curriculumRefs.includes(sub.id));
  const attempts=history.filter(h=>isRecord(h)&&qs.some(q=>q.id===h.questionId)&&Array.isArray(h.curriculumRefs)&&h.curriculumRefs.includes(sub.id)&&typeof h.score==='number'&&Number.isFinite(h.score)&&h.score>=0&&h.score<=1).length;
  const covered=cardsByObjective.get(sub.id)??0;
  const mastered=qs.length>0&&qs.every(q=>Number(q.successfulSessionStreak??0)>=3&&Number(q.intervalDays??0)>=7);
  const weak=qs.some(q=>!(Number(q.successfulSessionStreak??0)>=3&&Number(q.intervalDays??0)>=7)&&(q.struggling===true||Number(q.attempts??0)>0&&Number(q.lastScore??0)<.85));
  const status=practical?'practical':covered?weak?'review':mastered?'secure':attempts?'learning':'untested':complete?'missing':'unchecked';
  return {sub,covered,questions:qs.length,attempts,status};
 })}));
 return {groups,total,checked,complete};
}
