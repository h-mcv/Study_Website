import {calendarSegments} from '../planner/planner-calendar.ts';
import {addDays,dayLabel,readDate,weekday,type ExamPeriod,type PlannerData,type PlannerEvent,type Segment} from '../planner/planner-model.ts';

export function examScheduleBounds(exam:ExamPeriod){
 const start=readDate(exam.start),end=readDate(exam.end);
 if(!start||!end||start>end)return null;
 return {first:addDays(start,-weekday(start)),last:addDays(end,-weekday(end))};
}

/** Display projection only. Never insert synthetic exam blocks into the saved
 * planner or count them a second time in study-time/workload calculations. */
export function examScheduleDays(data:PlannerData,exam:ExamPeriod,week:string){
 const bounds=examScheduleBounds(exam);
 if(!bounds||!readDate(week)||weekday(week)!==0||week<bounds.first||week>bounds.last)return [];
 const linked={...data,events:data.events.filter(event=>event.examPeriodId===exam.id)};
 return Array.from({length:7},(_,i)=>{
  const date=addDays(week,i),slots:Segment[]=[];
  if(date>=exam.start!&&date<=exam.end!){
   slots.push(...calendarSegments(linked,date));
   for(const [index,sitting] of exam.sittings.entries()){
    if(sitting.date!==date||sitting.start===null||sitting.end===null||!Number.isFinite(sitting.start)||!Number.isFinite(sitting.end)||sitting.start<0||sitting.end>1440||sitting.end<=sitting.start)continue;
    const eventId=JSON.stringify(['exam-sitting',exam.id,sitting.id,index]);
    const subject=data.subjectProfiles?.find(item=>item.id===sitting.subjectId);
    const title=sitting.subject+' exam',event:PlannerEvent={id:eventId,title,type:'examSitting',kind:'Exam',location:'',notes:sitting.notes,subjectId:sitting.subjectId??'',date,examPeriodId:exam.id,inSchool:true,supervised:false,skipDates:[],slots:[{id:sitting.id,index:0,start:sitting.start,end:sitting.end,days:[]}],color:subject?.color??'#335CFF'};
    slots.push({eventId,slotIndex:0,start:sitting.start,end:sitting.end,title,kind:event.kind,location:'',sourceDate:date,skipped:false,event});
   }
  }
  slots.sort((a,b)=>a.start-b.start||a.end-b.end);
  return {date,key:date,label:dayLabel(date,'full'),slots};
 });
}
