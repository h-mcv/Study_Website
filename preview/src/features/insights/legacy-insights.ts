import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { addDays, readDate } from '../planner/planner-model.ts';

type RecordValue=Readonly<Record<string,unknown>>;
const rows=(value:unknown):readonly unknown[]=>Array.isArray(value)?value:[];
const text=(value:unknown)=>typeof value==='string'?value.trim().slice(0,200):'';
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);
const caoPoints:Readonly<Record<string,number>>={H1:100,H2:88,H3:77,H4:66,H5:56,H6:46,H7:37,H8:0,O1:56,O2:46,O3:37,O4:28,O5:20,O6:12,O7:0,O8:0};
const lcMidpoints=[95,84.5,74.5,64.5,54.5,44.5,34.5,14.5];
const jcMidpoints:Readonly<Record<string,number>>={distinction:92.5,higherMerit:77,merit:62,achieved:47,partiallyAchieved:29.5,notGraded:9.5};
const letterMidpoints:Readonly<Record<string,number>>={A:92,B:82,C:72,D:62,E:52,F:35};
const examKinds:Readonly<Record<string,string>>={christmas:'Christmas exams',summer:'Summer exams',mock:'Mock exams',jc:'Junior Cert',lc:'Leaving Certificate'};
export type ResultObservation={id:string;subjectId:string;subject:string;date:string;dateEstimated:boolean;label:string;percent:number;estimated:boolean;source:'exam'|'paper';loggedMinutes:number|null};

export function resultPercent(value:unknown):{percent:number;estimated:boolean}|null{
 if(!isRecord(value))return null;
 if(value.percent!==null&&value.percent!==undefined)return finite(value.percent)&&value.percent>=0&&value.percent<=100?{percent:value.percent,estimated:false}:null;
 let estimate:number|undefined;
 if(value.markingType==='lc'&&typeof value.band==='number'&&Number.isInteger(value.band))estimate=lcMidpoints[value.band-1];
 else if(value.markingType==='jc'&&typeof value.jcGrade==='string'&&Object.hasOwn(jcMidpoints,value.jcGrade))estimate=jcMidpoints[value.jcGrade];
 else if(value.markingType==='letter'&&typeof value.letter==='string'&&Object.hasOwn(letterMidpoints,value.letter))estimate=letterMidpoints[value.letter];
 return estimate===undefined?null:{percent:estimate,estimated:true};
}
function loggedMinutes(plans:unknown,subjectId:string,end:string):number|null{
 if(!isRecord(plans))return null;
 let total=0;
 // Preserve the legacy inclusive window: from end minus 21 days to exam end.
 for(let offset=-21;offset<=0;offset++){
  const date=addDays(end,offset);
  if(!Object.hasOwn(plans,date))continue;
  const plan=plans[date];
  if(!isRecord(plan)||!Array.isArray(plan.blocks)||plan.blocks.length>1000)return null;
  for(const block of plan.blocks){
   if(!isRecord(block)||!Array.isArray(block.items)||block.items.length>1000)return null;
   for(const item of block.items){
    if(!isRecord(item))return null;
    if(item.subjectId!==subjectId||item.logged!==true)continue;
    if(!finite(item.minutes)||item.minutes<0||item.minutes>1440)return null;
    total+=item.minutes;
   }
  }
 }
 return total;
}
function examLabel(exam:RecordValue,subjectName:string){
 if(exam.assessmentType==='test')return text(exam.name)&&text(exam.name)!==subjectName?text(exam.name):(subjectName||'Subject')+' test';
 const kind=text(exam.kind);
 return kind==='other'?text(exam.name)||'Exam':examKinds[kind]??(text(exam.name)||'Exam');
}
export function readLegacyInsights(snapshot:LegacyStudySnapshot){
 const subjects=new Map<string,{name:string;taxonomyId:string}>();
 const duplicates=new Set<string>();
 for(const row of rows(snapshot.subjects)){
  if(!isRecord(row)||!text(row.id)||!text(row.name))continue;
  const id=text(row.id);
  if(subjects.has(id))duplicates.add(id);
  subjects.set(id,{name:text(row.name),taxonomyId:text(row.taxonomyId)});
 }
 for(const id of duplicates)subjects.delete(id);
 const observations:ResultObservation[]=[],cao:{id:string;date:string;label:string;points:number;eligible:number}[]=[];
 let ignored=0,unavailableCao=0;
 const name=(id:string,fallback:unknown)=>subjects.get(id)?.name||text(fallback)||id;
 const exams=rows(snapshot.exams),past=rows(snapshot.pastPapers);
 if(exams.length>5000||past.length>20000)throw RangeError('Saved results exceed preview limits.');
 for(const [index,exam] of exams.entries()){
  if(!isRecord(exam)||!readDate(exam.end)||!Array.isArray(exam.sittings)||exam.sittings.length>1000){ignored++;continue;}
  const date=readDate(exam.end)!;
  const label=examLabel(exam,'');
  const eligible:number[]=[];const subjectIds=new Set<string>();let complete=exam.sittings.length>0;
  for(const [i,sitting] of exam.sittings.entries()){
   if(!isRecord(sitting)||!text(sitting.subjectId)||!isRecord(sitting.result)){complete=false;continue;}
   const subjectId=text(sitting.subjectId),subject=name(subjectId,sitting.subjectName);
   const p=resultPercent(sitting.result);
   if(p)observations.push({id:'exam:'+index+':'+i,subjectId,subject,date,dateEstimated:false,label:examLabel(exam,subject),...p,source:'exam',loggedMinutes:loggedMinutes(snapshot.studyPlans,subjectId,date)});
   else{ignored++;complete=false;}
   if(subjectIds.has(subjectId)||duplicates.has(subjectId))complete=false;
   subjectIds.add(subjectId);
   if(sitting.result.markingType==='lc'){
    const grade=String(sitting.result.level??'')+String(sitting.result.band??'');
    if(!Object.hasOwn(caoPoints,grade)||!subjects.has(subjectId)){complete=false;continue;}
    const points=caoPoints[grade]!;
    eligible.push(points+(subjects.get(subjectId)?.taxonomyId==='maths'&&/^H[1-6]$/.test(grade)?25:0));
   }
  }
  if(exam.kind==='lc'||exam.kind==='mock'){
   if(complete&&eligible.length)cao.push({id:'cao:'+index,date,label,points:eligible.sort((a,b)=>b-a).slice(0,6).reduce((a,b)=>a+b,0),eligible:eligible.length});
   else unavailableCao++;
  }
 }
 for(const [i,paper] of past.entries()){
  if(!isRecord(paper)||!text(paper.subjectId)||!isRecord(paper.result))continue;
  const p=resultPercent(paper.result),stored=readDate(paper.result.recordedDate);
  const fallback=typeof paper.year==='number'&&Number.isInteger(paper.year)?readDate(String(paper.year)+'-06-30'):null;
  const date=stored??fallback;
  if(!p||!date){ignored++;continue;}
  const subjectId=text(paper.subjectId);
  observations.push({id:'paper:'+i,subjectId,subject:name(subjectId,paper.subjectName),date,dateEstimated:!stored,label:String(paper.year??'')+' past paper',...p,source:'paper',loggedMinutes:null});
 }
 if(observations.length>20000)throw RangeError('Saved results exceed preview limits.');
 return {observations:observations.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)),cao:cao.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)),ignored,unavailableCao};
}
