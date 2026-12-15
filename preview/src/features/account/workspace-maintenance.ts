import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {makeSubject,classifySubject,subjectNameKey} from '../../data/subject-profile.ts';
import {addDays,readDate,weekday} from '../planner/planner-model.ts';

type Result={snapshot:LegacyStudySnapshot}|{error:string};
type Row=Readonly<Record<string,unknown>>;
const scheduleKeys=['events','tasks','holidays','reminders'] as const;
const emptyArray=(value:unknown)=>value===undefined||Array.isArray(value)&&value.length===0;
const emptyObject=(value:unknown)=>value===undefined||isRecord(value)&&Object.keys(value).length===0;
const emptyTemplate=(value:unknown)=>emptyObject(value)||Array.isArray(value)&&value.length===0
 ||isRecord(value)&&isRecord(value.slots)&&Object.keys(value.slots).length===0
  &&Object.keys(value).every(key=>key==='slots'||key==='updatedAt')
  &&(value.updatedAt===undefined||typeof value.updatedAt==='number'&&Number.isFinite(value.updatedAt));
const colors=['#335CFF','#E75866','#1E83C7','#E38A27','#D447A9','#5E45CE','#8FAA31','#4FB0A5','#C2564E'] as const;
const periods=[['09:00','09:50'],['09:50','10:40'],['10:55','11:45'],['11:45','12:35'],['13:15','14:05'],['14:05','14:55']] as const;
const week=[[0,1,2,3,4,5],[0,5,1,2,3,6],[0,1,7,4,2,8],[3,0,1,5,4,6],[2,3,0,1,8,4]] as const;

/** This is a sample planner, not a way to manufacture real grades, rewards,
 * personal details or public statistics. Preserve any pre-existing subjects
 * and unrelated account records, and refuse a nonempty or unreadable planner. */
export function addSampleWeek(snapshot:LegacyStudySnapshot,cycle:'lc'|'jc',today:string,id:()=>string=()=>crypto.randomUUID()):Result{
 if(!readDate(today)||!['lc','jc'].includes(cycle))return {error:'Choose a valid sample week.'};
 if(![...scheduleKeys,'exams','examTasks','studySessionLog'].every(key=>emptyArray(snapshot[key]))||!emptyObject(snapshot.studyPlans))
  return {error:'Your planner already has saved work. Sample data is only available in an empty planner.'};
 if(!emptyObject(snapshot.settings.periodAssignments)||!emptyTemplate(snapshot.settings.customStudyTimetable))
  return {error:'Review your saved school or custom timetable before adding a sample week.'};
 if(snapshot.subjects!==undefined&&!Array.isArray(snapshot.subjects))return {error:'Saved subjects need review.'};
 const source=(snapshot.subjects??[]) as unknown[];
 if(source.some(row=>!isRecord(row)||typeof row.id!=='string'||!row.id||typeof row.name!=='string'||!row.name.trim())||new Set(source.map(row=>(row as Row).id)).size!==source.length)
  return {error:'Saved subject identities need review.'};
 const subjects=[...source] as Row[];
 const names=cycle==='lc'?['Maths','English','Physics','Economics','Spanish','Applied Maths','Music','SPHE','PE']:['Maths','English','Science','History','Spanish','Irish','Music','SPHE','PE'];
 const ids:string[]=[];
 for(let index=0;index<names.length;index++){
  const name=names[index]!,taxonomy=classifySubject(name)?.id;
  const matches=subjects.filter(row=>subjectNameKey(row.name as string)===subjectNameKey(name)||!!taxonomy&&row.taxonomyId===taxonomy);
  if(matches.length>1||matches[0]?.active===false)return {error:'Review duplicate or inactive sample subject matches in Classes first.'};
  if(matches[0]){ids.push(matches[0].id as string);continue;}
  const subject={...makeSubject(name,id()),color:colors[index],examSubject:index<7};
  subjects.push(subject);ids.push(subject.id);
 }
 if(new Set(subjects.map(row=>row.id)).size!==subjects.length)return {error:'Sample subject identities collided.'};
 const start=addDays(today,-weekday(today));
 const termStart=snapshot.settings.termStart,termEnd=snapshot.settings.termEnd;
 if((termStart||termEnd)&&(!readDate(termStart)||!readDate(termEnd)||String(termStart)>today||String(termEnd)<today))
  return {error:'Your school term does not include today. Review the term dates before adding a sample week.'};
 const slot=(days:readonly number[],start:string,end:string)=>({id:id(),days:[...days],start,end});
 const events=names.map((name,index)=>({id:id(),type:'class',name,subjectId:ids[index],color:colors[index],inSchool:true,details:'Sample class',date:'',skipDates:[],slots:week.flatMap((day,d)=>day.flatMap((subject,p)=>subject===index?[slot([d],periods[p]![0],periods[p]![1])]:[]))}));
 const event=(name:string,type:string,color:string,days:readonly number[],start:string,end:string,inSchool=false,extra:Row={})=>({id:id(),name,type,color,subjectId:'',inSchool,details:'Sample event',date:'',skipDates:[],slots:[slot(days,start,end)],...extra});
 const all=[0,1,2,3,4,5,6],school=[0,1,2,3,4];
 const schedule=[...events,event('Sleep','sleep','#746B91',all,'23:00','07:00'),event('Breakfast','meal','#B08D57',all,'07:15','07:45'),event('Lunch','meal','#B08D57',school,'12:35','13:15',true),event('Dinner','meal','#B08D57',all,'18:00','18:15'),event('Basketball training','activity','#E38A27',[1],'16:00','17:15'),event('Debating club','activity','#D447A9',[2],'16:00','17:00'),event('Part-time job','activity','#6B7280',[5],'10:00','15:00'),event('Supervised study','study','#1F8A7A',[0,1,3],'18:15','20:30',true,{studyKind:'supervised',skippable:false}),event('Self study','study','#2D9B6C',[2,4],'17:00','18:00',false,{studyKind:'self',skippable:true})];
 const homework=(title:string,index:number,offset:number,minutes:number,type='homework',online=false,done=false)=>({id:id(),title,type,subjectId:ids[index],due:addDays(start,offset),minutes,online,important:type==='project',details:'Sample task',done});
 const tasks=[homework('Complete algebra problem set',0,2,45),homework(names[2]+': forces & motion worksheet',2,3,40),homework('Spanish oral practice recording',4,4,30,'homework',true),homework(cycle==='lc'?'Economics case study — inflation':'History research project',3,9,90,'project'),homework('English poetry comparison essay',1,6,60),homework(cycle==='lc'?'Applied Maths: projectiles questions':'Irish vocabulary revision',5,1,35),homework('Music listening log',6,7,20),homework('Maths: completed revision sheet',0,-2,40,'homework',false,true)];
 const labels=cycle==='lc'?['Differentiation','Hamlet','Mechanics — forces','Elasticity of demand','Subjunctive mood','Projectiles','Set works analysis']:['Algebra','Poetry','Forces and motion','Historical sources','Oral practice','Vocabulary','Music listening'];
 if(snapshot.classTopics!==undefined&&!Array.isArray(snapshot.classTopics))return {error:'Saved topics need review.'};
 const existingTopics=(snapshot.classTopics??[]) as unknown[];
 if(existingTopics.some(row=>!isRecord(row)||typeof row.id!=='string'||!row.id||typeof row.subjectId!=='string'||typeof row.label!=='string')||new Set(existingTopics.map(row=>(row as Row).id)).size!==existingTopics.length)
  return {error:'Saved topic identities need review.'};
 const classTopics=[...existingTopics,...labels.flatMap((label,index)=>existingTopics.some(row=>isRecord(row)&&row.subjectId===ids[index]&&typeof row.label==='string'&&subjectNameKey(row.label)===subjectNameKey(label))?[]:[{id:id(),subjectId:ids[index],label,status:'learning',rating:null,createdDate:today,pausedDate:null,completedDate:null,lastStudied:null,difficultyRatings:[]}])];
 if(new Set(classTopics.map(row=>(row as Row).id)).size!==classTopics.length)return {error:'Sample topic identities collided.'};
 return {snapshot:{...snapshot,subjects,events:schedule,tasks,classTopics,settings:{...snapshot.settings,termStart:termStart||addDays(start,-60),termEnd:termEnd||addDays(start,240)}}};
}

