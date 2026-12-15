import {isRecord,type LegacyStudySnapshot} from '../data/legacy-snapshot.ts';
import {readAssessments} from '../features/assessments/assessment-model.ts';
import {readDate} from '../features/planner/planner-model.ts';

export type StudySearchKind='task'|'subject'|'topic'|'test'|'exam'|'exam-task'|'course';
export type StudySearchRecord={kind:StudySearchKind;id:string;label:string;description:string;subjectId?:string};
export const studySearchLabels:Record<StudySearchKind,string>={task:'Task',subject:'Subject',topic:'Topic',test:'Test',exam:'Exam','exam-task':'Exam Task',course:'CAO Course'};
const categories:Record<string,string>={stem:'STEM / problem-solving',language:'Language',humanities:'Humanities / essay-based',practical:'Practical',other:'Other'};
const validId=(value:unknown):value is string=>typeof value==='string'&&value.length>0&&value.length<=240;
const text=(value:unknown)=>typeof value==='string'?value.slice(0,240):'';
const shortDate=new Intl.DateTimeFormat('en-IE',{day:'numeric',month:'short',timeZone:'UTC'});
const onDate=(value:unknown)=>{const date=readDate(value);return date?shortDate.format(new Date(date+'T00:00:00Z')):'';};

function rows(value:unknown):(Record<string,unknown>&{id:string})[]{
 const list=Array.isArray(value)?value.filter(isRecord):[];
 const ids=new Map<string,number>();
 for(const row of list)if(validId(row.id))ids.set(row.id,(ids.get(row.id)??0)+1);
 return list.flatMap(row=>validId(row.id)&&ids.get(row.id)===1?[{...row,id:row.id}]:[]);
}

export function searchStudyRecords(snapshot:LegacyStudySnapshot,query:string,includeCao:boolean):StudySearchRecord[]{
 const q=query.trim().toLowerCase();
 if(q.length<2)return [];
 const results:StudySearchRecord[]=[];
 const subjects=rows(snapshot.subjects),subjectNames=new Map(subjects.map(row=>[row.id,text(row.name)]));
 function add(kind:StudySearchKind,id:string,label:string,description:string,subjectId?:string,other=''){
  if(label&&results.length<30&&(label.toLowerCase().includes(q)||other.toLowerCase().includes(q)))results.push({kind,id,label,description,...(subjectId?{subjectId}:{})});
 }
 for(const row of rows(snapshot.tasks))add('task',row.id,text(row.title),onDate(row.due));
 for(const row of subjects)if(row.active===true)add('subject',row.id,text(row.name),categories[text(row.category)]??'');
 for(const row of rows(snapshot.classTopics))if(validId(row.subjectId))add('topic',row.id,text(row.label),subjectNames.get(row.subjectId)??'',row.subjectId);
 if(results.length<30){
  const exams=new Map(readAssessments(snapshot).assessments.map(exam=>[exam.id,exam]));
  for(const row of rows(snapshot.exams)){
   const exam=exams.get(row.id);
   if(exam)add(row.assessmentType==='test'?'test':'exam',row.id,exam.name,onDate(row.start));
  }
 }
 for(const row of rows(snapshot.examTasks))add('exam-task',row.id,text(row.title),onDate(row.dueDate));
 if(includeCao)for(const row of rows(snapshot.caoCourses))add('course',row.id,text(row.name),text(row.code),undefined,text(row.code));
 return results;
}
