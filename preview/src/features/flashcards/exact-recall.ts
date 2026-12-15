import {currentReviewedCard,type ReviewedCardIndex} from './reviewed-card-index.ts';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';

const normalize=(value:string)=>value.normalize('NFC').trim().replace(/\s+/gu,' ');
export function validateExactAnswers(value:unknown):string[]|null{
 if(!Array.isArray(value)||value.length<1||value.length>12||!value.every(v=>typeof v==='string'&&v.trim()&&v.length<=250&&!/[\r\n]/.test(v)))return null;
 const answers=value.map(normalize);
 if(new Set(answers).size!==answers.length)return null;
 return answers;
}
export function readExactRecallAnswers(data:unknown):string[]|null{
 return isRecord(data)&&isRecord(data.exactRecallV1)&&data.exactRecallV1.version===1?validateExactAnswers(data.exactRecallV1.answers):null;
}
export function exactRecallScore(answers:readonly string[],response:string){
 if(typeof response!=='string'||!response.trim()||response.length>3000)return null;
 return Number(answers.includes(normalize(response)));
}
/** Only explicitly authored term-card answers, not AI-suggested alternatives,
 * may enter exact native recall. Verify the current source for every mark. */
export function exactQuestionAnswers(question:Record<string,unknown>,snapshot:LegacyStudySnapshot,index?:ReviewedCardIndex):string[]|null{
 if(question.type!=='definition'||question.dimension!=='recall'||question.stagedCardRecall!==true||!isRecord(question.taskData)||!Array.isArray(question.sourceRefs)||question.sourceRefs.length!==1||!Array.isArray(snapshot.flashcardDecks))return null;
 const expected=validateExactAnswers(question.taskData.exactRecallAnswers);
 const ref=question.sourceRefs[0];
 if(!expected||!isRecord(ref)||typeof ref.deckId!=='string'||typeof ref.cardId!=='string')return null;
 const card=currentReviewedCard(snapshot,ref.deckId,ref.cardId,index);
 if(!card||card.type!=null&&card.type!=='term'||card.backHtml!=null||card.front!==question.question||card.back!==question.answer)return null;
 const answers=readExactRecallAnswers(card.data);
 return answers&&JSON.stringify(answers)===JSON.stringify(expected)?answers:null;
}
