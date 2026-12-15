import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {academicScore} from './engine.ts';
import {schemeMatches,type PaperDocument} from '../papers/paper-catalogue.ts';
import {type MarkFeedback} from '../papers/practice-marking.ts';

export type ArchiveSelection={paperId:string;schemeId:string;paperPage?:number;paperEndPage?:number;schemePage:number;schemeEndPage?:number;subjectKey:string;paperYear:number};
export type MarkCapture={attemptId:string;archive?:ArchiveSelection;repeated:boolean};
export type ExamMarkEvidence={version:1;attemptId:string;origin:'estimated-ai';independence:'unknown'|'repeat';max:number;earned:number;points:{criterion:string;available:number;awarded:number}[];archive?:ArchiveSelection};
const page=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=1000;
const year=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=1900&&v<=2100;
const attemptId=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const path=(v:unknown):v is string=>typeof v==='string'&&v.length<=600&&/^(lc|jc)\/[a-z0-9-]+\/\d{4}\/(?:[a-z0-9._-]+\/)*[a-z0-9._-]+\.pdf$/i.test(v)&&v.split('/').every(p=>p!=='.'&&p!=='..');
export function readArchive(v:unknown,subjectKey:string):ArchiveSelection|null{
 if(!isRecord(v)||!path(v.paperId)||!path(v.schemeId)||v.paperId===v.schemeId||v.subjectKey!==subjectKey||!year(v.paperYear)||!page(v.schemePage)||v.paperPage!==undefined&&!page(v.paperPage)||v.paperEndPage!==undefined&&(!page(v.paperEndPage)||!page(v.paperPage)||v.paperEndPage<=v.paperPage||v.paperEndPage-v.paperPage>=6)||v.schemeEndPage!==undefined&&(!page(v.schemeEndPage)||v.schemeEndPage<=v.schemePage||v.schemeEndPage-v.schemePage>=6))return null;
 const prefix=v.paperId.split('/').slice(0,3).join('/')+'/';
 if(prefix!==v.schemeId.split('/').slice(0,3).join('/')+'/'||prefix.split('/')[1]!==subjectKey||Number(prefix.split('/')[2])!==v.paperYear)return null;
 return {paperId:v.paperId,schemeId:v.schemeId,subjectKey,paperYear:v.paperYear,schemePage:v.schemePage,...(v.schemeEndPage===undefined?{}:{schemeEndPage:v.schemeEndPage}),...(v.paperPage===undefined?{}:{paperPage:v.paperPage}),...(v.paperEndPage===undefined?{}:{paperEndPage:v.paperEndPage})};
}
/** A selected, reviewed archive pair is contextual provenance, not proof that the
 * typed question or edited excerpt exactly reproduces the source PDF. */
