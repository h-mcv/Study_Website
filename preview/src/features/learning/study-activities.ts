import type {PlannerData} from '../planner/planner-model.ts';
import {classifySubject} from '../../data/subject-profile.ts';
import type {ReviewSummary} from '../flashcards/review-summary.ts';
import {dateKey,daysTo} from '../exam-prep/prep-model.ts';
import {studyToday} from '../exam-prep/study-signals.ts';
import {coverageAllowsDeck,type ClassCoverage} from './class-coverage.ts';
import {archiveSubjectCompatible} from './archive-subject-scope.ts';
import {materialQuestionEligible,materialSectionKey,materialAttemptCapacity} from './study-materials.ts';
import {materialSelfCheckPolicy} from './material-self-check.ts';
import {materialPracticePolicy,materialTransferBonus} from './material-practice-policy.ts';
import {assessmentTargets,assessmentPracticePriorities,currentAssessmentScope,type AssessmentTarget} from './assessment-scope.ts';
import {sectionDependencyPriorities} from './section-dependencies.ts';
import {reviewedDifficultyPreferences} from './reviewed-difficulty.ts';
import {materialScopeReadiness,synthesisPracticeReady} from './practice-readiness.ts';
import {practiceContrastIndex,contrastingPractice,type PracticeContrast} from './practice-contrast.ts';
import {rankChapterMethods} from './chapter-practice-policy.ts';
import {pastPaperActivity,studiedTopics} from '../study/past-paper-activity.ts';
import {recommendPracticeMethod,recommendGuidedPracticeMethod,subjectPracticeMethods,type PracticeMethod} from './subject-practice-methods.ts';

export type ActivityKind='homework'|'coursework'|'flashcard-review'|'flashcard-create'|'flashcard-audit'|'chapter-review'|'saved-practice'|'material-question'|'topic-review'|'exam-prep'|'manual';
export type StudyActivity={pastPaper?:{hints:string[]};id:string;kind:ActivityKind;subjectId:string;title:string;minutes:number;minimum:number;priority:number;timingBaseMinutes?:number;timingLimited?:true;nonWrittenAssessment?:true;essential:boolean;reason:string;instructions:string;taskId?:string;dueDate?:string;classTopicId?:string;deckId?:string;chapterId?:string;sectionId?:string;plannedItemId?:string;practiceId?:string;materialQuestionId?:string;materialReviewedAt?:number;materialScopeKey?:string;practiceContrasts?:PracticeContrast[];synthesisReady?:true;difficultyPreference?:'entry'|'maintain'|'step-down'|'step-up';practiceMethods?:PracticeMethod[];practiceMethod?:PracticeMethod;practiceReason?:string;assessment?:AssessmentTarget};
/** Recheck the exact chapter/section identity before exposing an activity. */
export function coveredSectionForActivity(coverage:ClassCoverage|null|undefined,subjectId:string,chapterId:string|undefined,sectionId:string|undefined){
 if(!chapterId||!sectionId)return undefined;
 const chapter=coverage?.chapters.find(c=>c.id===chapterId&&c.subjectId===subjectId);
 const section=chapter?.sections.find(s=>s.id===sectionId&&s.status==='covered');
 return chapter&&section?{chapter,section}:undefined;
}
/** Resolve an active material question against current exact source and covered scope. */
function compatibleArchive(data:PlannerData,subjectId:string,archiveKey:string|undefined){
 return !archiveKey||archiveSubjectCompatible(archiveKey,data.subjects.find(s=>s.id===subjectId)?.name??'',data.subjectProfiles?.find(s=>s.id===subjectId));
}
export function materialQuestionForActivity(data:PlannerData,activity:StudyActivity){
 if(activity.kind!=='material-question')return undefined;
 const q=data.studyMaterials?.questions.find(q=>q.id===activity.materialQuestionId);
 const m=q&&data.studyMaterials?.materials.find(m=>m.id===q.materialId);
 if(!q||!m||m.subjectId!==activity.subjectId||!data.subjects.some(s=>s.id===m.subjectId)||q.reviewedAt!==activity.materialReviewedAt||materialSectionKey(q.sectionIds)!==activity.materialScopeKey||!compatibleArchive(data,m.subjectId,q.archive?.subjectKey)||!materialQuestionEligible(q,m,data.learningCoverage))return undefined;
 return q;
}
/** Only familiar, currently reviewed material from this precise covered
 * section can supply an automatic model. Preserve unattempted questions for
 * independent practice. An archive marking scheme is not necessarily a worked
 * example and may need original diagrams; use the existing PDF workflow instead.
 * Never use a student's original workings or an AI-generated workedAnswer.
 */
