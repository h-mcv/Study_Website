import {isRecord,type LegacyStudySnapshot} from './legacy-snapshot.ts';
export const subjectCategories=['stem','language','humanities','practical','other'] as const;
export type SubjectCategory=typeof subjectCategories[number];
export const subjectLevels=['H','O','F','common',''] as const;
export type SubjectLevel=typeof subjectLevels[number];
export const subjectTaxonomy:readonly {id:string;name:string;category:SubjectCategory;aliases:readonly string[]}[]=[
 {
  "id": "maths",
  "name": "Mathematics",
  "category": "stem",
  "aliases": [
   "maths",
   "math",
   "mathematics"
  ]
 },
 {
  "id": "applied-maths",
  "name": "Applied Mathematics",
  "category": "stem",
  "aliases": [
   "applied maths",
   "applied math",
   "applied mathematics"
  ]
 },
 {
  "id": "physics",
  "name": "Physics",
  "category": "stem",
  "aliases": [
   "physics"
  ]
 },
 {
  "id": "chemistry",
  "name": "Chemistry",
  "category": "stem",
  "aliases": [
   "chemistry",
   "chem"
  ]
 },
 {
  "id": "physics-chemistry",
  "name": "Physics & Chemistry",
  "category": "stem",
  "aliases": [
   "physics and chemistry",
   "physics & chemistry",
   "phys chem"
  ]
 },
 {
  "id": "biology",
  "name": "Biology",
  "category": "stem",
  "aliases": [
   "biology",
   "bio"
  ]
 },
 {
  "id": "science",
  "name": "Science",
  "category": "stem",
  "aliases": [
   "science"
  ]
 },
 {
  "id": "agricultural-science",
  "name": "Agricultural Science",
  "category": "stem",
  "aliases": [
   "agricultural science",
   "ag science",
   "agri science"
  ]
 },
 {
  "id": "engineering",
  "name": "Engineering",
  "category": "stem",
  "aliases": [
   "engineering"
  ]
 },
 {
  "id": "construction-studies",
  "name": "Construction Studies",
  "category": "stem",
  "aliases": [
   "construction studies",
   "construction"
  ]
 },
 {
  "id": "dcg",
  "name": "Design & Communication Graphics",
  "category": "stem",
  "aliases": [
   "design and communication graphics",
   "design & communication graphics",
   "dcg",
   "technical graphics"
  ]
 },
 {
  "id": "technology",
  "name": "Technology",
  "category": "stem",
  "aliases": [
   "technology",
   "tech"
  ]
 },
 {
  "id": "computer-science",
  "name": "Computer Science",
  "category": "stem",
  "aliases": [
   "computer science",
   "comp sci",
   "computing"
  ]
 },
 {
  "id": "english",
  "name": "English",
  "category": "language",
  "aliases": [
   "english"
  ]
 },
 {
  "id": "irish",
  "name": "Irish",
  "category": "language",
  "aliases": [
   "irish",
   "gaeilge"
  ]
 },
 {
  "id": "french",
  "name": "French",
  "category": "language",
  "aliases": [
   "french"
  ]
 },
 {
  "id": "german",
  "name": "German",
  "category": "language",
  "aliases": [
   "german"
  ]
 },
 {
  "id": "spanish",
  "name": "Spanish",
  "category": "language",
  "aliases": [
   "spanish"
  ]
 },
 {
  "id": "italian",
  "name": "Italian",
  "category": "language",
  "aliases": [
   "italian"
  ]
 },
 {
  "id": "japanese",
  "name": "Japanese",
  "category": "language",
  "aliases": [
   "japanese"
  ]
 },
 {
  "id": "mandarin",
  "name": "Mandarin Chinese",
  "category": "language",
  "aliases": [
   "mandarin",
   "chinese"
  ]
 },
 {
  "id": "latin",
  "name": "Latin",
  "category": "language",
  "aliases": [
   "latin"
  ]
 },
 {
  "id": "ancient-greek",
  "name": "Ancient Greek",
  "category": "language",
  "aliases": [
   "ancient greek",
   "greek"
  ]
 },
 {
  "id": "lote",
  "name": "LOTE (Language Other Than English)",
  "category": "language",
  "aliases": [
   "lote"
  ]
 },
 {
  "id": "history",
  "name": "History",
  "category": "humanities",
  "aliases": [
   "history"
  ]
 },
 {
  "id": "geography",
  "name": "Geography",
  "category": "humanities",
  "aliases": [
   "geography",
   "geo"
  ]
 },
 {
  "id": "business",
  "name": "Business Studies",
  "category": "humanities",
  "aliases": [
   "business studies",
   "business"
  ]
 },
 {
  "id": "accounting",
  "name": "Accounting",
  "category": "humanities",
  "aliases": [
   "accounting"
  ]
 },
 {
  "id": "economics",
  "name": "Economics",
  "category": "humanities",
  "aliases": [
   "economics",
   "econ"
  ]
 },
 {
  "id": "politics-society",
  "name": "Politics & Society",
  "category": "humanities",
  "aliases": [
   "politics and society",
   "politics & society",
   "politics"
  ]
 },
 {
  "id": "classical-studies",
  "name": "Classical Studies",
  "category": "humanities",
  "aliases": [
   "classical studies",
   "classics"
  ]
 },
 {
  "id": "religious-education",
  "name": "Religious Education",
  "category": "humanities",
  "aliases": [
   "religious education",
   "religion",
   "re"
  ]
 },
 {
  "id": "cspe",
  "name": "CSPE",
  "category": "humanities",
  "aliases": [
   "cspe",
   "civic social and political education"
  ]
 },
 {
  "id": "philosophy",
  "name": "Philosophy",
  "category": "humanities",
  "aliases": [
   "philosophy"
  ]
 },
 {
  "id": "art",
  "name": "Art",
  "category": "practical",
  "aliases": [
   "art",
   "art craft design"
  ]
 },
 {
  "id": "music",
  "name": "Music",
  "category": "practical",
  "aliases": [
   "music"
  ]
 },
 {
  "id": "home-economics",
  "name": "Home Economics",
  "category": "practical",
  "aliases": [
   "home economics",
   "home ec"
  ]
 },
 {
  "id": "materials-tech-wood",
  "name": "Materials Technology (Wood)",
  "category": "practical",
  "aliases": [
   "materials technology wood",
   "woodwork",
   "materials technology"
  ]
 },
 {
  "id": "metalwork",
  "name": "Metalwork",
  "category": "practical",
  "aliases": [
   "metalwork",
   "metal work"
  ]
 },
 {
  "id": "drama",
  "name": "Drama",
  "category": "practical",
  "aliases": [
   "drama"
  ]
 },
 {
  "id": "lcvp",
  "name": "LCVP",
  "category": "practical",
  "aliases": [
   "lcvp",
   "link modules"
  ]
 },
 {
  "id": "pe",
  "name": "Physical Education",
  "category": "other",
  "aliases": [
   "pe",
   "physical education",
   "pdhpe"
  ]
 },
 {
  "id": "sphe",
  "name": "SPHE",
  "category": "other",
  "aliases": [
   "sphe",
   "social personal and health education"
  ]
 },
 {
  "id": "ess",
  "name": "Environmental & Social Studies",
  "category": "other",
  "aliases": [
   "environmental and social studies",
   "ess"
  ]
 }
];
export const subjectNameKey=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
export function classifySubject(name:string){
 const key=subjectNameKey(name);
 const exact=subjectTaxonomy.filter(s=>[s.id,s.name,...s.aliases].some(a=>subjectNameKey(a)===key));
 return exact.length===1?exact[0]:undefined;
}
export type SubjectProfile={id:string;name:string;category:SubjectCategory;taxonomyId:string;level:SubjectLevel;active:boolean;examSubject:boolean;target:number;color:string};
export type SubjectChanges={name:string;category:SubjectCategory;taxonomyId:string;level:SubjectLevel;active:boolean;examSubject:boolean;target:number;color:string};
export function readSubjectProfile(row:Readonly<Record<string,unknown>> & {id:string}):SubjectProfile {
 const name=typeof row.name==='string'?row.name:'';
 const matched=classifySubject(name);
 const category=subjectCategories.find(x=>x===row.category)??matched?.category??'other';
 return {id:row.id,name,category,taxonomyId:typeof row.taxonomyId==='string'?row.taxonomyId:matched?.id??'',level:subjectLevels.find(x=>x===row.level)??'',active:row.active!==false,examSubject:row.examSubject!==false,target:typeof row.target==='number'&&Number.isInteger(row.target)&&row.target>=0&&row.target<=10080?row.target:60,color:typeof row.color==='string'&&/^#[0-9a-f]{6}$/i.test(row.color)?row.color:'#335CFF'};
}
export function makeSubject(name:string,id:string){
 const tax=classifySubject(name);
 return {id,name:name.trim(),active:true,examSubject:true,category:tax?.category??'other',taxonomyId:tax?.id??'',target:60,lastReview:'',color:'#335CFF'};
}
export function linkClassSubject(snapshot:LegacyStudySnapshot,title:string,explicitId:string){
 if(explicitId)return {snapshot,subjectId:explicitId};
 if(snapshot.subjects!==undefined&&!Array.isArray(snapshot.subjects))return {error:'Saved subjects need recovery.'};
 const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects:[];
 const found=subjects.filter(s=>isRecord(s)&&typeof s.name==='string'&&subjectNameKey(s.name)===subjectNameKey(title));
 if(found.length>1)return {error:'Several saved subjects have this name. Select the intended subject.'};
 if(found.length===1){const row=found[0];if(!isRecord(row)||typeof row.id!=='string'||!row.id||subjects.filter(s=>isRecord(s)&&s.id===row.id).length!==1)return {error:'Saved subject identity needs recovery.'};return {snapshot,subjectId:row.id};}
 const subject=makeSubject(title,crypto.randomUUID());return {snapshot:{...snapshot,subjects:[...subjects,subject]},subjectId:subject.id};
}
export function editSubjectProfile(snapshot:LegacyStudySnapshot,id:string,changes:SubjectChanges){
 if(!Array.isArray(snapshot.subjects))return {error:'Saved subjects need recovery.'};
 const matches=snapshot.subjects.filter(s=>isRecord(s)&&s.id===id);
 const old=matches[0];
 if(matches.length!==1||!isRecord(old))return {error:'This subject is unavailable.'};
 if(!changes||typeof changes.name!=='string'||!changes.name.trim()||changes.name.length>160||!subjectCategories.includes(changes.category)||!subjectLevels.includes(changes.level)
 ||typeof changes.taxonomyId!=='string'||(changes.taxonomyId!==''&&changes.taxonomyId!==old.taxonomyId&&!subjectTaxonomy.some(t=>t.id===changes.taxonomyId))
 ||typeof changes.active!=='boolean'||typeof changes.examSubject!=='boolean'||!Number.isInteger(changes.target)||changes.target<0||changes.target>10080||!/^#[0-9a-f]{6}$/i.test(changes.color))
 return {error:'Choose valid subject details.'};
 if(snapshot.subjects.some(s=>s!==old&&isRecord(s)&&typeof s.name==='string'&&subjectNameKey(s.name)===subjectNameKey(changes.name)))return {error:'Another subject already has this name.'};
 if(snapshot.events!==undefined&&!Array.isArray(snapshot.events))return {error:'Saved timetable needs recovery.'};
 const events=Array.isArray(snapshot.events)?snapshot.events:undefined;
 const {category,taxonomyId,level,active,examSubject,target,color}=changes;
 const next={...old,name:changes.name.trim(),category,taxonomyId,level,active,examSubject,target,color};
 return {snapshot:{...snapshot,subjects:snapshot.subjects.map(s=>s===old?next:s),...(events?{events:events.map(e=>isRecord(e)&&e.type==='class'&&e.subjectId===id&&old.color!==changes.color?{...e,color:changes.color}:e)}:{})}};
}
