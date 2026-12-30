// The question bank is written by scripts/exam-crops/questions.py. It holds
// positions on the original SEC papers, not copies of them.
import catalogueJson from './bank/catalogue.json' with {type:'json'};
import {bankFiles} from './bank/files.ts';

export type Cycle='lc'|'jc';
/** [page from 1, left, top, right, bottom] in percent of the page, from the top left. */
export type Region=readonly number[];
/** One part of a question, kept so study mode can ask it on its own. */
export type Part={id:string;label:string;r:Region[];s:Region[];t:number[];x:string;audio?:1;needs?:1};
export type Question={id:string;year:number;level:string;paper:string;scheme:string;title:string;r:Region[];s:Region[];parts:Part[];x:string;section?:string;marks?:number;material?:'map'|'booklet'|'sheet';course?:'new'};
export type CatalogueRow={cycle:Cycle;subject:string;file:string;count:number;oldCourse:boolean;levels:Record<string,string[]>};
export type Subject=CatalogueRow&{topics:string[];questions:Question[]};
/** Anything that can be shown, answered or printed: a whole question or one part. */
export type BankItem={id:string;cycle:Cycle;subject:string;year:number;level:string;paper:string;scheme:string;label:string;ref:string;topics:string[];r:Region[];s:Region[]};

export const catalogue=catalogueJson as CatalogueRow[];

const archivePath=/^(lc|jc)\/[a-z0-9-]+\/\d{4}\/(sec-marking-schemes\/)?[A-Za-z0-9_-]+\.pdf$/;
export const validPath=(path:string)=>archivePath.test(path);
export const validRegion=(r:Region)=>r.length===5&&r.every(Number.isFinite)&&Number.isInteger(r[0])&&r[0]!>=1&&r[0]!<=200
 &&r[1]!>=0&&r[2]!>=0&&r[3]!<=100&&r[4]!<=100&&r[3]!>r[1]!&&r[4]!>r[2]!;

export async function loadSubject(row:CatalogueRow):Promise<Subject>{
 const load=bankFiles[row.file];
 if(!load)throw Error('Unknown subject');
 const data=(await load()).default as {topics:string[];questions:Question[]};
 return {...row,...data};
}

/** Subjects arrive as archive IDs, account taxonomy IDs or plain names. */
export function findSubject(cycle:string,subject:string){
 const wanted=({maths:'mathematics','physics-chemistry':'physics and chemistry','irish-t1':'irish',cspe:'cspe'} as Record<string,string>)[subject]
  ??subject.toLowerCase().replace(/-{2,}.*$/,'').replaceAll('-',' ');
 return catalogue.find(row=>row.cycle===cycle&&row.subject===wanted);
}
const order=['higher','ordinary','foundation','common'];
export const levelsOf=(row:CatalogueRow)=>Object.keys(row.levels).sort((a,b)=>order.indexOf(a)-order.indexOf(b));

export const title=(v:string)=>v==='lc'?'Leaving Certificate':v==='jc'?'Junior Cycle':v.charAt(0).toUpperCase()+v.slice(1);
export const paperName=(path:string)=>path.includes('paper-one')?'Paper 1':path.includes('paper-two')?'Paper 2':'';
export const questionLabel=(q:Question)=>[String(q.year),q.section||paperName(q.paper),q.title].filter(Boolean).join(' · ');

const named=(data:Pick<Subject,'topics'>,indices:number[])=>indices.flatMap(i=>data.topics[i]??[]);
export const partTopics=(data:Pick<Subject,'topics'>,part:Part)=>named(data,part.t);
export const questionTopics=(data:Pick<Subject,'topics'>,q:Question)=>[...new Set(q.parts.flatMap(part=>partTopics(data,part)))];
export const matchingParts=(data:Pick<Subject,'topics'>,q:Question,topic:string)=>q.parts.filter(part=>partTopics(data,part).includes(topic));

