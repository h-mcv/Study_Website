import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readClassCoverage,type ClassCoverage} from './class-coverage.ts';
import {type MistakeCategory} from './saved-practice.ts';
import {readSubjectProfile} from '../../data/subject-profile.ts';
import {archiveSubjectCompatible} from './archive-subject-scope.ts';
import {readArchive,type ArchiveSelection} from './exam-evidence.ts';
import {decodeMarkResponse,type MarkFeedback} from '../papers/practice-marking.ts';
import {decodeObjectiveTask,assessObjectiveTask,objectiveFeedback,type ObjectiveTask,type ObjectiveOutcome,type ObjectiveResponse} from './objective-task.ts';
import {decodeReviewedRubric,assessReviewedRubric,type ReviewedRubric,type RubricOrigin,type RubricScore} from './reviewed-rubric.ts';

export type MaterialKind='textbook'|'solutions'|'worksheet'|'school-exam'|'notes'|'licensed'|'sec-paper';
export type Material={id:string;subjectId:string;title:string;kind:MaterialKind;edition:string;permission:'private-authorised';createdAt:number};
export type MarkLoss={category:MistakeCategory;marks:number;description:string};
export type ReviewedDifficulty={version:1;family:string;level:1|2|3};
export function decodeReviewedDifficulty(raw:unknown):ReviewedDifficulty|null{
 if(!isRecord(raw)||raw.version!==1||typeof raw.family!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(raw.family)||!(raw.level===1||raw.level===2||raw.level===3))return null;
 return {version:1,family:raw.family,level:raw.level};
}
export type MaterialPracticeIntent={version:1;kind:'contrast';family:string;side:'a'|'b'}|{version:1;kind:'synthesis'};
export type SourceQuestion={id:string;materialId:string;reference:string;prompt:string;solution:string;originalWorkings?:string;archive?:ArchiveSelection;referenceOnly?:true;practiceIntent?:MaterialPracticeIntent;reviewedDifficulty?:ReviewedDifficulty;rubric?:ReviewedRubric;objectiveTask?:ObjectiveTask;sectionIds:string[];minutes:number;maxMarks:number|null;teacherMarks:number|null;losses:MarkLoss[];reviewedAt:number};
export type MaterialAttempt={id:string;questionId:string;sessionId:string;at:number;mode:'paper'|'online'|'external';marking:'estimated-ai'|RubricOrigin|'objective-key';rubricScores?:RubricScore[];objectiveOutcomes?:ObjectiveOutcome[];firstInSession:boolean;assistance?:'none'|'cue';disputed?:true;scopeKey?:string;teacherComparison?:{earned:number;recordedAt:number};feedback:MarkFeedback};
export type StudyMaterials={version:1;materials:Material[];questions:SourceQuestion[];attempts:MaterialAttempt[]};
export const MATERIAL_ATTEMPT_LIMIT=250;
export const materialAttemptCapacity=(library:StudyMaterials|null|undefined)=>Math.max(0,MATERIAL_ATTEMPT_LIMIT-(library?.attempts.length??0));
export type MaterialCommand=
 | {kind:'add-study-material';subjectId:string;title:string;materialKind:MaterialKind;edition:string;authorised:boolean}
 | {kind:'add-material-question';materialId:string;reference:string;prompt:string;solution:string;originalWorkings?:string;archive?:ArchiveSelection;referenceOnly?:true;practiceIntent?:MaterialPracticeIntent;reviewedDifficulty?:ReviewedDifficulty;rubric?:ReviewedRubric;objectiveTask?:ObjectiveTask;sectionIds:string[];minutes:number;maxMarks:number|null;teacherMarks:number|null;losses:MarkLoss[];reviewed:boolean}
 | {kind:'add-material-batch';questions:ReviewedQuestionInput[]}
 | {kind:'remap-material-question';questionId:string;sectionIds:string[];reviewed:boolean}
 | {kind:'record-material-attempt';questionId:string;questionReviewedAt:number;expectedSections?:string[];attemptId:string;sessionId:string;mode:'paper'|'online';assistance?:'none'|'cue';feedback:MarkFeedback}
 | {kind:'record-material-objective-attempt';questionId:string;questionReviewedAt:number;expectedSections:string[];attemptId:string;sessionId:string;assistance:'none'|'cue';responses:ObjectiveResponse[]}
 | {kind:'record-material-rubric-attempt';questionId:string;questionReviewedAt:number;expectedSections:string[];attemptId:string;sessionId:string;assistance:'none'|'cue';origin:RubricOrigin;scores:RubricScore[];confirmedSameResponse:boolean}
 | {kind:'set-material-teacher-comparison';questionId:string;attemptId:string;earned:number|null;confirmedSameResponse:boolean}
 | {kind:'set-material-attempt-disputed';questionId:string;attemptId:string;disputed:boolean}
 | {kind:'remove-material-question';questionId:string}
 | {kind:'remove-study-material';materialId:string};