export function workedExampleForActivity(data:PlannerData,activity:StudyActivity,date:string){
 if(activity.kind!=='chapter-review'||!activity.practiceMethods?.some(m=>m.supported===true)||!coveredSectionForActivity(data.learningCoverage,activity.subjectId,activity.chapterId,activity.sectionId))return undefined;
 const library=data.studyMaterials;if(!library)return undefined;
 const eligible=library.questions.flatMap(question=>{
  const material=library.materials.find(m=>m.id===question.materialId);
  if(!material||material.subjectId!==activity.subjectId||material.permission!=='private-authorised'||question.archive||question.referenceOnly||question.objectiveTask||question.rubric||!question.solution.trim()||question.sectionIds.length!==1||question.sectionIds[0]!==activity.sectionId||!materialQuestionEligible(question,material,data.learningCoverage))return [];
  const reviewedDate=dateKeyForExample(question.reviewedAt);
  if(!reviewedDate||reviewedDate>date)return [];
  const previous=library.attempts.filter(a=>a.questionId===question.id&&a.at>=question.reviewedAt&&dateKeyForExample(a.at)&&dateKeyForExample(a.at)!<=date).sort((a,b)=>b.at-a.at)[0];
  const teacherMarked=material.kind==='school-exam'&&question.teacherMarks!==null;
  if(!previous&&!teacherMarked)return [];
  // A prior estimated attempt establishes familiarity only, not competence.
  // Prefer the latest familiar question; use the reviewed solution, not its mark.
  return [{question,material,lastExposure:previous?.at??question.reviewedAt}];
 });
 const chosen=eligible.sort((a,b)=>b.lastExposure-a.lastExposure||a.question.id.localeCompare(b.question.id))[0];
 return chosen?{question:chosen.question,material:chosen.material}:undefined;
}
const dateKeyForExample=(at:number)=>{const d=new Date(at);return Number.isFinite(d.getTime())?dateKey(d):null;};

export type ActivityContext={date:string;subjectId?:string;allowUntrackedDecks?:boolean;
 /** Subjects with sorted past paper questions. */
 pastPaperSubjects?:ReadonlySet<string>};