export function itemFor(data:Subject,q:Question,part?:Part):BankItem{
 const single=part&&q.parts.length>1?part:undefined;
 const suffix=single?' ('+single.label.replace(/^\(|\)$|\.$/g,'')+')':'';
 return {id:part?part.id:q.id,cycle:data.cycle,subject:data.subject,year:q.year,level:q.level,paper:q.paper,scheme:q.scheme,
  label:questionLabel(q)+suffix,ref:(q.title+suffix).slice(0,100),
  topics:part?partTopics(data,part):questionTopics(data,q),r:part?part.r:q.r,s:part?part.s:q.s};
}

export type Filters={level:string;topic?:string;year?:string;course?:string;query?:string};
const plain=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ').trim();
export function filterQuestions(data:Subject,{level,topic,year,course,query}:Filters){
 const words=plain(query??'').split(' ').filter(Boolean);
 return data.questions.filter(q=>(!level||q.level===level)
  &&(!year||String(q.year)===year)
  &&(!course||(q.course??'old')===course)
  &&(!topic||matchingParts(data,q,topic).length>0)
  &&(!words.length||words.every(word=>plain([questionLabel(q),q.x,...q.parts.map(p=>p.x),...questionTopics(data,q)].join(' ')).includes(word))));
}
/** The level's own topic list in its published order, with how many questions each has. */
export function topicCounts(data:Subject,level:string,questions:readonly Question[]){
 const names=level?data.levels[level]??[]:data.topics;
 return names.map(name=>({name,count:questions.filter(q=>(!level||q.level===level)&&matchingParts(data,q,name).length>0).length}));
}

const words=(text:string)=>plain(text).replace(/[^a-z0-9 ]+/g,' ').split(' ')
 .filter(w=>w.length>2&&!['and','the','for','with'].includes(w)).map(w=>w.length>3?w.replace(/s$/,''):w);
/** The listed topics that a chapter, activity or saved-link name may refer to.
 * A broad name such as "Algebra" gives every topic under it. */
export function matchTopics(names:readonly string[],text:string):string[]{
 const bare=(value:string)=>words(value).join(' ');
 const wanted=bare(text);
 if(!wanted)return [];
 const exact=names.find(name=>bare(name)===wanted);
 if(exact)return [exact];
 const have=new Set(words(text));
 const within=names.filter(name=>{const own=new Set(words(name));return [...have].every(w=>own.has(w));});
 if(within.length)return within;
 let best:string[]=[],score=0;
 for(const name of names){
  const own=words(name),shared=own.filter(w=>have.has(w)).length;
  if(!shared)continue;
  // Half of one name has to be in the other, so one common word is not enough.
  const value=shared/own.length+shared/have.size;
  if(value>score){best=[name];score=value;}
 }
 return score>=.75?best:[];
}
/** The one topic a name refers to, when there is no doubt. */
export function matchTopic(names:readonly string[],text:string){
 const found=matchTopics(names,text);
 return found.length===1?found[0]:undefined;
}

const archive='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
export const fullPaperUrl=(path:string,regions:readonly Region[]=[])=>archive+path+(regions[0]?'#page='+regions[0][0]:'');
export function materialNote(q:Pick<Question,'material'>){
 if(q.material==='sheet')return 'This question uses a text printed on a separate sheet, which is not in the archive.';
 if(q.material==='map')return 'This question uses a map or photograph printed separately, which is not in the archive.';
 if(q.material==='booklet')return 'This question uses a separate source booklet, which is not in the archive.';
 return '';
}

/** Small lists of question IDs kept on this browser. Anything unexpected is dropped. */
export function readIds(key:string):string[]{
 try{
  const raw:unknown=JSON.parse(localStorage.getItem(key)??'[]');
  return Array.isArray(raw)?raw.filter((id):id is string=>typeof id==='string'&&/^[a-f0-9]{24}$/.test(id)).slice(-5000):[];
 }catch{return [];}
}
export function writeIds(key:string,ids:readonly string[]){
 try{localStorage.setItem(key,JSON.stringify(ids.slice(-5000)));}catch{/* Storage is optional. */}
}