export const referenceOnlyPrompt=(reference:string)=>'Complete '+reference+' using the original examination paper.';
export type ReviewedQuestionInput=Omit<Extract<MaterialCommand,{kind:'add-material-question'}>,'kind'>;
const normalized=(value:string)=>value.trim().replace(/\s+/g,' ').toLowerCase();
const questionKey=(q:{materialId:string;reference:string;prompt:string;archive?:ArchiveSelection})=>JSON.stringify([q.archive?.paperId??q.materialId,normalized(q.reference),normalized(q.prompt)]);
const id=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=200;
const txt=(v:unknown,max:number,empty=false):v is string=>typeof v==='string'&&v.length<=max&&(empty||!!v.trim());
const int=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const kinds:MaterialKind[]=['textbook','solutions','worksheet','school-exam','notes','licensed','sec-paper'];
const categories:MistakeCategory[]=['not-attempted','incorrect','forgotten','slip','unknown'];
const validScopeKey=(value:unknown):value is string=>{
 if(typeof value!=='string'||value.length>26000)return false;
 try{const rows:unknown=JSON.parse(value);return Array.isArray(rows)&&rows.length<=20&&rows.every(id)&&new Set(rows).size===rows.length&&materialSectionKey(rows)===value;}catch{return false;}
};
/** Optional reviewed input metadata; neither a topic label nor a score
 * can create a relationship. Keep legacy question records valid. */
