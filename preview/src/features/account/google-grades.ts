import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate} from '../planner/planner-model.ts';
import type {GoogleGrade} from './google-integrations.ts';

export type SavedGoogleGrade=GoogleGrade&{subjectId:string};
const valid=(value:unknown):value is SavedGoogleGrade=>{
 if(!isRecord(value))return false;
 return typeof value.id==='string'&&value.id.length>0&&value.id.length<=500
  &&typeof value.subjectId==='string'&&value.subjectId.length>0
  &&typeof value.title==='string'&&value.title.trim().length>0&&value.title.length<=160
  &&typeof value.course==='string'&&value.course.length<=160&&!!readDate(value.date)
  &&typeof value.earned==='number'&&Number.isFinite(value.earned)&&value.earned>=0
  &&typeof value.maximum==='number'&&Number.isFinite(value.maximum)&&value.maximum>0;
};
export function readGoogleGrades(snapshot:LegacyStudySnapshot):SavedGoogleGrade[]{
 const data=snapshot.settings.googleClassroomGrades;
 if(!Array.isArray(data))return [];
 const seen=new Set<string>();
 return data.filter(valid).filter(row=>{if(seen.has(row.id))return false;seen.add(row.id);return true;});
}
export function applyGoogleGradeChanges(snapshot:LegacyStudySnapshot,add:SavedGoogleGrade[],remove:string[]=[]){
 const current=snapshot.settings.googleClassroomGrades;
 if(current!==undefined&&(!Array.isArray(current)||current.some(row=>!valid(row))||new Set(current.map(row=>row.id)).size!==current.length))return {error:'Saved Classroom grades need review.'} as const;
 if(!Array.isArray(add)||add.length>100||add.some(row=>!valid(row))||new Set(add.map(row=>row.id)).size!==add.length||!Array.isArray(remove)||remove.length>500||remove.some(id=>typeof id!=='string'))return {error:'Choose a valid batch of Classroom grades.'} as const;
 const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(isRecord):[];
 if(add.some(row=>subjects.filter(subject=>subject.id===row.subjectId&&subject.active!==false).length!==1))return {error:'Choose an active StudyLC subject for each grade.'} as const;
 const rows=new Map(readGoogleGrades(snapshot).map(row=>[row.id,row]));
 for(const id of remove)rows.delete(id);
 for(const row of add)rows.set(row.id,{id:row.id,title:row.title,course:row.course,date:row.date,earned:row.earned,maximum:row.maximum,subjectId:row.subjectId});
 if(rows.size>2000)return {error:'Remove old Classroom grades before adding more.'} as const;
 return {snapshot:{...snapshot,settings:{...snapshot.settings,googleClassroomGrades:[...rows.values()].sort((a,b)=>b.date.localeCompare(a.date))}}};
}
export function googleGradeSummary(rows:readonly SavedGoogleGrade[]){
 const earned=rows.reduce((sum,row)=>sum+row.earned,0),maximum=rows.reduce((sum,row)=>sum+row.maximum,0);
 return {count:rows.length,earned,maximum,percent:maximum>0?100*earned/maximum:null};
}
