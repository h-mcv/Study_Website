import type {PlannerData} from '../planner/planner-model.ts';
import {chooseStudyActivity,type PreviousStudyActivity,type StudyActivity} from '../learning/study-activities.ts';
import type {ReviewSummary} from '../flashcards/review-summary.ts';
import {materialSectionKey,type SourceQuestion,type Material} from '../learning/study-materials.ts';
import {pastPaperActivity,studiedTopics} from './past-paper-activity.ts';

/** The activities the engine would choose, in order, if each took its suggested
 * time. The first one is exactly what a session would open next, so the plan on
 * screen and the session never disagree. */
export function planStudySession(candidates:readonly StudyActivity[],minutes:number,excluded:ReadonlySet<string>,previous?:PreviousStudyActivity,limit=8):StudyActivity[]{
 const plan:StudyActivity[]=[],skip=new Set(excluded);
 let remaining=minutes,last=previous;
 while(plan.length<limit){
  const next=chooseStudyActivity(candidates,remaining,skip,last);
  if(!next)break;
  plan.push(next);skip.add(next.id);remaining-=next.minutes;last=next;
 }
 return plan;
}

/** Something the student picked from Practise, as opposed to the automatic plan. */
export type PracticeRequest=
 |{type:'material';materialId:string}
 |{type:'mistakes';subjectId?:string}
 |{type:'deck';deckId:string;subjectId:string;title:string}
 |{type:'past';subjectId:string}
 |{type:'cards';subjectId:string;chapterId:string;sectionId:string};

export function materialQuestionActivity(question:SourceQuestion,material:Material):StudyActivity{
 return {id:'material:'+question.id,kind:'material-question',subjectId:material.subjectId,title:question.reference,minutes:question.minutes,minimum:question.minutes,priority:70,essential:false,
  reason:'You chose this from '+material.title,instructions:'Complete the question independently, then check it.',materialQuestionId:question.id,materialReviewedAt:question.reviewedAt,materialScopeKey:materialSectionKey(question.sectionIds)};
}
export function deckActivity(deckId:string,subjectId:string,title:string):StudyActivity{
 return {id:'deck:'+deckId,kind:'flashcard-review',subjectId,title,minutes:10,minimum:5,priority:70,essential:false,reason:'You chose this deck',instructions:'Answer before checking.',deckId};
}
/** Decks that can be tested inside a session: they need cards and a current subject. */
export function testableDecks(data:PlannerData,review:ReviewSummary|undefined){
 if(review?.status!=='ready')return [];
 return review.decks.flatMap(d=>{
  const subjectId=d.planning?.subjectId;
  return d.cards>0&&subjectId&&data.subjects.some(s=>s.id===subjectId)?[{deckId:d.deckId,subjectId,title:d.topic,cards:d.cards,due:d.playableDue??d.due}]:[];
 }).sort((a,b)=>b.due-a.due||a.title.localeCompare(b.title));
}
export function cardMakingActivity(data:PlannerData,subjectId:string,chapterId:string,sectionId:string):StudyActivity|null{
 const chapter=data.learningCoverage?.chapters.find(c=>c.id===chapterId&&c.subjectId===subjectId),section=chapter?.sections.find(s=>s.id===sectionId);
 return chapter&&section&&section.status!=='unseen'?{id:'create:'+section.id,kind:'flashcard-create',subjectId,chapterId,sectionId,title:'Cards for '+section.title,minutes:10,minimum:5,priority:60,essential:false,
  reason:'You chose this section',instructions:'Write one clear question for each fact worth remembering.'}:null;
}

/** Lost marks on a school test and not yet redone well. */
export function mistakeQuestions(data:PlannerData,subjectId?:string){
 const library=data.studyMaterials;
 if(!library)return [];
 return library.questions.flatMap(question=>{
  const material=library.materials.find(m=>m.id===question.materialId);
  if(!material||material.kind!=='school-exam'||subjectId&&material.subjectId!==subjectId||question.teacherMarks===null||question.maxMarks===null||question.teacherMarks>=question.maxMarks)return [];
  const latest=library.attempts.filter(a=>a.questionId===question.id).sort((a,b)=>b.at-a.at)[0];
  if(latest&&!latest.disputed&&latest.assistance==='none'&&latest.feedback.earned/latest.feedback.max>=.85)return [];
  return [{question,material,lost:question.maxMarks-question.teacherMarks}];
 }).sort((a,b)=>b.lost-a.lost||a.question.id.localeCompare(b.question.id));
}

