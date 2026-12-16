import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {todayInIreland,prepareRecordedResult} from './assessment-model.ts';
export type HistoricalResultRow={kind:'test'|'exam';schoolYear:number;yearGroup:string;percent:number;name:string};
export type HistoricalResultsInput={subjectId:string;rows:HistoricalResultRow[]};
export const historicalYearGroups=['1st','2nd','3rd','TY','5th','6th','Other'] as const;
export function currentSchoolYear(today=todayInIreland()){const year=Number(today.slice(0,4));return Number(today.slice(5,7))>=9?year:year-1;}
export function schoolYearLabel(year:number){return year+'/'+String(year+1).slice(-2);}
export function applyHistoricalResults(snapshot:LegacyStudySnapshot,input:HistoricalResultsInput,today=todayInIreland()):{snapshot:LegacyStudySnapshot}|{error:string}{
 const subject=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(s=>isRecord(s)&&s.id===input.subjectId):[];
 if(subject.length!==1||!isRecord(subject[0])||typeof subject[0].name!=='string'||!Array.isArray(input.rows)||!input.rows.length||input.rows.length>100||snapshot.exams!==undefined&&!Array.isArray(snapshot.exams))return {error:'Choose an existing subject and one to 100 valid results.'};
 const current=currentSchoolYear(today),existing=Array.isArray(snapshot.exams)?snapshot.exams:[];
 const additions=[];
 for(const row of input.rows){
  if(!row||!['test','exam'].includes(row.kind)||!Number.isInteger(row.schoolYear)||row.schoolYear<current-12||row.schoolYear>current||(!historicalYearGroups.some(y=>y===row.yearGroup)&&row.yearGroup!=='')||typeof row.percent!=='number'||!Number.isFinite(row.percent)||row.percent<0||row.percent>100||typeof row.name!=='string'||row.name.length>120)return {error:'Check every school year, assessment type and percentage.'};
  const date=row.schoolYear===current?String(current)+'-09-01':String(row.schoolYear+1)+'-06-30';
  const prepared=prepareRecordedResult(null,{markingType:'percent',percent:row.percent,notes:''},today);
  if('error' in prepared)return {error:prepared.error};
  additions.push({id:crypto.randomUUID(),assessmentType:row.kind,kind:row.kind==='test'?'test':'other',name:row.name.trim()||(row.kind==='test'?'Past test':'Past exam'),historical:true,schoolYear:row.schoolYear,yearGroup:row.yearGroup,dateEstimated:true,start:date,end:date,sittings:[{id:crypto.randomUUID(),subjectId:input.subjectId,subjectName:subject[0].name,date,topicsUnknown:true,result:prepared.result}]});
 }
 if(existing.length+additions.length>5000)return {error:'Saved assessment history is full.'};
 return {snapshot:{...snapshot,exams:[...existing,...additions]}};
}
