import {isRecord} from '../../data/legacy-snapshot.ts';

/** The origin of the mark, not a claim that the question or its answer is verified. */
export type MarkingOrigin='matching'|'ai'|'self';
export type ReviewEvidenceV1={
 version:1; marking:MarkingOrigin; firstAttempt:boolean; reviewSessionId:string; questionVersion:string; responseMs?:number;
};
const id=(value:unknown):value is string=>typeof value==='string'&&value.trim().length>0&&value.length<=500;
export function sourceRefsKey(value:unknown):string|null{
 if(!Array.isArray(value)||!value.length||value.length>100)return null;
 const keys:string[]=[];
 for(const ref of value){
  if(!isRecord(ref)||!id(ref.deckId)||!id(ref.cardId))return null;
  keys.push(JSON.stringify([ref.deckId,ref.cardId]));
 }
 if(new Set(keys).size!==keys.length)return null;
 return JSON.stringify(keys.sort());
}

/** JSONB and equivalent JSON objects may reorder keys. Canonicalize bounded JSON
 * without making key order part of the question's content identity.
 */
function canonical(value:unknown,depth:number,budget:{nodes:number;characters:number}):unknown{
 if(depth>32||++budget.nodes>50_000)throw new RangeError('Question metadata too complex');
 if(value===null||typeof value==='boolean')return value;
 if(typeof value==='number'){if(!Number.isFinite(value))throw new RangeError('Non-finite metadata');return value;}
 if(typeof value==='string'){budget.characters+=value.length;if(budget.characters>200_000)throw new RangeError('Question metadata too large');return value;}
 if(Array.isArray(value))return value.map(item=>canonical(item??null,depth+1,budget));
 if(isRecord(value))return Object.fromEntries(Object.keys(value).sort().filter(key=>value[key]!==undefined).map(key=>[key,canonical(value[key],depth+1,budget)]));
 throw new TypeError('Question metadata must be JSON');
}

/** Non-security content version tag: invalidate evidence if a stored question changes.
 * This is not a signature, a proof of answer correctness, or an account boundary.
 */
export function questionVersion(value:unknown):string|null{
 if(!isRecord(value)||!id(value.id)||typeof value.question!=='string'||!value.question.trim())return null;
 const refs=sourceRefsKey(value.sourceRefs);
 if(!refs)return null;
 try{
  const serialized=JSON.stringify(canonical([value.id,value.question,value.answer??null,value.type??null,
   value.dimension??null,value.difficulty??null,value.choices??null,value.rubric??null,
   value.acceptedAnswers??null,value.taskData??null,value.curriculumRefs??null,refs],0,{nodes:0,characters:0}));
  if(serialized.length>200_000)return null;
  let hash=0xcbf29ce484222325n;
  for(let i=0;i<serialized.length;i++)hash=BigInt.asUintN(64,(hash^BigInt(serialized.charCodeAt(i)))*0x100000001b3n);
  return 'qv1-'+hash.toString(16).padStart(16,'0');
 }catch{return null;}
}
const markingOrigin=(value:unknown):value is MarkingOrigin=>value==='matching'||value==='ai'||value==='self';
export const validResponseMs=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=250&&v<=1_800_000;
export function createReviewEvidence(question:unknown,marking:MarkingOrigin,firstAttempt:boolean,reviewSessionId:string,responseMs?:number):ReviewEvidenceV1|null{
 const version=questionVersion(question);
 return version&&id(reviewSessionId)&&markingOrigin(marking)?{version:1,marking,firstAttempt,reviewSessionId,questionVersion:version,...(validResponseMs(responseMs)?{responseMs}:{})}:null;
}
export function readReviewEvidence(value:unknown):ReviewEvidenceV1|null{
 if(!isRecord(value)||value.version!==1||!markingOrigin(value.marking)||typeof value.firstAttempt!=='boolean'||!id(value.reviewSessionId)||typeof value.questionVersion!=='string'||!/^qv1-[0-9a-f]{16}$/.test(value.questionVersion))return null;
 return {version:1,marking:value.marking,firstAttempt:value.firstAttempt,reviewSessionId:value.reviewSessionId,questionVersion:value.questionVersion,...(validResponseMs(value.responseMs)?{responseMs:value.responseMs}:{})};
}