export function practiceQueue(data:PlannerData,request:PracticeRequest):StudyActivity[]{
 const library=data.studyMaterials;
 if(request.type==='deck')return [deckActivity(request.deckId,request.subjectId,request.title)];
 if(request.type==='cards'){const row=cardMakingActivity(data,request.subjectId,request.chapterId,request.sectionId);return row?[row]:[];}
 if(request.type==='past'){
  const name=data.subjects.find(s=>s.id===request.subjectId)?.name;
  return name?[pastPaperActivity(request.subjectId,name,studiedTopics(data,request.subjectId),'You chose past paper practice')]:[];
 }
 if(request.type==='mistakes')return mistakeQuestions(data,request.subjectId).slice(0,20).map(r=>materialQuestionActivity(r.question,r.material));
 const material=library?.materials.find(m=>m.id===request.materialId);
 if(!library||!material||!data.subjects.some(s=>s.id===material.subjectId))return [];
 // Least recently tried first, never-tried before all of them.
 const last=(id:string)=>Math.max(0,...library.attempts.filter(a=>a.questionId===id).map(a=>a.at));
 return library.questions.filter(q=>q.materialId===material.id).sort((a,b)=>last(a.id)-last(b.id)).slice(0,30).map(q=>materialQuestionActivity(q,material));
}

/** Rebuild one queued activity, from the current data, at any point in a session. */
export function queuedActivity(data:PlannerData,review:ReviewSummary|undefined,id:string,candidates:readonly StudyActivity[]):StudyActivity|null{
 const at=id.indexOf(':'),type=id.slice(0,at),key=id.slice(at+1);
 if(type==='material'){
  const question=data.studyMaterials?.questions.find(q=>q.id===key),material=question&&data.studyMaterials?.materials.find(m=>m.id===question.materialId);
  return question&&material?materialQuestionActivity(question,material):null;
 }
 // A chosen deck reads as the student's own choice, not as a scheduled review.
 if(type==='deck'){const deck=testableDecks(data,review).find(d=>d.deckId===key);if(deck)return deckActivity(deck.deckId,deck.subjectId,deck.title);}
 const existing=candidates.find(a=>a.id===id);
 if(existing)return existing;
 if(type==='past'){
  const name=data.subjects.find(s=>s.id===key)?.name;
  return name?pastPaperActivity(key,name,studiedTopics(data,key)):null;
 }
 if(type==='create')for(const chapter of data.learningCoverage?.chapters??[])if(chapter.sections.some(s=>s.id===key))return cardMakingActivity(data,chapter.subjectId,chapter.id,key);
 return null;
}

export type ActivityTone='cards'|'question'|'exam'|'mistake'|'work'|'learn';
/** What the student calls each kind of activity. */
export function activityKind(data:PlannerData,activity:StudyActivity):{label:string;tone:ActivityTone}{
 switch(activity.kind){
  case 'flashcard-review':return {label:'Flashcard test',tone:'cards'};
  case 'flashcard-create':return {label:'Make flashcards',tone:'cards'};
  case 'flashcard-audit':return {label:'Check your cards',tone:'cards'};
  case 'saved-practice':return {label:'Retry a question',tone:'mistake'};
  case 'chapter-review':return {label:'Chapter practice',tone:'learn'};
  case 'topic-review':return {label:'Topic recall',tone:'learn'};
  case 'exam-prep':return {label:activity.pastPaper?'Past paper question':'Exam preparation',tone:'exam'};
  case 'homework':return {label:'Homework',tone:'work'};
  case 'coursework':return {label:'Coursework',tone:'work'};
  case 'manual':return {label:'Your task',tone:'work'};
  case 'material-question':{
   const question=data.studyMaterials?.questions.find(q=>q.id===activity.materialQuestionId);
   const kind=data.studyMaterials?.materials.find(m=>m.id===question?.materialId)?.kind;
   if(kind==='school-exam')return {label:'School test question',tone:'mistake'};
   if(kind==='sec-paper')return {label:'Exam paper question',tone:'exam'};
   return {label:kind==='textbook'?'Textbook question':kind==='notes'?'Notes question':'Practice question',tone:'question'};
  }
 }
}
/** A heading that names the source without giving away the topic being tested. */
export function activityHeading(data:PlannerData,activity:StudyActivity){
 if(activity.kind!=='material-question')return activity.title.replace(/^Smart Test: /,'');
 const question=data.studyMaterials?.questions.find(q=>q.id===activity.materialQuestionId);
 const material=data.studyMaterials?.materials.find(m=>m.id===question?.materialId);
 return material&&question?material.title+' · '+question.reference:'Practice question';
}
