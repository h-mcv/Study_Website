import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {caoPoints,gradePoints} from '../cao/points.ts';
type ExamPointsRow={id:string;name:string;grade:string;points:number|null;bonus:boolean;counted:boolean};
export type ExamPoints={status:'ready'|'pending'|'review';rows:ExamPointsRow[];done:number;total:number|null;countedCount:number};
const rows=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
export function examPoints(snapshot:LegacyStudySnapshot,examId:string,includeSchoolPeriods=false):ExamPoints|null{
 const exams=rows(snapshot.exams).filter(e=>isRecord(e)&&e.id===examId);
 const exam=exams.length===1&&isRecord(exams[0])?exams[0]:null;
 if(!exam||exam.assessmentType==='test'||exam.historical===true||(!includeSchoolPeriods&&!['lc','mock'].includes(String(exam.kind)))||!Array.isArray(exam.sittings)||!exam.sittings.length)return null;
 const subjects=rows(snapshot.subjects),result:ExamPointsRow[]=[],seen=new Set<string>();
 let done=0,invalid=false,mathsCount=0;
 for(const [index,sitting] of exam.sittings.entries()){
  if(!isRecord(sitting)){invalid=true;continue;}
  const id=typeof sitting.subjectId==='string'?sitting.subjectId:'';
  if(!id||seen.has(id))invalid=true;seen.add(id);
  const matches=subjects.filter(s=>isRecord(s)&&s.id===id);
  const subject=matches.length===1&&isRecord(matches[0])?matches[0]:null;
  if(matches.length>1)invalid=true;
  const name=typeof sitting.subjectName==='string'&&sitting.subjectName.trim()?sitting.subjectName:typeof subject?.name==='string'?subject.name:'Subject';
  const recorded=isRecord(sitting.result)?sitting.result:null;
  if(sitting.result!=null)done++;
  const grade=recorded?.markingType==='lc'&&typeof recorded.level==='string'&&typeof recorded.band==='number'&&Number.isInteger(recorded.band)?recorded.level+recorded.band:'';
  const known=Object.hasOwn(caoPoints,grade),maths=subject?.taxonomyId==='maths',bonus=maths&&/^H[1-6]$/.test(grade);
  if(maths)mathsCount++;
  if(sitting.result!=null&&!known)invalid=true;
  result.push({id:id||'unavailable-'+index,name,grade:known?grade:'',points:known?gradePoints(grade,maths):null,bonus,counted:false});
 }
 if(mathsCount>1||result.length!==exam.sittings.length)invalid=true;
 const status=invalid?'review':done!==exam.sittings.length?'pending':'ready';
 if(status!=='ready')return {status,rows:result,done,total:null,countedCount:0};
 const eligible=result.map((row,index)=>({row,index})).sort((a,b)=>(b.row.points??0)-(a.row.points??0)||a.index-b.index).slice(0,6);
 const counted=new Set(eligible.map(x=>x.index));
 return {status,done,rows:result.map((row,index)=>({...row,counted:counted.has(index)})),total:eligible.reduce((n,x)=>n+(x.row.points??0),0),countedCount:eligible.length};
}
export function examPointsLabel(result:ExamPoints){return result.status==='ready'?result.total+' pts':result.status==='pending'?'Awaiting results':'Review results';}
