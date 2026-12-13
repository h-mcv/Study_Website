import {readSubjectProfile} from '../../data/subject-profile.ts';
import type { LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readDate } from '../planner/planner-model.ts';
import { readLearnedTenses, tenseCatalogue } from './learned-tenses.ts';
import { legacyCanvasPending } from './note-board.ts';
import { isRecord } from '../../data/legacy-snapshot.ts';

const str=(v:unknown)=>typeof v==='string'?v:'';
const rows=(v:unknown)=>Array.isArray(v)?v.filter(isRecord):[];
function unique(v:unknown){const source=rows(v);const counts=new Map<string,number>();for(const row of source){const id=str(row.id);counts.set(id,(counts.get(id)??0)+1);}return source.filter(row=>str(row.id)&&counts.get(str(row.id))===1);}
export function readClassRecords(snapshot:LegacyStudySnapshot){
 const subjects=unique(snapshot.subjects).filter(s=>s.active!==false&&str(s.name)).map(s=>{const p=readSubjectProfile({...s,id:str(s.id)});return {id:p.id,name:p.name,exam:p.examSubject,category:p.category,language:p.category==='language'&&p.taxonomyId!=='english',taxonomyId:p.taxonomyId,level:p.level};}).sort((a,b)=>a.name.localeCompare(b.name));
 return subjects.map(subject=>{
   const owned=(value:unknown)=>unique(value).filter(row=>row.subjectId===subject.id);
   const topics=owned(snapshot.classTopics).filter(t=>str(t.label)&&['learning','paused','done'].includes(str(t.status))).map(t=>({id:str(t.id),label:str(t.label),status:str(t.status),rating:str(t.rating),createdDate:str(t.createdDate),completedDate:str(t.completedDate),lastStudied:str(t.lastStudied),difficultyRatings:t.difficultyRatings===undefined?[]:Array.isArray(t.difficultyRatings)&&t.difficultyRatings.every(item=>isRecord(item)&&readDate(item.date)&&['easy','normal','challenging'].includes(str(item.rating)))?t.difficultyRatings.filter(isRecord).map(item=>({date:str(item.date),rating:str(item.rating)})):null}));
   const vocab=owned(snapshot.wordbankVocab).filter(v=>str(v.phrase)&&str(v.english)).map(v=>({id:str(v.id),phrase:str(v.phrase),english:str(v.english)}));
   const verbs=owned(snapshot.wordbankVerbs).filter(v=>str(v.infinitive)&&str(v.english)).map(v=>({id:str(v.id),infinitive:str(v.infinitive),english:str(v.english),tenses:Object.entries(isRecord(v.conjugations)?v.conjugations:{}).filter(([,t])=>isRecord(t)).map(([id,t])=>({id,irregular:isRecord(t)&&t.irregular===true,note:isRecord(t)?str(t.note):'',forms:isRecord(t)?rows(t.forms).filter(f=>str(f.form)).map(f=>({pronoun:str(f.pronoun),form:str(f.form)})):[]}))}));
   const synonyms=owned(snapshot.wordbankSynonyms).filter(v=>str(v.word)&&Array.isArray(v.synonyms)).map(v=>({id:str(v.id),word:str(v.word),synonyms:(Array.isArray(v.synonyms)?v.synonyms:[]).filter((s):s is string=>typeof s==='string')}));
   const sections=owned(snapshot.subjectNoteSections).map(s=>({id:str(s.id),name:str(s.name)||'Untitled section'}));
   const notes=owned(snapshot.subjectNotes).map(n=>({id:str(n.id),sectionId:str(n.sectionId),title:str(n.title)||'Untitled note',type:str(n.type),html:str(n.html),marginHtml:str(n.marginHtml),pageStyle:n.pageStyle==='lined'?'lined' as const:'blank' as const,marginEnabled:n.marginEnabled===true,board:n.board,canvasPending:legacyCanvasPending(n),gridSize:typeof n.gridSize==='number'&&Number.isFinite(n.gridSize)?n.gridSize:28,updatedAt:typeof n.updatedAt==='number'&&Number.isFinite(n.updatedAt)?n.updatedAt:null}));
   return {...subject,topics,vocab,verbs,synonyms,sections,notes,tenseOptions:tenseCatalogue(subject.taxonomyId),learnedTenses:readLearnedTenses(snapshot.wordbankLearnedTenses,subject.id)};
 });
}
export type ClassRecord=ReturnType<typeof readClassRecords>[number];
