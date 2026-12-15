import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {findCourseSpec,parserVersion} from '../classes/course-catalogue.ts';
import {rawCurriculumCards,validCurriculumMapping} from '../classes/course-mapping.ts';
import {sourceRefsKey} from './evidence-contract.ts';

export type CurriculumBinding={version:1;subjectId:string;specId:string;specSha:string;parser:number;objectiveId:string;sourceVersions:string[]};
const id=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=250;

/** Existing mappings are proposals, not verified claims of mastery. Require a single
 * explicit objective and current source signatures; never guess from deck titles. */
export function curriculumBinding(snapshot:LegacyStudySnapshot,question:unknown):CurriculumBinding|null{
 if(!isRecord(question)||!Array.isArray(question.curriculumRefs)||question.curriculumRefs.length!==1||!id(question.curriculumRefs[0])||!Array.isArray(question.sourceRefs)||!sourceRefsKey(question.sourceRefs)||question.sourceRefs.length>6)return null;
 const objectiveId=question.curriculumRefs[0];
 const decks=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks.filter(isRecord):[];
 const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(isRecord):[];
 const refs=question.sourceRefs;
 const owners=refs.map(ref=>isRecord(ref)?decks.filter(d=>d.id===ref.deckId):[]);
 if(owners.some(rows=>rows.length!==1))return null;
 const subjectId=owners[0]?.[0]?.subjectId;
 if(!id(subjectId)||owners.some(rows=>rows[0]?.subjectId!==subjectId))return null;
 const matches=subjects.filter(s=>s.id===subjectId);
 const subject=matches[0];
 if(matches.length!==1||!subject||subject.active===false||typeof subject.name!=='string')return null;
 const spec=findCourseSpec(subject.name);
 if(!spec||!objectiveId.startsWith(spec.id+'_'))return null;
 const cards=rawCurriculumCards(snapshot,subjectId);
 const sourceVersions:string[]=[];
 for(const ref of refs){
  if(!isRecord(ref))return null;
  const card=cards.find(row=>row.deck.id===ref.deckId&&row.card.id===ref.cardId);
  if(!card)return null;
  const mapping=validCurriculumMapping(snapshot,card,subjectId,spec);
  if(!mapping||mapping.confidence<.55||!mapping.objectiveIds.includes(objectiveId))return null;
  sourceVersions.push(JSON.stringify([card.deck.id,card.card.id,card.signature]));
 }
 return {version:1,subjectId,specId:spec.id,specSha:spec.sha,parser:parserVersion,objectiveId,sourceVersions:sourceVersions.sort()};
}
export function readCurriculumBinding(raw:unknown):CurriculumBinding|null{
 if(!isRecord(raw)||raw.version!==1||!id(raw.subjectId)||!id(raw.specId)||typeof raw.specSha!=='string'||!/^[a-f0-9]{40}$/.test(raw.specSha)||raw.parser!==parserVersion||!id(raw.objectiveId)||!Array.isArray(raw.sourceVersions)||!raw.sourceVersions.length||raw.sourceVersions.length>6||!raw.sourceVersions.every(v=>typeof v==='string'&&v.length<=1200)||new Set(raw.sourceVersions).size!==raw.sourceVersions.length)return null;
 return {version:1,subjectId:raw.subjectId,specId:raw.specId,specSha:raw.specSha,parser:parserVersion,objectiveId:raw.objectiveId,sourceVersions:[...raw.sourceVersions].sort()};
}
export function sameCurriculumBinding(a:CurriculumBinding,b:CurriculumBinding){
 return a.subjectId===b.subjectId&&a.specId===b.specId&&a.specSha===b.specSha&&a.parser===b.parser&&a.objectiveId===b.objectiveId&&a.sourceVersions.length===b.sourceVersions.length&&a.sourceVersions.every((v,i)=>v===b.sourceVersions[i]);
}