const cap=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
// Scheduling defaults, not measured learning-effect estimates. Keep deck
// creation available for new topics without treating every chapter as a
// memorisation task. Respect explicit subject identities, including custom ones.
const applicationSubjects=new Set(['maths','applied-maths','accounting','english','computer-science','dcg','engineering','technology','construction-studies','art']);
const languageSubjects=new Set(['irish','french','german','spanish','italian','japanese','mandarin','lote','latin','ancient-greek']);
export function flashcardCreationPolicy(name:string,taxonomyId:string|undefined,inProgress:boolean){
 const id=taxonomyId??classifySubject(name)?.id??'';
 if(applicationSubjects.has(id))return {minutes:10,priority:35+(inProgress?4:0),reason:'Use a small deck only for useful facts, terminology or formulas; prioritise independent subject practice.'};
 if(languageSubjects.has(id))return {minutes:15,priority:52+(inProgress?4:0),reason:'Make a focused deck if the section contains vocabulary, grammar cues or facts worth retaining; also practise using the language.'};
 return {minutes:15,priority:44+(inProgress?4:0),reason:'Make a focused deck of retrievable knowledge where useful; do not turn every exercise into a flashcard.'};
}
export function studyActivityCandidates(data:PlannerData,review:ReviewSummary|undefined,context:ActivityContext):StudyActivity[]{
 const subjectIds=new Set(data.subjects.map(s=>s.id)),coverage=data.learningCoverage;
 const candidates:StudyActivity[]=[];
 const assessments=new Map(assessmentTargets(data).map(t=>[t.key,t]));
 const assessmentPriority=assessmentPracticePriorities(data,context.date);
 const subjectAllowed=(id:string)=>!context.subjectId||context.subjectId===id;
 const add=(a:StudyActivity)=>{if(subjectAllowed(a.subjectId)&&(!a.subjectId||subjectIds.has(a.subjectId)))candidates.push(a);};
 for(const task of data.tasks){
  if(task.done)continue;
  const days=task.due?daysTo(task.due,context.date):null;
  if(task.type==='test'){
   if(task.subjectId&&days!==null&&days>=0&&days<=14)add({id:'assessment-task:'+task.id,kind:'exam-prep',subjectId:task.subjectId,title:'Prepare for '+task.title,minutes:25,minimum:10,priority:50+Math.max(0,14-days)+(task.important?4:0),essential:false,...(assessments.has(JSON.stringify(['test',task.id]))?{assessment:assessments.get(JSON.stringify(['test',task.id]))!}:{}),reason:days===0?'Class test scheduled today':days===1?'Class test tomorrow':'Class test in '+days+' days',instructions:'Confirm the test scope with your teacher or notes. Practise only concepts you have covered, attempt questions before seeing the correction, and review your mistakes afterwards. Finishing preparation does not complete the test.'});
   continue;
  }
  const essential=days!==null&&days<=1;
  const estimate=task.minutes===null||!Number.isFinite(task.minutes)||task.minutes<=0?25:Math.ceil(task.minutes);
  add({id:'task:'+task.id,kind:task.type==='project'?'coursework':'homework',subjectId:task.subjectId,title:task.title,minutes:cap(estimate,5,480),minimum:5,priority:essential?100+Math.max(0,Math.min(14,1-days!))*2+(task.important?1:0):60+(days===null?0:Math.max(0,20-3*Math.max(0,days)))+(task.important?5:0),essential,reason:days===null?'Outstanding assigned work':days<=0?'Assigned work due or overdue':days===1?'Assigned work due tomorrow':'Assigned work due in '+days+' days',instructions:'Complete the assigned work using the required materials. Confirm it is finished only if you really completed it. A study timer does not complete a task.',taskId:task.id,...(task.due?{dueDate:task.due}:{})});
 }
 const decks=review?.status==='ready'?review.decks:[];
 const tracked=new Set(coverage?.chapters.map(c=>c.subjectId)??[]);
 for(const d of decks){
  const subjectId=d.planning?.subjectId??'';
  if(!subjectId||!coverageAllowsDeck(coverage,subjectId,d.deckId,d.coverageStamp)||!tracked.has(subjectId)&&context.allowUntrackedDecks===false)continue;
  if(d.repairPoints?.length)add({id:'audit:'+d.deckId,kind:'flashcard-audit',subjectId,title:'Check flashcards: '+d.topic,minutes:10,minimum:5,priority:43,essential:false,reason:'Repeated omissions suggest checking whether the existing cards actually contain the required information; a missed answer alone is not a deck defect',instructions:'Review your existing cards against these recurring missed requirements: '+d.repairPoints.join('; ')+'. If a card is incomplete, ambiguous or inaccurate, edit it in the normal editor. If the requirement is already covered, leave the card unchanged and practise retrieving it. This is a learning activity, not an independent test.',deckId:d.deckId});
  const playableDue=d.playableDue??d.due;
  if(!playableDue){
   if((d.readyUnseen??0)>0&&(review?.status!=='ready'||review.admission===undefined||review.admission.remaining>0))add({id:'deck:'+d.deckId,kind:'flashcard-review',subjectId,title:'Smart Test: '+d.topic,minutes:cap((d.readyUnseen??0)*2,5,15),minimum:5,priority:51,essential:false,reason:(d.readyUnseen??0)+' playable questions with no previous review',instructions:'Practise newly available questions from the confirmed deck. Work independently, review feedback, then move to another activity. This is not a claim that the material is already mastered.',deckId:d.deckId});
   if(!d.readyUnseen&&d.readyMathVariant&&review?.status==='ready'&&(review.admission?.remaining??0)>0)add({id:'deck:'+d.deckId,kind:'flashcard-review',subjectId,title:'Verified mathematical practice: '+d.topic,minutes:10,minimum:5,priority:50,essential:false,reason:'A reviewed mathematical variant is eligible within the new-question allowance',instructions:'Practise the locally verified exercise independently. Review any unmatched results. The engine only introduces the next variant after spaced successful results.',deckId:d.deckId});
   else if(!d.due&&!d.scheduledLater&&!d.noSavedDate&&d.cards>0&&review?.status==='ready'&&(review.admission?.remaining??0)>0)add({id:'deck:'+d.deckId,kind:'flashcard-review',subjectId,title:'Prepare Smart Test: '+d.topic,minutes:10,minimum:5,priority:50,essential:false,reason:'Covered deck has no current question bank; new questions can be prepared within the review allowance',instructions:'Generate questions from the confirmed source cards, then practise independently. If generation is unavailable, skip this activity without changing saved work.',deckId:d.deckId});
   continue;
  }
  const effort=Math.max(1,Math.ceil(d.planning?.dueMinutes??d.due*2));
  const overload=review?.status==='ready'&&review.admission?.reason==='backlog';
  add({id:'deck:'+d.deckId,kind:'flashcard-review',subjectId,title:'Smart Test: '+d.topic,minutes:cap(effort,5,20),minimum:5,priority:55+Math.min(20,effort*.5)+(d.planning?.evidenceNeed??0)*15+(overload?10:0),essential:false,reason:playableDue+' playable due questions'+(tracked.has(subjectId)?' in confirmed covered sections':' in your existing deck'),instructions:'Use the existing Smart Test for this deck. Answer independently before asking for hints. Finish this review block when the allocated time is up; remaining questions keep their schedule.',deckId:d.deckId});
 }
 if(coverage){
  for(const chapter of coverage.chapters){
   for(const section of chapter.sections){
    if(section.status==='unseen')continue;
    const linked=decks.some(d=>d.planning?.subjectId===chapter.subjectId&&coverage.links.some(l=>l.deckId===d.deckId&&l.chapterId===chapter.id&&l.sectionIds.includes(section.id)&&l.stamp===d.coverageStamp));
    const stale=decks.find(d=>coverage.links.some(l=>l.deckId===d.deckId&&l.chapterId===chapter.id&&l.sectionIds.includes(section.id)&&l.stamp!==d.coverageStamp));
    if(stale)add({id:'scope-audit:'+stale.deckId,kind:'flashcard-audit',subjectId:chapter.subjectId,title:'Review deck scope: '+stale.topic,minutes:10,minimum:5,priority:52,essential:false,reason:'Previously linked deck changed; confirm scope to unlock safe automatic review',instructions:'Check the existing deck, correct any incomplete cards and confirm which sections it covers. Do not start automatic testing until the scope is confirmed. Do not create a duplicate deck just because it has changed.',deckId:stale.deckId,chapterId:chapter.id,sectionId:section.id});
    if(!linked&&!stale&&review?.status==='ready'){
     const subject=data.subjects.find(s=>s.id===chapter.subjectId);
     const profile=data.subjectProfiles?.find(s=>s.id===chapter.subjectId);
     const policy=flashcardCreationPolicy(subject?.name??'',profile?.taxonomyId,section.status==='in-progress');
     add({id:'create:'+section.id,kind:'flashcard-create',subjectId:chapter.subjectId,title:'Build flashcards: '+section.title,minutes:policy.minutes,minimum:10,priority:policy.priority,essential:false,reason:'No current, confirmed deck linked to this section. '+policy.reason,instructions:'Use your normal flashcard editor to build a focused deck from the material actually covered so far, if there are facts, concepts, vocabulary or formulas worth retrieving. Skip if exercises or other practice are more useful. Check the cards against your notes and confirm the deck scope afterwards. Do not copy or test untaught material.',chapterId:chapter.id,sectionId:section.id});
    }
    if(section.status==='covered')add({id:'section:'+section.id,kind:'chapter-review',subjectId:chapter.subjectId,title:'Practise: '+section.title,minutes:20,minimum:10,priority:55,essential:false,reason:'Confirmed covered section of '+chapter.title,instructions:'Choose an exercise, recall from memory, or explain a concept from this confirmed section. Work without notes or solutions first, then self-check and correct gaps. Do not select material involving untaught sections.',chapterId:chapter.id,sectionId:section.id});
   }
  }
  for(const topic of data.reviewTopics??[]){
   if(tracked.has(topic.subjectId))continue;
   add({id:'topic:'+topic.id,kind:'topic-review',subjectId:topic.subjectId,title:'Study: '+topic.label,minutes:25,minimum:10,priority:40,essential:false,reason:'Existing class topic',instructions:'Use the material actually covered in class. Summarise, retrieve or practise a relevant exercise. This is not a claim that the whole topic has been taught.',classTopicId:topic.id});
  }
 }
 for(const item of data.savedPractice??[]){
  // Without an explicit reviewed question-to-section binding, never auto-select
  // an old question for a chapter-tracked subject.
  if(coverage===null||tracked.has(item.subjectId)||context.allowUntrackedDecks===false)continue;
  // A spaced follow-up waits for its date.
  if(item.due&&item.due>context.date)continue;
  add({id:'practice:'+item.id,kind:'saved-practice',subjectId:item.subjectId,title:'Reattempt a saved question',minutes:15,minimum:10,priority:66+Math.min(10,item.priorCount),essential:false,reason:'Selected from your saved practice history',instructions:'Try independently before revealing the previous correction. Skip if it contains material you have not covered.',practiceId:item.id});
 }
 // Marked answers: due follow-ups and weak topics change what comes next.
 const retried=new Set(candidates.flatMap(a=>a.practiceId?[a.practiceId]:[]));
 for(const item of data.studySignals?studyToday(data.studySignals,context.date):[]){
  if(item.kind!=='follow-up'&&item.kind!=='weak'||retried.has(item.id.replace(/^follow-up:/,'')))continue;
  const followUp=item.kind==='follow-up';
  add({id:item.id,kind:'topic-review',subjectId:item.subjectId,title:item.title,minutes:followUp?15:25,minimum:10,priority:followUp?68:62,essential:false,reason:item.reasons.join(' · '),instructions:followUp?'Answer the question again without looking at your earlier attempt, then check it against the marking scheme. Record how it went under Study, Mistakes.':'Attempt a past exam question on this topic, then mark it to see whether the gap has closed.'});
 }
 const materialRecency=new Map((data.activityRecency??[]).filter(r=>r.kind==='material-question').map(r=>[JSON.stringify([r.id,r.subjectId]),r.materialCheck]));
 const materials=data.studyMaterials?.materials??[],attempts=data.studyMaterials?.attempts??[];
 const materialById=new Map(materials.map(m=>[m.id,m])),attemptsByQuestion=new Map<string,typeof attempts>();
 for(const a of attempts){const rows=attemptsByQuestion.get(a.questionId)??[];rows.push(a);attemptsByQuestion.set(a.questionId,rows);}
 const eligibleQuestions=(data.studyMaterials?.questions??[]).filter(q=>{
  const m=materialById.get(q.materialId);
  return !!m&&compatibleArchive(data,m.subjectId,q.archive?.subjectKey)&&materialQuestionEligible(q,m,coverage);
 });
 const canSaveMaterialAttempt=materialAttemptCapacity(data.studyMaterials)>0;
 const eligibleById=new Map(eligibleQuestions.map(q=>[q.id,q]));
 const difficulty=reviewedDifficultyPreferences(eligibleQuestions,materials,attempts,context.date);
 const readiness=materialScopeReadiness(eligibleQuestions,materials,attempts,context.date);
 const contrasts=practiceContrastIndex(eligibleQuestions,materials,attempts,context.date,readiness);
 for(const q of eligibleQuestions){
  if(!q.referenceOnly&&!canSaveMaterialAttempt)continue;
  const m=materialById.get(q.materialId);
  if(!m)continue;
  const policy=materialPracticePolicy(q,m,attemptsByQuestion.get(q.id)??[],context.date);
  if(!policy.eligible)continue;
  const selfCheck=q.referenceOnly?materialSelfCheckPolicy(materialRecency.get(JSON.stringify(['material:'+q.id,m.subjectId])),q.reviewedAt,materialSectionKey(q.sectionIds),context.date):undefined;
  if(selfCheck&&!selfCheck.eligible)continue;
  const transfer=materialTransferBonus(q,m,eligibleQuestions,materials,attempts,context.date);
  const priority=policy.priority+(selfCheck?.bonus??0)+transfer;
  const reason=q.objectiveTask?'Reviewed '+q.objectiveTask.kind+' task with a local answer key':q.rubric?(policy.reason==='teacher-reported-rubric'?'Revisit based on the reported teacher assessment of this task':policy.reason==='self-assessed-rubric'?'Revisit the reviewed criteria from your previous self-assessment':'Reviewed '+q.rubric.modality+' assessment'):selfCheck&&selfCheck.reason!=='No current self-check'?selfCheck.reason:transfer>0?'Different reviewed question in the same scope after successful repair':policy.reason==='estimated-repeat'?'Spaced revisit based on prior independent estimated mark':policy.reason==='teacher-marked-source'?'Practise a reviewed school assessment using its original teacher mark':'Reviewed question from your study materials';
  add({id:'material:'+q.id,kind:'material-question',subjectId:m.subjectId,title:q.objectiveTask?'Reviewed '+q.objectiveTask.kind+' practice':q.rubric?'Reviewed '+q.rubric.modality+' practice':'Independent practice',minutes:q.minutes,minimum:q.minutes,priority,essential:false,reason,instructions:q.objectiveTask?'Complete each item before checking its reviewed answer. Leave unknown responses blank.':q.rubric?'Complete the task using the reviewed prompt. Compare against its criteria only after your attempt.':'Complete the question independently. Previous marks and corrections are withheld until submission.',materialQuestionId:q.id,materialReviewedAt:q.reviewedAt,materialScopeKey:materialSectionKey(q.sectionIds),...(q.rubric||q.objectiveTask?{nonWrittenAssessment:true as const}:{}),...(difficulty.has(q.id)?{difficultyPreference:difficulty.get(q.id)!.reason}:{}),...(contrasts.has(q.id)?{practiceContrasts:contrasts.get(q.id)!}:{}),...(synthesisPracticeReady(q,m.subjectId,readiness,attempts)?{synthesisReady:true as const}:{})});
 }
 const examSubjects=new Set<string>();
 const upcoming=data.exams.flatMap(p=>p.sittings.map(s=>({period:p.name,periodId:p.id,...s}))).filter(s=>s.subjectId&&s.date>=context.date&&daysTo(s.date,context.date)<=14).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 for(const exam of upcoming){
  const subjectId=exam.subjectId!;
  if(examSubjects.has(subjectId))continue;
  examSubjects.add(subjectId);
  add({id:'exam:'+subjectId,kind:'exam-prep',subjectId,title:'Prepare for '+exam.subject+' · '+exam.period,minutes:25,minimum:10,priority:50+Math.max(0,14-daysTo(exam.date,context.date)),essential:false,...(assessments.has(JSON.stringify(['exam',exam.periodId,exam.id]))?{assessment:assessments.get(JSON.stringify(['exam',exam.periodId,exam.id]))!}:{}),reason:'Upcoming examination',instructions:'Confirm the examination scope from your teacher or notes. Choose an authentic question only if all required concepts have been covered. Try it without seeing the marking scheme or previous mistake first.'});
 }
 for(const subjectId of context.pastPaperSubjects??[]){
  const name=data.subjects.find(s=>s.id===subjectId)?.name,hints=studiedTopics(data,subjectId);
  // Only ask about a subject once the student has recorded something studied in it.
  if(name&&hints.length)add(pastPaperActivity(subjectId,name,hints));
 }
 const linkedScopes=new Map((coverage?.links??[]).filter(l=>{const c=coverage?.chapters.find(c=>c.id===l.chapterId);const d=decks.find(d=>d.deckId===l.deckId);return !!c&&!!d&&coverageAllowsDeck(coverage,c.subjectId,l.deckId,d.coverageStamp);}).map(l=>[l.deckId,l.sectionIds]));
 const dependencies=sectionDependencyPriorities(coverage,data.studyMaterials,context.date);
 const timings=new Map((data.activityTiming??[]).map(t=>[t.kind,t]));
 const recency=new Map((data.activityRecency??[]).map(t=>[JSON.stringify([t.id,t.subjectId,t.kind]),t]));
 return [...new Map(candidates.map(a=>[a.id,a])).values()].map(a=>{
  const timing=timings.get(a.kind);
  const prior=recency.get(JSON.stringify([a.id,a.subjectId,a.kind]));
  const elapsed=prior?daysTo(context.date,prior.date):Infinity;
  const recent=(a.kind==='chapter-review'||a.kind==='topic-review')&&elapsed>=0&&elapsed<=2;
  const recentMaintenance=(a.kind==='flashcard-audit'||a.kind==='flashcard-create')&&elapsed>=0&&elapsed<=7;
  const adjusted=recent?{...a,priority:a.priority-(elapsed===0?15:elapsed===1?8:4),reason:a.reason+' · recently studied; prioritise other covered material when suitable'}:recentMaintenance?{...a,priority:a.priority-15,reason:a.reason+' · recently worked on this deck or scope; prefer actual learning when possible'}:a;
  const dependency=a.kind==='chapter-review'&&a.sectionId?dependencies.get(a.sectionId):undefined;
  const prioritised=dependency?{...adjusted,priority:adjusted.priority+dependency.bonus,reason:adjusted.reason+' · recent weak independent estimated responses; prerequisite for '+dependency.dependents+' covered section(s)'}:adjusted;
  const scopeIds=a.kind==='chapter-review'&&a.sectionId?[a.sectionId]:a.kind==='material-question'?eligibleById.get(a.materialQuestionId??'')?.sectionIds??[]:a.kind==='flashcard-review'&&a.deckId?linkedScopes.get(a.deckId)??[]:[];
  const examPriority=assessmentPriority(a.subjectId,scopeIds);
  const withExam=examPriority?{...prioritised,priority:prioritised.priority+examPriority.bonus,reason:prioritised.reason+' · within reviewed scope of '+examPriority.label+' ('+examPriority.days+' day(s) away)'}:prioritised;
  const timed={...withExam,timingBaseMinutes:a.minutes,...(timing?{minutes:cap(Math.round(a.minutes*timing.factor),a.minimum,Math.ceil(a.minutes*1.5)),reason:withExam.reason+' · duration adjusted from previous study timers'}:{})};
  if(a.kind!=='chapter-review')return a.assessment&&currentAssessmentScope(data,a.assessment)?{...timed,reason:timed.reason+' · reviewed assessment scope available'}:timed;
  const name=data.subjects.find(s=>s.id===a.subjectId)?.name??'';
  const profile=data.subjectProfiles?.find(s=>s.id===a.subjectId);
  const section=coveredSectionForActivity(coverage,a.subjectId,a.chapterId,a.sectionId)?.section;
  const ranked=rankChapterMethods(subjectPracticeMethods(name,profile),{subjectId:a.subjectId,sectionId:a.sectionId!,date:context.date,materials:data.studyMaterials,lastMethod:prior?.practiceMethod,lastMethodDate:prior?.methodDate,topicLabels:section?[section.title,...(section.topicTags??[])]:[]});
  const practiceMethods=ranked.methods;
  const practiceMethod=recommendGuidedPracticeMethod(practiceMethods,timed.minutes);
  return {...timed,priority:timed.priority+(ranked.repair&&!dependency?12:0),practiceMethods,practiceMethod,practiceReason:ranked.reason,...(practiceMethod.supported?{title:'Learn and repair: '+a.title.replace(/^Practise: /,''),instructions:'Use a reviewed worked solution or your trusted class example. Reconstruct a step before attempting a different independent question.'}:{})};
 });
}
/** Recalculate after each activity. Protect urgent assignments, prefer
 * supported repair before exact-scope testing, and bound review blocks.
 * An excluded ID is only excluded from this session, not from saved work. */