export function archiveSelection(paper:PaperDocument,scheme:PaperDocument,schemePage:number,paperPage?:number,paperEndPage?:number,schemeEndPage?:number):ArchiveSelection|null{
 if(paper.kind!=='paper'||scheme.kind!=='scheme'||!schemeMatches(paper,[paper,scheme]).some(m=>m.document.id===scheme.id))return null;
 return readArchive({paperId:paper.id,schemeId:scheme.id,subjectKey:paper.subjectId,paperYear:paper.year,schemePage,...(schemeEndPage===undefined?{}:{schemeEndPage}),...(paperPage===undefined?{}:{paperPage}),...(paperEndPage===undefined?{}:{paperEndPage})},paper.subjectId);
}
export function createExamMarkEvidence(capture:unknown,feedback:MarkFeedback,subjectKey:string):ExamMarkEvidence|null{
 if(!isRecord(capture)||!attemptId(capture.attemptId)||typeof capture.repeated!=='boolean')return null;
 const archive=capture.archive===undefined?null:readArchive(capture.archive,subjectKey);
 if(capture.archive!==undefined&&!archive)return null;
 return readExamMarkEvidence({version:1,attemptId:capture.attemptId,origin:'estimated-ai',independence:capture.repeated?'repeat':'unknown',earned:feedback.earned,max:feedback.max,points:feedback.points.map(({criterion,available,awarded})=>({criterion,available,awarded})),...(archive?{archive}:{})},subjectKey);
}
export function readExamMarkEvidence(v:unknown,subjectKey:string):ExamMarkEvidence|null{
 if(!isRecord(v)||v.version!==1||!attemptId(v.attemptId)||v.origin!=='estimated-ai'||v.independence!=='unknown'&&v.independence!=='repeat'||typeof v.max!=='number'||!Number.isInteger(v.max)||v.max<1||v.max>400||typeof v.earned!=='number'||!Number.isFinite(v.earned)||v.earned<0||v.earned>v.max||!Array.isArray(v.points)||!v.points.length||v.points.length>30)return null;
 const points:ExamMarkEvidence['points']=[],keys=new Set<string>();
 for(const p of v.points){
  if(!isRecord(p)||typeof p.criterion!=='string'||!p.criterion.trim()||p.criterion.length>300||typeof p.available!=='number'||!Number.isFinite(p.available)||p.available<=0||typeof p.awarded!=='number'||!Number.isFinite(p.awarded)||p.awarded<0||p.awarded>p.available)return null;
  const key=p.criterion.trim().toLowerCase().replace(/\s+/g,' ');if(keys.has(key))return null;keys.add(key);
  points.push({criterion:p.criterion.trim(),available:p.available,awarded:p.awarded});
 }
 const total=points.reduce((s,p)=>s+p.available,0);
 if(Math.abs(total-v.max)>.001||Math.abs(academicScore(points.map(p=>({max:p.available,score:p.awarded/p.available})))*total-v.earned)>.001)return null;
 const archive=v.archive===undefined?null:readArchive(v.archive,subjectKey);
 if(v.archive!==undefined&&!archive)return null;
 return {version:1,attemptId:v.attemptId,origin:'estimated-ai',independence:v.independence,max:v.max,earned:v.earned,points,...(archive?{archive}:{})};
}
/** Descriptive examination evidence. Never interpret unknown assistance as
 * independent transfer, and never double-count these rows as flashcard evidence. */
export function readExamEvidence(snapshot:LegacyStudySnapshot,now:number){
 const prep=snapshot.examPrep;
 if(!Number.isFinite(now)||!isRecord(prep)||!Array.isArray(prep.attempts)||prep.attempts.length>20_000)return {status:'unavailable' as const};
 const counts=new Map<string,number>();
 for(const row of prep.attempts)if(isRecord(row)&&isRecord(row.learningMark)&&attemptId(row.learningMark.attemptId))counts.set(row.learningMark.attemptId,(counts.get(row.learningMark.attemptId)??0)+1);
 const results:{subject:string;topic:string;at:number;targetYear:number;mark:ExamMarkEvidence}[]=[];
 let ignored=0,unclassified=0;
 for(const row of prep.attempts){
  if(!isRecord(row)||row.source!=='marking')continue;
  if(row.learningMark===undefined){unclassified++;continue;}
  if(typeof row.subject!=='string'||!row.subject||typeof row.topic!=='string'||!row.topic||typeof row.at!=='number'||!Number.isFinite(row.at)||row.at<0||row.at>now||!year(row.year)||typeof row.score!=='number'){ignored++;continue;}
  const mark=readExamMarkEvidence(row.learningMark,row.subject);
  if(!mark||counts.get(mark.attemptId)!==1||!Number.isFinite(row.score)||Math.abs(mark.earned/mark.max-row.score)>1e-8){ignored++;continue;}
  results.push({subject:row.subject,topic:row.topic,at:row.at,targetYear:row.year,mark});
 }
 const groups=new Map<string,{subject:string;topic:string;targetYear:number;attempts:number;archiveLinked:number;repeats:number;earned:number;available:number}>();
 for(const row of results){
  const key=JSON.stringify([row.subject,row.topic,row.targetYear]),group=groups.get(key)??{subject:row.subject,topic:row.topic,targetYear:row.targetYear,attempts:0,archiveLinked:0,repeats:0,earned:0,available:0};
  group.attempts++;group.archiveLinked+=Number(!!row.mark.archive);group.repeats+=Number(row.mark.independence==='repeat');group.earned+=row.mark.earned;group.available+=row.mark.max;groups.set(key,group);
 }
 return {status:'ready' as const,results:results.sort((a,b)=>b.at-a.at||a.mark.attemptId.localeCompare(b.mark.attemptId)),groups:[...groups.values()],ignored,unclassified};
}