/** The legacy reset silently discarded the whole study blob. Until the
 * separately stored answers, deck tombstones and shared copies have a
 * verified full-reset contract, reset only the explicitly reviewed planner
 * fields and never orphan linked work. */
export function plannerResetReview(snapshot:LegacyStudySnapshot){
 const counts=Object.fromEntries(scheduleKeys.map(key=>{const rows=snapshot[key];return [key,Array.isArray(rows)?rows.length:0];})) as Record<typeof scheduleKeys[number],number>;
 if(scheduleKeys.some(key=>snapshot[key]!==undefined&&!Array.isArray(snapshot[key])))return {status:'blocked' as const,reason:'Unreadable schedule data must be recovered first.',counts};
 if(!['exams','examTasks','studySessionLog'].every(key=>emptyArray(snapshot[key]))||!emptyObject(snapshot.studyPlans)||!emptyObject(snapshot.settings.periodAssignments)||!emptyTemplate(snapshot.settings.customStudyTimetable)||!emptyObject(snapshot.examPrep))
  return {status:'blocked' as const,reason:'This planner has linked exams, study history, coursework or managed schedules. Remove individual records instead so linked work is retained.',counts};
 const events=Array.isArray(snapshot.events)?snapshot.events:[];
 if(events.some(row=>!isRecord(row)||row.periodBased===true||!!row.presetKey||!!row.examPeriodId||!!row.replacesEventId))return {status:'blocked' as const,reason:'Managed or replacement timetable events must be reviewed individually.',counts};
 if(!Object.values(counts).some(count=>count>0))return {status:'empty' as const,counts};
 return {status:'ready' as const,counts};
}
export function resetPlannerSchedule(snapshot:LegacyStudySnapshot):Result{
 const review=plannerResetReview(snapshot);
 if(review.status!=='ready')return {error:review.status==='blocked'?review.reason:'The planner is already empty.'};
 return {snapshot:{...snapshot,events:[],tasks:[],holidays:[],reminders:[]}};
}
