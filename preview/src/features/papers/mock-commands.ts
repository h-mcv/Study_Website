import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {documentUrl,schemeMatches,suggestedScheme,type PaperDocument} from './paper-catalogue.ts';
import {validQuestionHit,questionKey,type QuestionHit} from './question-search.ts';
import {recordPrepEvidence} from '../exam-prep/exam-prep-history.ts';
import {mistakeTypes} from './practice-marking.ts';
export type MockItem={id:string;file:string;page:number;subject:string;year:number;label:string;topic:string;snippet:string;reference:string;scheme:string|null;schemeURL:string|null};
export type MockCommand={kind:'add';item:MockItem}|{kind:'remove';id:string}|{kind:'move';id:string;target:string}|{kind:'start';minutes:number}|{kind:'finish'}|{kind:'score';id:string;percent:number;feedback:string;mistakeType:typeof mistakeTypes[number];year:number};
export type MockSave=(command:MockCommand)=>Promise<boolean>;
const filePattern=/^(lc|jc)\/[a-z0-9-]+\/\d{4}\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.pdf$/i;
const validFile=(file:unknown):file is string=>typeof file==='string'&&file.length<=600&&filePattern.test(file)&&file.split('/').every(part=>part!=='.'&&part!=='..');
const string=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
export function isMockItem(row:unknown):row is MockItem{
 return isRecord(row)&&validFile(row.file)&&typeof row.page==='number'&&Number.isInteger(row.page)&&row.page>=1&&row.page<=1000&&row.id===row.file+'#'+row.page&&string(row.subject,100)&&row.file.split('/')[1]===row.subject&&typeof row.year==='number'&&Number.isInteger(row.year)&&row.year>=1900&&row.year<=2100&&Number(row.file.split('/')[2])===row.year&&string(row.label,240)&&string(row.topic,150)&&typeof row.snippet==='string'&&row.snippet.length<=300&&string(row.reference,600);
}
export function buildMockItem(hit:QuestionHit,documents:readonly PaperDocument[],topic:string):MockItem|null{
 if(!validQuestionHit(hit,documents)||!string(topic,150))return null;
 const paper=documents.find(doc=>doc.id===hit.file&&doc.kind==='paper');if(!paper)return null;
 const scheme=suggestedScheme(paper,documents);
 return {id:questionKey(hit),file:paper.id,page:hit.page,subject:paper.subjectId,year:paper.year,label:paper.label,topic:topic.trim(),snippet:hit.snippet,reference:paper.year+' '+paper.subjectName+' · '+paper.label+' · page '+hit.page,scheme:scheme?.id??null,schemeURL:scheme?documentUrl(scheme):null};
}
function rawState(snapshot:LegacyStudySnapshot){
 if(snapshot.examPrep!==undefined&&!isRecord(snapshot.examPrep))return null;
 const prep=isRecord(snapshot.examPrep)?snapshot.examPrep:{};
 if(prep.mockItems!==undefined&&!Array.isArray(prep.mockItems))return null;
 if(prep.mockEnd!==undefined&&prep.mockEnd!==null&&(typeof prep.mockEnd!=='number'||!Number.isFinite(prep.mockEnd)||prep.mockEnd<0))return null;
 return {prep,rows:Array.isArray(prep.mockItems)?prep.mockItems:[],end:typeof prep.mockEnd==='number'?prep.mockEnd:null};
}
export function readSavedMock(snapshot:LegacyStudySnapshot,documents:readonly PaperDocument[]){
 const state=rawState(snapshot);if(!state)return null;
 const items=state.rows.filter(isMockItem).filter(row=>state.rows.filter(other=>isRecord(other)&&other.id===row.id).length===1);
 const available=items.filter(row=>validQuestionHit(row,documents));
 return {items,available,end:state.end,unreadable:state.rows.length-items.length,unavailable:items.length-available.length};
}
export function applyMockCommand(snapshot:LegacyStudySnapshot,command:MockCommand,documents:readonly PaperDocument[],now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 const state=rawState(snapshot);if(!state||!Number.isFinite(now)||now<0)return {error:'Saved mock records need recovery.'};
 const {prep,rows,end}=state;const active=end!==null&&end>now;
 const write=(changes:Record<string,unknown>)=>({snapshot:{...snapshot,examPrep:{...prep,...changes}}});
 if(command.kind==='finish'){if(end===null)return {error:'No timer is active.'};return write({mockEnd:null});}
 if(active)return {error:'Finish the current timed mock first.'};
 if(command.kind==='start'){
  if(!Number.isInteger(command.minutes)||command.minutes<1||command.minutes>360||!rows.some(row=>isMockItem(row)&&validQuestionHit(row,documents)))return {error:'Choose a duration and at least one available page.'};
  return write({mockEnd:now+command.minutes*60000});
 }
 if(command.kind==='add'){
  const item=command.item;if(!isMockItem(item)||!validQuestionHit(item,documents)||rows.length>=40||rows.some(row=>isRecord(row)&&row.id===item.id))return {error:'Choose a new available page; the mock supports up to 40 pages.'};
  const source=documents.find(doc=>doc.id===item.file&&doc.kind==='paper');if(!source||source.subjectId!==item.subject||source.year!==item.year||source.label!==item.label)return {error:'The source document changed.'};
  if(item.scheme!==null&&!schemeMatches(source,documents).some(row=>row.document.id===item.scheme&&documentUrl(row.document)===item.schemeURL)||item.scheme===null&&item.schemeURL!==null)return {error:'The selected marking scheme does not match the paper.'};
  return write({mockItems:[...rows,item]});
 }
 const matches=rows.filter(row=>isRecord(row)&&row.id===command.id);
 const row=matches[0];if(matches.length!==1||!isMockItem(row))return {error:'The saved page is unavailable or ambiguous.'};
 if(command.kind==='remove')return write({mockItems:rows.filter(item=>item!==row)});
 if(command.kind==='move'){
  const targets=rows.filter(item=>isRecord(item)&&item.id===command.target);
  if(targets.length!==1||!isMockItem(targets[0])||targets[0]===row)return {error:'Choose a distinct saved page.'};
  return write({mockItems:rows.map(item=>item===row?targets[0]:item===targets[0]?row:item)});
 }
 if(typeof command.percent!=='number'||!Number.isFinite(command.percent)||command.percent<0||command.percent>100||typeof command.feedback!=='string'||command.feedback.length>1200||!mistakeTypes.includes(command.mistakeType))return {error:'Enter a valid score and feedback.'};
 const result=recordPrepEvidence(snapshot,{subject:row.subject,topic:row.topic,score:command.percent/100,source:'paper',year:command.year,prompt:row.reference,answer:command.feedback.trim(),type:command.mistakeType},now);
 if('error' in result)return result;
 return {snapshot:{...result.snapshot,examPrep:{...(isRecord(result.snapshot.examPrep)?result.snapshot.examPrep:{}),mockEnd:null}}};
}
