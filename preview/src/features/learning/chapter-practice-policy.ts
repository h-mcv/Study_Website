import {independentMaterialAttempt,materialAttemptMatchesScope,type StudyMaterials} from './study-materials.ts';
import {dateKey,daysTo} from '../exam-prep/prep-model.ts';
import {sectionPracticeMethods,workedExample,type PracticeMethod} from './subject-practice-methods.ts';
type Input={subjectId:string;sectionId:string;date:string;materials:StudyMaterials|null|undefined;lastMethod?:string|undefined;lastMethodDate?:string|undefined;topicLabels?:readonly string[]|undefined};
const dateOf=(at:number)=>{const d=new Date(at);return Number.isFinite(d.getTime())?dateKey(d):null;};
const formats:Record<string,string[]>={recall:['recall','explain'],formula:['recall','problem','exercise'],calculation:['problem','accounting','economics','exercise'],reading:['source','exercise'],analysis:['explain','essay','economics','source'],timing:['exercise'],forgotten:['recall','explain']};
/** Evidence-based recommendation for independent chapter practice.
 * Only exact single-section bindings; repeated estimated errors or a teacher
 * recorded forgotten requirement. A self-check is practice history, not mastery. */
export function rankChapterMethods(methods:readonly PracticeMethod[],input:Input){
 const recentMethod=input.lastMethodDate&&input.lastMethodDate<=input.date&&daysTo(input.date,input.lastMethodDate)<=30?input.lastMethod:undefined;
 const sectionPlan=sectionPracticeMethods(methods,input.topicLabels??[],recentMethod);
 const baseline=sectionPlan.methods;
 const fallback={methods:baseline,repair:false,reason:recentMethod==='worked-example'?'Follow supported instruction with a fresh independent task on this section. Completion of a worked example is not evidence of mastery.':sectionPlan.matched?'Choose a method relevant to the explicit section labels. A different method is preferred only when another relevant purpose is supported.':'Use the subject-relevant starting method; no specific recent weakness or alternative method has been established.'};
 const library=input.materials;if(!library)return fallback;
 const owners=new Set(library.materials.filter(m=>m.subjectId===input.subjectId).map(m=>m.id));
 const teacherSources=new Set(library.materials.filter(m=>m.subjectId===input.subjectId&&m.kind==='school-exam').map(m=>m.id));
 const questions=new Map(library.questions.filter(q=>!q.objectiveTask&&!q.rubric&&owners.has(q.materialId)&&q.sectionIds.length===1&&q.sectionIds[0]===input.sectionId).map(q=>[q.id,q]));
 const observations=new Map<string,{date:string;score:number;kind:string}>();
 const seen=new Set<string>();
 const rows=library.attempts.filter(a=>questions.has(a.questionId)).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
 for(const a of rows){
  const q=questions.get(a.questionId)!,d=dateOf(a.at);
  if(!d||d>input.date||a.at<q.reviewedAt)continue;
  const key=JSON.stringify([q.id,d]);if(seen.has(key))continue;seen.add(key);
  if(!independentMaterialAttempt(a)||!materialAttemptMatchesScope(a,q))continue;
  observations.set(q.id+':'+d,{date:d,score:a.feedback.earned/a.feedback.max,kind:a.feedback.mistakeType});
 }
 const recent=[...observations.values()].filter(r=>daysTo(input.date,r.date)<=30&&(!input.lastMethodDate||input.lastMethodDate>input.date||r.date>input.lastMethodDate)).sort((a,b)=>b.date.localeCompare(a.date));
 const dates=[...new Set(recent.map(r=>r.date))].slice(0,2);
 const lastTwo=dates.flatMap(date=>{const rows=recent.filter(r=>r.date===date);return rows.every(r=>r.kind===rows[0]!.kind&&r.score<.85)?[{...rows[0]!,score:Math.max(...rows.map(r=>r.score))}]:[];});
 let target:string|undefined,reason:string|undefined;
 if(lastTwo.length===2&&lastTwo.every(r=>r.score<.85&&r.kind===lastTwo[0]!.kind)&&formats[lastTwo[0]!.kind]){
  target=lastTwo[0]!.kind;reason='Two spaced independent attempts had the same estimated '+target+' weakness in this exact section. Practise that skill; AI marks remain provisional.';
 }else if(!recent.length){
  const teacher=[...questions.values()].find(q=>teacherSources.has(q.materialId)&&q.teacherMarks!==null&&q.maxMarks!==null&&q.teacherMarks/q.maxMarks<.85&&q.losses.some(l=>l.category==='forgotten')&&dateOf(q.reviewedAt)&&dateOf(q.reviewedAt)!<=input.date&&daysTo(input.date,dateOf(q.reviewedAt)!)<=30&&(!input.lastMethodDate||input.lastMethodDate>input.date||dateOf(q.reviewedAt)!>input.lastMethodDate)&&!rows.some(a=>a.questionId===q.id&&a.at>=q.reviewedAt));
  if(teacher){target='forgotten';reason='A reviewed school assessment recorded forgotten content in this exact section. Retrieve and explain it before applying it again.';}
 }
 // Severe recurring difficulty with a method or reasoning calls for
 // supported instruction, rather than another unsupported assessment.
 // Require two distinct recent days with the same estimated weakness.
 if(target&&['calculation','formula','analysis','reading'].includes(target)&&lastTwo.length===2&&lastTwo.every(r=>r.score<.5)){
  return {methods:[workedExample,...baseline],repair:true,reason:'Two spaced independent attempts had substantial estimated '+target+' difficulty. Study a trusted worked example or model, then reconstruct a step. This is supported learning, not an assessment.'};
 }
 const first=target&&formats[target]?.map(id=>baseline.find(m=>m.id===id)).find(Boolean);
 if(!first||!reason)return fallback;
 return {methods:[first,...baseline.filter(m=>m.id!==first.id)],repair:true,reason};
}