export type PreviousStudyActivity=Pick<StudyActivity,'kind'|'subjectId'>&{sectionId?:string|undefined;completedMethod?:string|undefined;practiceContrasts?:PracticeContrast[]|undefined};
export function chooseStudyActivity(candidates:readonly StudyActivity[],remaining:number,excluded:ReadonlySet<string>,previous?:PreviousStudyActivity){
 if(!Number.isFinite(remaining)||remaining<5)return null;
 const eligible=candidates.filter(a=>!excluded.has(a.id)&&a.minimum<=remaining);
 const essential=eligible.filter(a=>a.essential);
 // Reward substantive practice when comparable, but do not sacrifice a much
 // higher priority review merely for variety. Protect essential assignments.
 const flashcards=(a:Pick<StudyActivity,'kind'>)=>a.kind==='flashcard-review'||a.kind==='flashcard-create'||a.kind==='flashcard-audit';
 // When a supported repair can fit, defer only independent material
 // questions bound to that exact same section until the repair is offered.
 // Finishing or explicitly skipping the repair excludes its ID for this
 // session, so the independent practice can follow immediately. Never
 // block urgent assignments, due recall or an unrelated/multi-section task.
 const supportScopes=new Set(eligible.filter(a=>a.kind==='chapter-review'&&a.sectionId&&a.practiceMethods?.[0]?.supported===true&&a.practiceMethods[0].minimum<=Math.min(a.minutes,remaining)).map(a=>JSON.stringify([a.subjectId,materialSectionKey([a.sectionId!])])));
 const pool=essential.length?essential:eligible.filter(a=>a.kind!=='material-question'||a.nonWrittenAssessment||!a.materialScopeKey||!supportScopes.has(JSON.stringify([a.subjectId,a.materialScopeKey])));
 // Subject changes are not interleaving by themselves. Prefer continuity
 // within a meaningful task, and use only a bounded tie-break against
 // repeated maintenance/review blocks when substantive practice fits.
 // Follow a confirmed supported repair with a distinct eligible independent
 // question on exactly that section when priorities are otherwise comparable.
 // The session exclusion set already contains any opened model question.
 const followUp=(a:StudyActivity)=>previous?.completedMethod==='worked-example'&&previous.sectionId&&a.kind==='material-question'&&!a.nonWrittenAssessment&&a.subjectId===previous.subjectId&&a.materialScopeKey===materialSectionKey([previous.sectionId]);
 // Prefer a reviewed contrasting method only after the previous question
 // was completed independently, both scopes have recent positive evidence,
 // and urgency is equal. No topic labels are shown before the next answer.
 const contrast=(a:StudyActivity)=>a.kind==='material-question'&&previous?.kind==='material-question'&&a.subjectId===previous.subjectId&&contrastingPractice(previous.practiceContrasts,a.practiceContrasts);
 // One bounded maintenance penalty, not two overlapping penalties. Prefer
 // continuity over a small score difference; urgency and explicit subject
 // scope always win. Related practice is not arbitrary subject switching.
 const ranked=pool.map(a=>({a,score:a.priority-(previous&&flashcards(previous)&&flashcards(a)?12:0)-(previous?.subjectId&&a.subjectId&&a.subjectId!==previous.subjectId?6:0)})).sort((a,b)=>{
  if(essential.length)return (a.a.dueDate??'9999-12-31').localeCompare(b.a.dueDate??'9999-12-31')||b.a.priority-a.a.priority||a.a.id.localeCompare(b.a.id);
  return b.score-a.score||Number(!!followUp(b.a))-Number(!!followUp(a.a))||Number(contrast(b.a))-Number(contrast(a.a))||Number(b.a.synthesisReady===true)-Number(a.a.synthesisReady===true)||Number(!!b.a.difficultyPreference)-Number(!!a.a.difficultyPreference)||Number(b.a.subjectId===previous?.subjectId)-Number(a.a.subjectId===previous?.subjectId)||a.a.id.localeCompare(b.a.id);
 });
 const next=ranked[0]?.a;
 if(!next)return null;
 const minutes=Math.min(Math.floor(remaining),next.minutes);
 return {...next,minutes,...(minutes<next.minutes?{timingLimited:true as const}:{}),...(followUp(next)?{reason:next.reason+' · Independent follow-up to completed supported practice on this section'}:{}),...(contrast(next)?{reason:next.reason+' · Practise choosing the appropriate method independently',instructions:'Identify the relevant principle or approach from the question itself and explain why it applies. Then solve the question without notes or hints. Compare your reasoning with the reviewed solution afterwards.'}:{}),...(next.synthesisReady?{reason:next.reason+' · Integrate separately practised covered skills in a reviewed synthesis task',instructions:'Work independently. Identify how the required ideas connect and justify your approach without hints. Check against the reviewed solution afterwards.'}:{}),...(next.difficultyPreference?{reason:next.reason+' · '+({entry:'Start at the lowest available reviewed difficulty',maintain:'Continue at the evidenced difficulty', 'step-down':'Reinforce a lower reviewed difficulty after a weak independent attempt','step-up':'Try the next reviewed difficulty after two distinct spaced strong attempts'}[next.difficultyPreference])}:{}),...(next.practiceMethods?{practiceMethod:next.practiceReason?recommendGuidedPracticeMethod(next.practiceMethods,minutes):recommendPracticeMethod(next.practiceMethods,minutes)}:{})};
}


/** Keep pedagogical rationale available without exposing an answer cue or
 * forcing students to read internal decision diagnostics before every task. */
export function studyActivityPresentation(activity:StudyActivity){
 if(activity.kind==='material-question'||activity.kind==='saved-practice')return {prompt:'Try the question on your own first. Check or mark your answer afterwards.',detail:null};
 if(activity.kind==='chapter-review')return {prompt:activity.practiceMethod?.supported?'Study the example, then try to reconstruct a step.':'Complete the suggested practice below.',detail:activity.reason};
 if(activity.kind==='flashcard-review')return {prompt:'Answer the questions below before checking the answers.',detail:activity.reason};
 if(activity.kind==='flashcard-create'||activity.kind==='flashcard-audit')return {prompt:activity.kind==='flashcard-create'?'Create a few useful cards from this topic.':'Check and improve your existing cards.',detail:activity.reason+' · '+activity.instructions};
 if(activity.kind==='homework'||activity.kind==='coursework')return {prompt:'Work on the assignment. Tick the box only when it is actually complete.',detail:activity.reason};
 if(activity.kind==='exam-prep')return {prompt:'Choose the covered exam topics to practise.',detail:activity.reason};
 return {prompt:activity.instructions,detail:activity.reason};
}
