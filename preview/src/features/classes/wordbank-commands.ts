import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readLearnedTenses, tenseCatalogue } from './learned-tenses.ts';
import { readDate } from '../planner/planner-model.ts';

import { applyVerbConjugations,type ConjugationCommand } from './wordbank-conjugation.ts';

type Identity={subjectId:string;id?:string};
export type WordbankCommand=Identity&(
 {kind:'vocab';phrase:string;english:string}|
 {kind:'verb';infinitive:string;english:string}|
 {kind:'synonyms';word:string;synonyms:string[]}
)|{kind:'delete';subjectId:string;id:string;entryKind:'vocab'|'verb'|'synonyms'}|{kind:'learned-tense';subjectId:string;tenseId:string;learned:boolean}|ConjugationCommand|{kind:'photo-vocab';subjectId:string;items:{phrase:string;english:string}[]};
type Result={snapshot:LegacyStudySnapshot}|{error:string};
const fields={vocab:'wordbankVocab',verb:'wordbankVerbs',synonyms:'wordbankSynonyms'} as const;
const valid=(value:unknown,max=500):value is string=>typeof value==='string'&&value.trim().length>0&&value.length<=max&&!Array.from(value).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
const normalized=(value:string)=>value.normalize('NFC').trim().toLocaleLowerCase();
export function parseSynonyms(value:string){
 return [...new Map(value.split(/[\n,;]+/).map(s=>s.trim()).filter(Boolean).map(s=>[normalized(s),s])).values()];
}
export function applyWordbankCommand(snapshot:LegacyStudySnapshot,command:WordbankCommand,today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())):Result{
 if(command.kind==='conjugations')return applyVerbConjugations(snapshot,command);
 if(!readDate(today)||!Array.isArray(snapshot.subjects))return {error:'Choose an available language subject.'};
 const subjects=snapshot.subjects.filter(s=>isRecord(s)&&s.id===command.subjectId);
 const subject=subjects.length===1&&isRecord(subjects[0])?subjects[0]:null;
 if(!subject||subject.active===false||subject.category!=='language'||subject.taxonomyId==='english')return {error:'Choose an available language subject.'};
 if(command.kind==='photo-vocab'){
  if(!Array.isArray(command.items)||!command.items.length||command.items.length>80||command.items.some(item=>!isRecord(item)||!valid(item.phrase)||!valid(item.english)))return {error:'Review all selected vocabulary pairs before saving.'};
  const stored=snapshot.wordbankVocab;
  if(stored!==undefined&&!Array.isArray(stored))return {error:'Vocabulary needs recovery before importing.'};
  const rows:unknown[]=Array.isArray(stored)?stored:[];
  const key=(phrase:string,english:string)=>JSON.stringify([normalized(phrase),normalized(english)]);
  const seen=new Set(rows.filter(isRecord).filter(row=>row.subjectId===command.subjectId&&typeof row.phrase==='string'&&typeof row.english==='string').map(row=>key(String(row.phrase),String(row.english))));
  const additions=[];
  for(const item of command.items){
   const identity=key(item.phrase,item.english);
   if(seen.has(identity))continue;
   seen.add(identity);additions.push({id:crypto.randomUUID(),subjectId:command.subjectId,addedDate:today,source:'photo',phrase:item.phrase.trim(),english:item.english.trim()});
  }
  if(!additions.length)return {error:'All selected vocabulary pairs are already saved.'};
  return {snapshot:{...snapshot,wordbankVocab:[...rows,...additions]}};
 }
 if(command.kind==='learned-tense'){
  if(typeof command.learned!=='boolean'||!tenseCatalogue(subject.taxonomyId).some(t=>t.id===command.tenseId))return {error:'Choose a valid tense for this language.'};
  const learned=readLearnedTenses(snapshot.wordbankLearnedTenses,command.subjectId);
  if(!learned)return {error:'Saved tense preferences need recovery.'};
  const next=command.learned?[...new Set([...learned,command.tenseId])]:learned.filter(id=>id!==command.tenseId);
  const old=isRecord(snapshot.wordbankLearnedTenses)?snapshot.wordbankLearnedTenses:{};
  return {snapshot:{...snapshot,wordbankLearnedTenses:{...old,[command.subjectId]:next}}};
 }
 const kind=command.kind==='delete'?command.entryKind:command.kind;
 if(!Object.hasOwn(fields,kind))return {error:'Unsupported wordbank action.'};
 const field=fields[kind],stored=snapshot[field];
 if(stored!==undefined&&!Array.isArray(stored))return {error:'This wordbank needs recovery before editing.'};
 const rows:unknown[]=Array.isArray(stored)?stored:[];
 const matches=command.id?rows.filter(row=>isRecord(row)&&row.id===command.id):[];
 const old=matches.length===1&&isRecord(matches[0])?matches[0]:null;
 if(command.id&&(!old||old.subjectId!==command.subjectId))return {error:'This entry is unavailable or ambiguous.'};
 if(command.kind==='delete'){
  if(!old)return {error:'This entry is unavailable or ambiguous.'};
  return {snapshot:{...snapshot,[field]:rows.filter(row=>row!==old)}};
 }
 let patch:Record<string,unknown>;
 if(command.kind==='vocab'){
  if(!valid(command.phrase)||!valid(command.english))return {error:'Enter both the phrase and its English meaning (up to 500 characters each).'};
  patch={phrase:command.phrase.trim(),english:command.english.trim()};
 }else if(command.kind==='verb'){
  if(!valid(command.infinitive,160)||!valid(command.english))return {error:'Enter the infinitive and its English meaning.'};
  // Existing conjugation tables belong to the original infinitive. Keep
  // that identity immutable here rather than silently invalidating forms.
  if(old&&old.infinitive!==command.infinitive)return {error:'Add a new verb to change an infinitive; existing saved forms are preserved.'};
  patch={infinitive:command.infinitive.trim(),english:command.english.trim(),...(!old?{conjugations:{}}:{})};
 }else{
  if(!valid(command.word,160)||!Array.isArray(command.synonyms)||!command.synonyms.length||command.synonyms.length>50||command.synonyms.some(s=>!valid(s,160)))return {error:'Enter a word and 1–50 synonyms, each up to 160 characters.'};
  patch={word:command.word.trim(),synonyms:[...new Map(command.synonyms.map(s=>[normalized(s),s.trim()])).values()]};
 }
 const entry=old?{...old,...patch}:{id:crypto.randomUUID(),subjectId:command.subjectId,addedDate:today,...(command.kind==='synonyms'?{}:{source:'manual'}),...patch};
 return {snapshot:{...snapshot,[field]:old?rows.map(row=>row===old?entry:row):[...rows,entry]}};
}