export function decodeMaterialPracticeIntent(value:unknown,sectionCount:number):MaterialPracticeIntent|null{
 if(!isRecord(value)||value.version!==1)return null;
 if(value.kind==='synthesis'&&sectionCount>=2)return {version:1,kind:'synthesis'};
 if(value.kind==='contrast'&&sectionCount>=1&&typeof value.family==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(value.family)&&(value.side==='a'||value.side==='b'))return {version:1,kind:'contrast',family:value.family,side:value.side};
 return null;
}
const empty=():StudyMaterials=>({version:1,materials:[],questions:[],attempts:[]});
function decode(value:unknown):StudyMaterials|null{
 if(value===undefined)return empty();
 if(!isRecord(value)||value.version!==1||!Array.isArray(value.materials)||value.materials.length>100||!Array.isArray(value.questions)||value.questions.length>500)return null;
 const materials:Material[]=[],questions:SourceQuestion[]=[],ids=new Set<string>();
 for(const m of value.materials){
  if(!isRecord(m)||!id(m.id)||ids.has(m.id)||!id(m.subjectId)||!txt(m.title,200)||!kinds.includes(m.kind as MaterialKind)||!txt(m.edition,100,true)||m.permission!=='private-authorised'||!int(m.createdAt,0,8640000000000000))return null;
  ids.add(m.id);materials.push({id:m.id,subjectId:m.subjectId,title:m.title,kind:m.kind as MaterialKind,edition:m.edition,permission:m.permission,createdAt:m.createdAt});
 }
 const byId=new Map(materials.map(m=>[m.id,m]));
 let characters=0;
 for(const q of value.questions){
  if(!isRecord(q)||!id(q.id)||ids.has(q.id)||!id(q.materialId)||!byId.has(q.materialId)||!txt(q.reference,200)||!txt(q.prompt,6000)||!txt(q.solution,6000,true)||!(q.originalWorkings===undefined||txt(q.originalWorkings,6000,true))||!Array.isArray(q.sectionIds)||q.sectionIds.length>20||!q.sectionIds.every(id)||new Set(q.sectionIds).size!==q.sectionIds.length||!int(q.minutes,5,120)||!(q.maxMarks===null||int(q.maxMarks,1,1000))||!(q.teacherMarks===null||q.maxMarks!==null&&int(q.teacherMarks,0,q.maxMarks as number))||!Array.isArray(q.losses)||q.losses.length>50||!int(q.reviewedAt,0,8640000000000000))return null;
  const archive=isRecord(q.archive)&&typeof q.archive.subjectKey==='string'?readArchive(q.archive,q.archive.subjectKey):null;
  if(q.archive!==undefined&&(!archive||byId.get(q.materialId)?.kind!=='sec-paper'||archive.paperPage===undefined)||byId.get(q.materialId)?.kind==='sec-paper'&&!archive)return null;
  if(q.referenceOnly!==undefined&&(q.referenceOnly!==true||!archive||q.prompt!==referenceOnlyPrompt(q.reference)||q.solution!==''||q.originalWorkings!==undefined||q.teacherMarks!==null||q.losses.length!==0))return null;
  const objectiveTask=q.objectiveTask===undefined?null:decodeObjectiveTask(q.objectiveTask,q.maxMarks);
  if(q.objectiveTask!==undefined&&(!objectiveTask||q.referenceOnly||archive||q.rubric!==undefined))return null;
  const rubric=q.rubric===undefined?null:decodeReviewedRubric(q.rubric,q.maxMarks);
  if(q.rubric!==undefined&&(!rubric||q.referenceOnly||archive))return null;
  const reviewedDifficulty=q.reviewedDifficulty===undefined?null:decodeReviewedDifficulty(q.reviewedDifficulty);
  if(q.reviewedDifficulty!==undefined&&(!reviewedDifficulty||q.referenceOnly||q.rubric!==undefined||!q.sectionIds.length))return null;
  const practiceIntent=q.practiceIntent===undefined?null:decodeMaterialPracticeIntent(q.practiceIntent,q.sectionIds.length);
  if(q.practiceIntent!==undefined&&!practiceIntent)return null;
  const losses:MarkLoss[]=[];
  for(const l of q.losses){
   if(!isRecord(l)||!categories.includes(l.category as MistakeCategory)||!int(l.marks,1,1000)||!txt(l.description,500))return null;
   losses.push({category:l.category as MistakeCategory,marks:l.marks,description:l.description});
  }
  if(losses.length&&(q.teacherMarks===null||byId.get(q.materialId)?.kind!=='school-exam'||losses.reduce((n,l)=>n+l.marks,0)>(q.maxMarks as number)-(q.teacherMarks as number)))return null;
  if(q.teacherMarks!==null&&byId.get(q.materialId)?.kind!=='school-exam')return null;
  characters+=(objectiveTask?JSON.stringify(objectiveTask).length:0)+(rubric?JSON.stringify(rubric).length:0)+q.prompt.length+q.solution.length+(typeof q.originalWorkings==='string'?q.originalWorkings.length:0)+losses.reduce((n,l)=>n+l.description.length,0);
  if(characters>240000)return null;
  ids.add(q.id);questions.push({id:q.id,materialId:q.materialId,reference:q.reference,prompt:q.prompt,solution:q.solution,...(typeof q.originalWorkings==='string'?{originalWorkings:q.originalWorkings}:{}),...(archive?{archive}:{}),...(q.referenceOnly===true?{referenceOnly:true as const}:{}),...(practiceIntent?{practiceIntent}:{}),...(reviewedDifficulty?{reviewedDifficulty}:{}),...(rubric?{rubric}:{}),...(objectiveTask?{objectiveTask}:{}),sectionIds:[...q.sectionIds],minutes:q.minutes,maxMarks:q.maxMarks,teacherMarks:q.teacherMarks,losses,reviewedAt:q.reviewedAt});
 }
 const attempts:MaterialAttempt[]=[],attemptIds=new Set<string>(),sessions=new Set<string>();
 const byQuestion=new Map(questions.map(q=>[q.id,q]));
 const rawAttempts=value.attempts??[];
 if(!Array.isArray(rawAttempts)||rawAttempts.length>MATERIAL_ATTEMPT_LIMIT)return null;
 for(const a of rawAttempts){
  if(!isRecord(a)||!id(a.id)||attemptIds.has(a.id)||!id(a.questionId)||!id(a.sessionId)||!int(a.at,0,8640000000000000)||!(a.mode==='paper'||a.mode==='online'||a.mode==='external')||!(a.marking==='estimated-ai'||a.marking==='self-rubric'||a.marking==='teacher-reported'||a.marking==='objective-key')||a.disputed!==undefined&&a.disputed!==true||a.scopeKey!==undefined&&!validScopeKey(a.scopeKey)||typeof a.firstInSession!=='boolean'||a.assistance!==undefined&&a.assistance!=='none'&&a.assistance!=='cue')return null;
  const q=byQuestion.get(a.questionId);
  if(!q||q.referenceOnly||a.at<q.reviewedAt||q.maxMarks===null||q.maxMarks>400)return null;
  const rubricResult=q.rubric&&(a.marking==='self-rubric'||a.marking==='teacher-reported')?assessReviewedRubric(q.rubric,a.rubricScores):null;
  const objectiveResult=q.objectiveTask&&a.marking==='objective-key'?objectiveFeedback(q.objectiveTask,a.objectiveOutcomes):null;
  if(q.objectiveTask?(!objectiveResult||a.mode!=='online'||a.assistance===undefined||a.scopeKey===undefined||a.rubricScores!==undefined):a.objectiveOutcomes!==undefined||a.marking==='objective-key')return null;
  if(q.rubric?(!rubricResult||a.mode!=='external'||a.assistance===undefined||a.scopeKey===undefined):a.mode==='external'||a.rubricScores!==undefined||(!q.objectiveTask&&a.marking!=='estimated-ai'))return null;
  const result=objectiveResult??rubricResult??decodeMarkResponse(a.feedback,q.maxMarks);
  if(!result||!('feedback' in result)||!isRecord(a.feedback)||a.feedback.earned!==result.feedback.earned)return null;
  const comparison=a.teacherComparison;
  if(comparison!==undefined&&(a.marking!=='estimated-ai'||!isRecord(comparison)||!int(comparison.earned,0,q.maxMarks)||!int(comparison.recordedAt,a.at,8640000000000000)))return null;
  characters+=JSON.stringify(result.feedback).length;
  if(characters>480000)return null;
  const sessionKey=JSON.stringify([a.questionId,a.sessionId]);
  if(a.firstInSession&&sessions.has(sessionKey))return null;
  sessions.add(sessionKey);attemptIds.add(a.id);attempts.push({id:a.id,questionId:a.questionId,sessionId:a.sessionId,at:a.at,mode:a.mode,marking:a.marking,...(rubricResult?{rubricScores:rubricResult.scores}:{}),...(objectiveResult?{objectiveOutcomes:objectiveResult.outcomes}:{}),firstInSession:a.firstInSession,...(a.assistance===undefined?{}:{assistance:a.assistance}),...(a.disputed===true?{disputed:true as const}:{}),...(typeof a.scopeKey==='string'?{scopeKey:a.scopeKey}:{}),...(isRecord(comparison)&&typeof comparison.earned==='number'&&typeof comparison.recordedAt==='number'?{teacherComparison:{earned:comparison.earned,recordedAt:comparison.recordedAt}}:{}),feedback:result.feedback});
 }
 return {version:1,materials,questions,attempts};
}
export function readStudyMaterials(snapshot:LegacyStudySnapshot){return decode(snapshot.settings.studyMaterialsV1);}
export function materialSectionKey(ids:readonly string[]){return JSON.stringify([...ids].sort());}
export function materialQuestionEligible(q:SourceQuestion,m:Material,coverage:ClassCoverage|null|undefined){
 if(!coverage)return false;
 // A question the student added without linking a chapter is still theirs to
 // practise. Archive selections keep the stricter rule.
 if(!q.sectionIds.length)return !q.archive&&!q.referenceOnly&&!q.objectiveTask&&!q.rubric;
 const sections=coverage.chapters.filter(c=>c.subjectId===m.subjectId).flatMap(c=>c.sections);
 return q.sectionIds.every(id=>sections.some(s=>s.id===id&&s.status==='covered'));
}
function archiveMatchesSubject(snapshot:LegacyStudySnapshot,subjectId:string,archive:ArchiveSelection|undefined){
 if(!archive)return true;
 const row=Array.isArray(snapshot.subjects)?snapshot.subjects.find(s=>isRecord(s)&&s.id===subjectId):undefined;
 if(!isRecord(row)||typeof row.id!=='string')return false;
 const profile=readSubjectProfile({...row,id:row.id});
 return archiveSubjectCompatible(archive.subjectKey,profile.name,profile);
}
export function applyMaterialCommand(snapshot:LegacyStudySnapshot,command:MaterialCommand,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 const prior=readStudyMaterials(snapshot);
 if(!prior)return {error:'Saved study materials need recovery.'};
 const active=(subjectId:string)=>Array.isArray(snapshot.subjects)&&snapshot.subjects.filter(s=>isRecord(s)&&s.id===subjectId).length===1&&snapshot.subjects.some(s=>isRecord(s)&&s.id===subjectId&&s.active!==false);
 let next=prior;
 if(command.kind==='add-study-material'){
  if(!active(command.subjectId)||!txt(command.title,200)||!txt(command.edition,100,true)||!kinds.includes(command.materialKind)||command.authorised!==true)return {error:'Choose a subject, title, source type and confirm private authorised use.'};
  next={...prior,materials:[...prior.materials,{id:crypto.randomUUID(),subjectId:command.subjectId,title:command.title.trim(),kind:command.materialKind,edition:command.edition.trim(),permission:'private-authorised',createdAt:now}]};
 }else if(command.kind==='add-material-batch'){
  if(!Array.isArray(command.questions)||!command.questions.length||command.questions.length>24)return {error:'Review between one and 24 questions per batch.'};
  let staged=snapshot;
  for(const row of command.questions){
   if(!isRecord(row))return {error:'Invalid reviewed question.'};
   const result=applyMaterialCommand(staged,{...row,kind:'add-material-question'},now);
   if('error' in result)return result;
   staged=result.snapshot;
  }
  return {snapshot:staged};
 }else if(command.kind==='add-material-question'){
  const material=prior.materials.find(m=>m.id===command.materialId);
  const coverage=readClassCoverage(snapshot);
  const sections=coverage?.chapters.filter(c=>c.subjectId===material?.subjectId).flatMap(c=>c.sections)??[];
  if(!material||!active(material.subjectId)||command.reviewed!==true||!Array.isArray(command.sectionIds)||command.sectionIds.some(id=>!sections.some(s=>s.id===id)))return {error:'Review the original question and choose only sections in the source subject.'};
  if(!archiveMatchesSubject(snapshot,material.subjectId,command.archive))return {error:'The examination archive does not match the selected material subject.'};
  const q={id:crypto.randomUUID(),materialId:material.id,reference:command.reference,prompt:command.prompt,solution:command.solution,...(typeof command.originalWorkings==='string'?{originalWorkings:command.originalWorkings}:{}),...(command.archive?{archive:command.archive}:{}),...(command.referenceOnly!==undefined?{referenceOnly:command.referenceOnly}:{}),...(command.practiceIntent!==undefined?{practiceIntent:command.practiceIntent}:{}),...(command.reviewedDifficulty!==undefined?{reviewedDifficulty:command.reviewedDifficulty}:{}),...(command.rubric!==undefined?{rubric:command.rubric}:{}),...(command.objectiveTask!==undefined?{objectiveTask:command.objectiveTask}:{}),sectionIds:command.sectionIds,minutes:command.minutes,maxMarks:command.maxMarks,teacherMarks:command.teacherMarks,losses:command.losses,reviewedAt:now};
  if(typeof q.reference!=='string'||typeof q.prompt!=='string'||prior.questions.some(old=>questionKey(old)===questionKey(q)||!!q.archive&&old.archive?.paperId===q.archive.paperId&&normalized(old.reference)===normalized(q.reference)&&(old.referenceOnly===true||q.referenceOnly===true)))return {error:'This question is already in your reviewed library, or its wording/reference is invalid.'};
  next={...prior,questions:[...prior.questions,q]};
 }else if(command.kind==='remap-material-question'){
  const q=prior.questions.find(q=>q.id===command.questionId),m=q&&prior.materials.find(m=>m.id===q.materialId);
  const available=readClassCoverage(snapshot)?.chapters.filter(c=>c.subjectId===m?.subjectId).flatMap(c=>c.sections)??[];
  if(!q||!m||!active(m.subjectId)||command.reviewed!==true||!Array.isArray(command.sectionIds)||command.sectionIds.some(id=>!available.some(s=>s.id===id)))return {error:'Review every required section for this question.'};
  // Preserve the original question version and all marks. Bind older
  // attempts to their previous scope before changing the mapping, so they
  // cannot be silently reinterpreted as evidence about a newly linked skill.
  const oldScope=materialSectionKey(q.sectionIds);
  const scopeChanged=oldScope!==materialSectionKey(command.sectionIds);
  next={...prior,questions:prior.questions.map(row=>{if(row.id!==q.id)return row;const updated={...row,sectionIds:[...command.sectionIds]};if(scopeChanged){delete updated.practiceIntent;delete updated.reviewedDifficulty;}return updated;}),attempts:scopeChanged?prior.attempts.map(row=>row.questionId===q.id&&row.scopeKey===undefined?{...row,scopeKey:oldScope}:row):prior.attempts};
 }else if(command.kind==='record-material-attempt'){
  const q=prior.questions.find(q=>q.id===command.questionId),m=q&&prior.materials.find(m=>m.id===q.materialId);
  if(!q||q.referenceOnly||q.rubric||q.objectiveTask||!m||!active(m.subjectId)||!archiveMatchesSubject(snapshot,m.subjectId,q.archive)||!materialQuestionEligible(q,m,readClassCoverage(snapshot))||!q.solution.trim()||q.maxMarks===null||q.maxMarks>400||q.reviewedAt!==command.questionReviewedAt||command.expectedSections!==undefined&&(!Array.isArray(command.expectedSections)||!command.expectedSections.every(id)||materialSectionKey(command.expectedSections)!==materialSectionKey(q.sectionIds))||!id(command.attemptId)||!id(command.sessionId)||prior.attempts.some(a=>a.id===command.attemptId)||!['paper','online'].includes(command.mode)||command.assistance!==undefined&&command.assistance!=='none'&&command.assistance!=='cue')return {error:'This question or attempt is unavailable or changed.'};
  const result=decodeMarkResponse(command.feedback,q.maxMarks);
  if(!result||!('feedback' in result)||command.feedback.earned!==result.feedback.earned)return {error:'Estimated mark breakdown is inconsistent.'};
  const firstInSession=!prior.attempts.some(a=>a.questionId===q.id&&a.sessionId===command.sessionId);
  if(materialAttemptCapacity(prior)===0)return {error:'Material attempt storage is full. Export or remove obsolete question records first.'};
  next={...prior,attempts:[...prior.attempts,{id:command.attemptId,questionId:q.id,sessionId:command.sessionId,at:now,mode:command.mode,marking:'estimated-ai',firstInSession,scopeKey:materialSectionKey(q.sectionIds),...(command.assistance===undefined?{}:{assistance:command.assistance}),feedback:result.feedback}]};
 }else if(command.kind==='record-material-objective-attempt'){
  const q=prior.questions.find(q=>q.id===command.questionId),m=q&&prior.materials.find(m=>m.id===q.materialId);
  if(!q?.objectiveTask||!m||!active(m.subjectId)||!materialQuestionEligible(q,m,readClassCoverage(snapshot))||q.reviewedAt!==command.questionReviewedAt||!Array.isArray(command.expectedSections)||!command.expectedSections.every(id)||materialSectionKey(command.expectedSections)!==materialSectionKey(q.sectionIds)||!id(command.attemptId)||!id(command.sessionId)||prior.attempts.some(a=>a.id===command.attemptId||a.questionId===q.id&&a.sessionId===command.sessionId)||!int(now,q.reviewedAt,8640000000000000)||!(command.assistance==='none'||command.assistance==='cue'))return {error:'The objective task or its reviewed scope is unavailable or changed.'};
  const result=assessObjectiveTask(q.objectiveTask,command.responses);
  if(!result)return {error:'Submit valid responses for every item, including explicit blanks.'};
  if(materialAttemptCapacity(prior)===0)return {error:'Material attempt storage is full.'};
  const firstInSession=true;
  next={...prior,attempts:[...prior.attempts,{id:command.attemptId,questionId:q.id,sessionId:command.sessionId,at:now,mode:'online',marking:'objective-key',objectiveOutcomes:result.outcomes,firstInSession,scopeKey:materialSectionKey(q.sectionIds),assistance:command.assistance,feedback:result.feedback}]};
 }else if(command.kind==='record-material-rubric-attempt'){
  const q=prior.questions.find(q=>q.id===command.questionId),m=q&&prior.materials.find(m=>m.id===q.materialId);
  if(!q?.rubric||!m||!active(m.subjectId)||!materialQuestionEligible(q,m,readClassCoverage(snapshot))||q.reviewedAt!==command.questionReviewedAt||!Array.isArray(command.expectedSections)||!command.expectedSections.every(id)||materialSectionKey(command.expectedSections)!==materialSectionKey(q.sectionIds)||!id(command.attemptId)||!id(command.sessionId)||prior.attempts.some(a=>a.id===command.attemptId)||!int(now,q.reviewedAt,8640000000000000)||!(command.assistance==='none'||command.assistance==='cue')||!(command.origin==='teacher-reported'||command.origin==='self-rubric')||command.confirmedSameResponse!==true)return {error:'Confirm the assessment of this exact completed response using its current reviewed rubric and scope.'};
  const result=assessReviewedRubric(q.rubric,command.scores);
  if(!result)return {error:'Enter an explicit valid award for every reviewed criterion.'};
  if(materialAttemptCapacity(prior)===0)return {error:'Material attempt storage is full.'};
  const firstInSession=!prior.attempts.some(a=>a.questionId===q.id&&a.sessionId===command.sessionId);
  next={...prior,attempts:[...prior.attempts,{id:command.attemptId,questionId:q.id,sessionId:command.sessionId,at:now,mode:'external',marking:command.origin,rubricScores:result.scores,firstInSession,scopeKey:materialSectionKey(q.sectionIds),assistance:command.assistance,feedback:result.feedback}]};
 }else if(command.kind==='set-material-teacher-comparison'){
  const q=prior.questions.find(q=>q.id===command.questionId),m=q&&prior.materials.find(m=>m.id===q.materialId);
  const a=prior.attempts.find(a=>a.id===command.attemptId&&a.questionId===command.questionId);
  if(!q||!m||!active(m.subjectId)||!a||a.marking!=='estimated-ai'||q.maxMarks===null||command.confirmedSameResponse!==true||!int(now,a.at,8640000000000000)||!(command.earned===null||int(command.earned,0,q.maxMarks)))return {error:'Confirm a teacher-awarded mark for this exact saved response, or explicitly clear its comparison.'};
  const earned=command.earned;
  next={...prior,attempts:prior.attempts.map(row=>{
   if(row.id!==a.id)return row;
   const {teacherComparison:previous,...rest}=row;void previous;
   return earned===null?rest:{...rest,teacherComparison:{earned,recordedAt:now}};
  })};
 }else if(command.kind==='set-material-attempt-disputed'){
  const q=prior.questions.find(q=>q.id===command.questionId),m=q&&prior.materials.find(m=>m.id===q.materialId);
  const a=prior.attempts.find(a=>a.id===command.attemptId&&a.questionId===command.questionId);
  if(!q||!m||!active(m.subjectId)||!a||typeof command.disputed!=='boolean')return {error:'This saved estimate is unavailable.'};
  next={...prior,attempts:prior.attempts.map(row=>{
   if(row.id!==a.id)return row;
   const {disputed:previous,...rest}=row;void previous;
   return command.disputed?{...rest,disputed:true}:rest;
  })};
 }else if(command.kind==='remove-material-question'){
  if(!prior.questions.some(q=>q.id===command.questionId))return {error:'Question unavailable.'};
  next={...prior,questions:prior.questions.filter(q=>q.id!==command.questionId),attempts:prior.attempts.filter(a=>a.questionId!==command.questionId)};
 }else if(command.kind==='remove-study-material'){
  if(!prior.materials.some(m=>m.id===command.materialId)||prior.questions.some(q=>q.materialId===command.materialId))return {error:'Remove the material’s reviewed questions first.'};
  next={...prior,materials:prior.materials.filter(m=>m.id!==command.materialId)};
 }else return {error:'Unknown study materials action.'};
 const verified=decode(next);
 if(!verified)return {error:'Check the question, marks, loss categories and private library size limits.'};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,studyMaterialsV1:verified}}};
}

/** Eligibility for independent evidence, not a claim that the AI mark is correct.
 * A disputed first response still occupies its original day/session; never
 * promote a later, potentially cued retry into independent evidence. */
export function independentMaterialAttempt(a:MaterialAttempt){
 return a.marking!=='objective-key'&&a.marking!=='self-rubric'&&a.marking!=='teacher-reported'&&a.firstInSession&&a.assistance==='none'&&a.disputed!==true&&Number.isFinite(a.feedback.max)&&a.feedback.max>0&&Number.isFinite(a.feedback.earned)&&a.feedback.earned>=0&&a.feedback.earned<=a.feedback.max;
}

/** Legacy attempts without a scope key are compatible until a reviewed remap
 * stamps their original scope. New attempts always carry an explicit key. */
export function materialAttemptMatchesScope(a:MaterialAttempt,q:SourceQuestion){
 return a.scopeKey===undefined||a.scopeKey===materialSectionKey(q.sectionIds);
}
