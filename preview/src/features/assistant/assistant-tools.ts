import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readPlannerData} from '../planner/backup-planner.ts';
import {applyPlannerCommand,type PlannerCommand} from '../planner/planner-commands.ts';
import {readDate,readTime,timeLabel,addDays,type EventKind} from '../planner/planner-model.ts';
import {applyFlashcardCommand,editableFlashcardDecks,type FlashcardCommand} from '../flashcards/flashcard-commands.ts';
import {applyCourseCommand,readCourses,readFavourites,type CourseCommand} from '../cao/cao-records.ts';
import type {StudyMutation} from '../../data/account-study-writer.ts';

type Args=Record<string,unknown>;
export type AssistantToolCall={name:string;args:Args};
type Check=(v:unknown)=>boolean;
const str=(max=160,empty=false):Check=>v=>typeof v==='string'&&v.length<=max&&(empty||!!v.trim());
const date:Check=v=>!!readDate(v);
const time:Check=v=>readTime(v)!==null;
const optionalTime:Check=v=>v===''||time(v);
const bool:Check=v=>typeof v==='boolean';
const integer=(min:number,max:number):Check=>v=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
const oneOf=(...values:string[]):Check=>v=>typeof v==='string'&&values.includes(v);
const ref:Check=v=>typeof v==='string'&&/^[a-z][1-9][0-9]{0,5}$/.test(v);
const subject:Check=v=>v===''||ref(v);
const code:Check=v=>typeof v==='string'&&/^[A-Z]{2}\d{3}$/.test(v);
const cards:Check=v=>Array.isArray(v)&&v.length>=1&&v.length<=30&&v.every(c=>isRecord(c)&&Object.keys(c).length===2&&str(1000)(c.front)&&str(2000)(c.back))&&JSON.stringify(v).length<=18000;
const days:Check=v=>Array.isArray(v)&&v.length<=7&&v.every(d=>integer(0,6)(d))&&new Set(v).size===v.length;
const points:Check=v=>v===null||integer(0,625)(v);
type Definition={description:string;fields:Record<string,Check>};
const definitions={
 create_task:{description:'Create homework/project; subject is a subject reference or empty; category homework/project; due YYYY-MM-DD; minutes 0 if unknown.',fields:{title:str(),subject,category:oneOf('homework','project'),due:date,minutes:integer(0,10000),notes:str(1000,true),online:bool,important:bool}},
 rename_task:{description:'Rename an existing task, keeping all other fields.',fields:{task:ref,title:str()}},
 set_task_notes:{description:'Replace notes for one task only.',fields:{task:ref,notes:str(1000,true)}},
 set_task_estimate:{description:'Set estimated task minutes.',fields:{task:ref,minutes:integer(0,10000)}},
 set_task_priority:{description:'Set a task important or not.',fields:{task:ref,important:bool}},
 set_task_online:{description:'Mark task as online or not.',fields:{task:ref,online:bool}},
 set_task_subject:{description:'Change task subject; empty clears subject.',fields:{task:ref,subject}},
 set_task_category:{description:'Change homework/project category.',fields:{task:ref,category:oneOf('homework','project')}},
 set_task_done:{description:'Complete or reopen a homework/project.',fields:{task:ref,done:bool}},
 reschedule_task:{description:'Change unfinished task deadline.',fields:{task:ref,due:date}},
 delete_task:{description:'Delete one explicitly requested homework/project.',fields:{task:ref}},
 create_reminder:{description:'Create reminder, date YYYY-MM-DD, time HH:MM or empty, important boolean.',fields:{text:str(),date,time:optionalTime,important:bool}},
 edit_reminder:{description:'Update one general reminder. Supply all displayed values, time empty if none.',fields:{reminder:ref,text:str(),date,time:optionalTime,important:bool}},
 dismiss_reminder:{description:'Dismiss one reminder.',fields:{reminder:ref}},
 create_event:{description:'Create one dated or weekly event. type class/activity/sleep/meal/travel/study; date empty for recurring; days 0=Mon through 6=Sun, [] for dated; subject ref or empty. Same-day times, supervised only for study.',fields:{title:str(),type:oneOf('class','activity','sleep','meal','travel','study'),date:v=>v===''||date(v),days,start:time,end:time,subject,location:str(160,true),notes:str(1000,true),inSchool:bool,supervised:bool}},
 move_event:{description:'Move a simple one-slot dated event to new date and times; preserves its other fields. Not school-managed or supervised.',fields:{event:ref,date,start:time,end:time}},
 skip_event:{description:'Skip or restore one self-study occurrence (not supervised/class).',fields:{event:ref,date,skipped:bool}},
 delete_event:{description:'Delete one non-managed, non-supervised, one-slot dated event, not an entire weekly series.',fields:{event:ref}},
 create_holiday:{description:'Create holiday/dayoff range.',fields:{title:str(),start:date,end:date,category:oneOf('holiday','dayoff')}},
 edit_holiday:{description:'Edit holiday/dayoff range.',fields:{holiday:ref,title:str(),start:date,end:date,category:oneOf('holiday','dayoff')}},
 delete_holiday:{description:'Delete a specific holiday/dayoff range.',fields:{holiday:ref}},
 set_term:{description:'Set term start and end dates.',fields:{start:date,end:date}},
 create_subject:{description:'Add one new subject.',fields:{title:str()}},
 create_exam:{description:'Create standalone exam sitting, with existing subject and start/end times.',fields:{title:str(),subject:ref,date,start:time,end:time,notes:str(1000,true)}},
 generate_study_plan:{description:'Generate study plan for a date.',fields:{date}},
 set_planning_mode:{description:'Set planning mode topics/subject/custom/none.',fields:{mode:oneOf('topics','subject','custom','none')}},
 create_flashcard_deck:{description:'Create private flashcard deck from 1–30 front/back pairs, for an existing subject.',fields:{subject:ref,topic:str(120),cards}},
 add_flashcards:{description:'Append 1–30 front/back pairs to a private deck; existing cards are preserved.',fields:{deck:ref,cards}},
 rename_flashcard_deck:{description:'Rename a private deck.',fields:{deck:ref,topic:str(120)}},
 move_flashcard_deck:{description:'Move private deck to another subject.',fields:{deck:ref,subject:ref}},
 set_flashcard_order:{description:'Enable/disable keeping original card order.',fields:{deck:ref,keepOrder:bool}},
 add_flashcard_section:{description:'Add a new top-level section to a private deck.',fields:{deck:ref,title:str(120)}},
 add_cao_course:{description:'Add a CAO course choice; code like DN670, name, lastYearPoints null if unknown, notes.',fields:{code,name:str(200),lastYearPoints:points,notes:str(1000,true)}},
 remove_cao_course:{description:'Remove one CAO choice from preference list.',fields:{course:ref}},
 move_cao_course:{description:'Move course one place up or down; direction -1 or 1.',fields:{course:ref,direction:v=>v===-1||v===1}},
 favourite_cao_course:{description:'Favourite or unfavourite specified CAO course code.',fields:{code,selected:bool}},
} satisfies Record<string,Definition>;
export const assistantToolDescriptions=Object.entries(definitions).map(([name,d])=>name+'('+Object.keys(d.fields).join(', ')+'): '+d.description).join('\n');
export function decodeAssistantTool(value:unknown):AssistantToolCall|undefined{
 if(!isRecord(value)||typeof value.name!=='string'||!Object.hasOwn(definitions,value.name)||!isRecord(value.args)||Object.keys(value).length!==2)return;
 const d:Definition=definitions[value.name as keyof typeof definitions],a=value.args;
 if(Object.keys(a).length!==Object.keys(d.fields).length||!Object.entries(d.fields).every(([key,check])=>Object.hasOwn(a,key)&&check(a[key])))return;
 return {name:value.name,args:a};
}
const short=(v:unknown,n=120)=>typeof v==='string'?v.slice(0,n):'';
/** References are ephemeral and scoped to the current revision, not database IDs.
 * Only the displayed bounded records can be addressed. No notes, card contents,
 * account IDs, raw settings, or complete state go to the model. */
function targets(snapshot:LegacyStudySnapshot){
 const p=readPlannerData(snapshot);
 return {p,subjects:p.subjects,tasks:p.tasks.filter(t=>t.type==='homework'||t.type==='project'),
  events:p.events,holidays:p.holidays,
  reminders:(p.reminders??[]).filter(r=>!r.dismissed),
  decks:editableFlashcardDecks(snapshot),courses:readCourses(snapshot)};
}
export function assistantToolContext(snapshot:LegacyStudySnapshot,question=''){
 const t=targets(snapshot);
 const words=[...new Set(question.toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu)??[])].slice(0,100);
 function pick<T,R>(rows:readonly T[],limit:number,search:(row:T)=>string,project:(row:T,index:number)=>R):R[]{
  return rows.map((row,index)=>({row,index,score:words.reduce((total,word)=>total+(search(row).toLocaleLowerCase().includes(word)?word.length:0),0)}))
   .sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,limit).map(({row,index})=>project(row,index));
 }
 const context={
  subjects:pick(t.subjects,30,s=>s.name,(s,i)=>({ref:'s'+(i+1),name:short(s.name)})),
  tasks:pick(t.tasks,30,x=>x.title+' '+x.subject+' '+(x.due??''),(x,i)=>({ref:'t'+(i+1),title:short(x.title),subject:short(x.subject,60),due:x.due,done:x.done,minutes:x.minutes,category:x.type,important:x.important??false})),
  events:pick(t.events,25,x=>x.title+' '+x.type+' '+(x.date??''),(x,i)=>({ref:'e'+(i+1),title:short(x.title),type:x.type,date:x.date,managed:!!x.managedSchedule,supervised:x.supervised,slots:x.slots.slice(0,3).map(s=>({start:timeLabel(s.start),end:timeLabel(s.end),days:s.days}))})),
  reminders:pick(t.reminders,20,x=>x.text+' '+x.date,(x,i)=>({ref:'r'+(i+1),text:short(x.text),date:x.date,time:x.time??'',important:x.important,general:!!x.general})),
  holidays:pick(t.holidays,12,x=>x.name+' '+x.start,(x,i)=>({ref:'h'+(i+1),title:short(x.name),start:x.start,end:x.end,category:x.kind})),
  decks:pick(t.decks,25,x=>short(x.raw.topic)+' '+(t.p.subjects.find(s=>s.id===x.raw.subjectId)?.name??''),(x,i)=>({ref:'d'+(i+1),topic:short(x.raw.topic),subject:short(t.p.subjects.find(s=>s.id===x.raw.subjectId)?.name),cards:x.cards.length})),
  courses:pick(t.courses,15,x=>x.name+' '+x.code,(x,i)=>({ref:'c'+(i+1),name:short(x.name),code:x.code,points:x.lastYearPoints})),
  favourites:readFavourites(snapshot).slice(0,30),
  term:t.p.term,planningMode:t.p.planningMode??null,
  counts:{tasks:t.p.tasks.length,events:t.p.events.length,subjects:t.p.subjects.length},
 };
 const lists=[context.tasks,context.events,context.reminders,context.holidays,context.decks,context.courses,context.subjects];
 while(JSON.stringify(context).length>6000){const longest=lists.reduce((a,b)=>a.length>=b.length?a:b);if(!longest.length)break;longest.pop();}
 return context;
}
export function toolReferencesVisible(call:AssistantToolCall,context:ReturnType<typeof assistantToolContext>){
 const lists={task:context.tasks,event:context.events,reminder:context.reminders,holiday:context.holidays,deck:context.decks,course:context.courses,subject:context.subjects};
 return Object.entries(lists).every(([key,rows])=>!Object.hasOwn(call.args,key)||key==='subject'&&call.args[key]===''||rows.some(row=>row.ref===call.args[key]));
}
function item<T>(rows:readonly T[],prefix:string,value:unknown):T|undefined{
 return typeof value==='string'&&value.startsWith(prefix)?rows[Number(value.slice(1))-1]:undefined;
}
type Prepared={label:string;change:StudyMutation};
export function prepareAssistantTool(value:unknown,snapshot:LegacyStudySnapshot,today:string,allowCao=true):Prepared|null{
 const call=decodeAssistantTool(value);if(!call||!readDate(today))return null;
 const a=call.args,t=targets(snapshot);
 const s=(key:string)=>a[key] as string, n=(key:string)=>a[key] as number, b=(key:string)=>a[key] as boolean;
 const task=item(t.tasks,'t',a.task),event=item(t.events,'e',a.event),reminder=item(t.reminders,'r',a.reminder),holiday=item(t.holidays,'h',a.holiday),deck=item(t.decks,'d',a.deck),course=item(t.courses,'c',a.course);
 const selectedSubject=item(t.subjects,'s',a.subject);
 if(Object.hasOwn(a,'subject')&&a.subject!==''&&!selectedSubject)return null;
 const subjectId=selectedSubject?.id??'';
 const subjectName=selectedSubject?.name??'No subject';
 const planner=(label:string,command:PlannerCommand):Prepared=>({label,change:current=>applyPlannerCommand(current,command)});
 const flash=(label:string,command:FlashcardCommand):Prepared=>({label,change:current=>applyFlashcardCommand(current,command)});
 const cao=(label:string,command:CourseCommand):Prepared|null=>allowCao?{label,change:current=>applyCourseCommand(current,command)}:null;
 const dateRange=()=>s('start')<=s('end');
 const timeRange=()=>readTime(a.start)!<readTime(a.end)!&&readTime(a.start)!<1440;
 const namedTask=task?task.title+' ('+(task.subject||'No subject')+', '+(task.due??'No deadline')+')':'';
 switch(call.name){
  case 'create_task':return planner('Create '+s('category')+': '+s('title')+' — '+subjectName,{kind:'save-task',title:s('title'),category:a.category as 'homework'|'project',subjectId,due:s('due'),minutes:n('minutes'),notes:s('notes'),online:b('online'),important:b('important')});
  case 'rename_task':case 'set_task_notes':case 'set_task_estimate':case 'set_task_priority':case 'set_task_online':case 'set_task_subject':case 'set_task_category':{
   if(!task||!task.due||task.type!=='homework'&&task.type!=='project')return null;
   const command:Extract<PlannerCommand,{kind:'save-task'}>={kind:'save-task',id:task.id,title:task.title,category:task.type,subjectId:task.subjectId,due:task.due,minutes:task.minutes??0,notes:task.notes,online:task.online,important:task.important??false};
   if(call.name==='rename_task')command.title=s('title');
   if(call.name==='set_task_notes')command.notes=s('notes');
   if(call.name==='set_task_estimate')command.minutes=n('minutes');
   if(call.name==='set_task_priority')command.important=b('important');
   if(call.name==='set_task_online')command.online=b('online');
   if(call.name==='set_task_subject')command.subjectId=subjectId;
   if(call.name==='set_task_category')command.category=a.category as 'homework'|'project';
   const fieldByTool:Record<string,string>={rename_task:'title',set_task_notes:'details',set_task_estimate:'minutes',set_task_priority:'important',set_task_online:'online',set_task_subject:'subjectId',set_task_category:'type'};
   const field=fieldByTool[call.name]!;
   return {label:'Edit '+namedTask+(call.name==='set_task_subject'?' → '+subjectName:''),change:current=>{
    const checked=applyPlannerCommand(current,command);if('error' in checked)return checked;
    const updated=Array.isArray(checked.snapshot.tasks)?checked.snapshot.tasks.find(row=>isRecord(row)&&row.id===task.id):undefined;
    if(!isRecord(updated)||!Array.isArray(current.tasks))return {error:'Task data needs recovery.'};
    return {snapshot:{...current,tasks:current.tasks.map(row=>isRecord(row)&&row.id===task.id?{...row,[field]:updated[field]}:row)}};
   }};
  }
  case 'set_task_done':return task&&task.done!==b('done')?planner((b('done')?'Complete ':'Reopen ')+namedTask,{kind:'complete-task',id:task.id,done:b('done')}):null;
  case 'reschedule_task':return task&&!task.done&&task.due!==a.due?planner('Change deadline: '+namedTask,{kind:'reschedule-task',id:task.id,due:s('due')}):null;
  case 'delete_task':return task?planner('Delete task: '+namedTask,{kind:'delete-task',id:task.id}):null;
  case 'create_reminder':case 'edit_reminder':
   if(call.name==='edit_reminder'&&!reminder?.general)return null;
   return planner(call.name==='edit_reminder'?'Edit reminder: '+reminder!.text:'Create reminder: '+s('text'),{kind:'save-general-reminder',...(call.name==='edit_reminder'?{id:reminder!.id}:{}),text:s('text'),date:s('date'),time:s('time'),important:b('important')});
  case 'dismiss_reminder':return reminder?planner('Dismiss reminder: '+reminder.text+' ('+reminder.date+')',{kind:'dismiss-reminder',id:reminder.id}):null;
  case 'create_event':{
   const weekdays=a.days as number[],dated=s('date'),type=a.type as EventKind;
   if(!timeRange()||dated&&(dated<today||weekdays.length>0)||!dated&&!weekdays.length||b('supervised')&&type!=='study')return null;
   return planner('Create event: '+s('title')+' — '+subjectName,{kind:'save-event',event:{slotIndex:0,title:s('title'),type,date:dated,days:weekdays,start:s('start'),end:s('end'),subjectId,location:s('location'),notes:s('notes'),inSchool:b('inSchool'),supervised:b('supervised')}});
  }
  case 'move_event':{
   if(!event||!event.date||event.slots.length!==1||event.managedSchedule||event.supervised||event.replacementOf||event.date<today||s('date')<today||!timeRange()||!['class','activity','sleep','meal','travel','study'].includes(event.type))return null;
   return planner('Move '+event.title+' from '+event.date+' '+timeLabel(event.slots[0]!.start),{kind:'save-event',event:{id:event.id,slotIndex:event.slots[0]!.index,title:event.title,type:event.type as EventKind,date:s('date'),days:[],start:s('start'),end:s('end'),subjectId:event.subjectId,location:event.location,notes:event.notes,inSchool:event.inSchool,supervised:false}});
  }
  case 'skip_event':return event&&event.type==='study'&&!event.supervised&&s('date')>=today?planner((b('skipped')?'Skip ':'Restore ')+event.title+' on '+s('date'),{kind:'skip-event',id:event.id,date:s('date'),skipped:b('skipped')}):null;
  case 'delete_event':return event&&event.date&&event.date>=today&&!event.managedSchedule&&!event.supervised&&!event.replacementOf&&event.slots.length===1?planner('Delete event: '+event.title+' ('+event.date+' '+timeLabel(event.slots[0]!.start)+')',{kind:'delete-event',id:event.id}):null;
  case 'create_holiday':case 'edit_holiday':
   if(!dateRange()||call.name==='edit_holiday'&&!holiday)return null;
   return planner(call.name==='edit_holiday'?'Edit dates away: '+holiday!.name:'Create dates away: '+s('title'),{kind:'save-holiday',...(call.name==='edit_holiday'?{id:holiday!.id}:{}),title:s('title'),start:s('start'),end:s('end'),category:a.category as 'holiday'|'dayoff'});
  case 'delete_holiday':return holiday?planner('Delete dates away: '+holiday.name+' ('+holiday.start+'–'+holiday.end+')',{kind:'delete-holiday',id:holiday.id}):null;
  case 'set_term':return dateRange()?planner('Change school term dates',{kind:'set-term',start:s('start'),end:s('end')}):null;
  case 'create_subject':return planner('Create subject: '+s('title'),{kind:'save-subject',title:s('title')});
  case 'create_exam':return subjectId&&timeRange()?planner('Create exam: '+s('title')+' — '+subjectName,{kind:'save-exam',title:s('title'),subjectId,date:s('date'),start:s('start'),end:s('end'),notes:s('notes')}):null;
  case 'generate_study_plan':return s('date')>=today&&s('date')<=addDays(today,90)?planner('Generate study plan for '+s('date'),{kind:'generate-study-plan',date:s('date')}):null;
  case 'set_planning_mode':return planner('Change study planning mode to '+s('mode'),{kind:'set-planning-mode',mode:a.mode as 'topics'|'subject'|'custom'|'none'});
  case 'create_flashcard_deck':return subjectId?flash('Create private deck: '+s('topic')+' — '+subjectName,{kind:'create-deck-terms',subjectId,topic:s('topic'),cards:a.cards as {front:string;back:string}[]}):null;
  case 'add_flashcards':return deck?flash('Add cards to '+short(deck.raw.topic,200),{kind:'import-terms',deckId:deck.raw.id,cards:a.cards as {front:string;back:string}[]}):null;
  case 'rename_flashcard_deck':return deck?flash('Rename deck: '+short(deck.raw.topic,200),{kind:'rename-deck',deckId:deck.raw.id,topic:s('topic')}):null;
  case 'move_flashcard_deck':return deck&&subjectId?flash('Move deck '+short(deck.raw.topic,200)+' to '+subjectName,{kind:'move-deck-subject',deckId:deck.raw.id,subjectId}):null;
  case 'set_flashcard_order':return deck?flash('Change card ordering: '+short(deck.raw.topic,200),{kind:'set-deck-order',deckId:deck.raw.id,keepOrder:b('keepOrder')}):null;
  case 'add_flashcard_section':return deck?flash('Add section to '+short(deck.raw.topic,200),{kind:'save-section',deckId:deck.raw.id,name:s('title')}):null;
  case 'add_cao_course':return cao('Add course '+s('code')+' — '+s('name'),{kind:'save',code:s('code'),name:s('name'),lastYearPoints:a.lastYearPoints as number|null,notes:s('notes')});
  case 'remove_cao_course':return course?cao('Remove CAO choice: '+course.name+' ('+course.code+')',{kind:'delete',id:course.id}):null;
  case 'move_cao_course':return course?cao('Move CAO choice '+course.name+(a.direction===-1?' up':' down'),{kind:'move',id:course.id,direction:a.direction as -1|1}):null;
  case 'favourite_cao_course':return cao((b('selected')?'Favourite ':'Unfavourite ')+s('code'),{kind:'favourite',code:s('code'),selected:b('selected')});
  default:return null;
 }
}
/** Re-resolve the call inside the existing revision-checked writer. No model-supplied snapshot. */
export function applyAssistantTool(snapshot:LegacyStudySnapshot,call:AssistantToolCall,today:string,allowCao=true):ReturnType<StudyMutation>{
 if(['events','subjects','tasks','holidays','exams','reminders'].some(key=>Object.hasOwn(snapshot,key)&&!Array.isArray(snapshot[key])))return {error:'Planner data needs recovery before assistant edits.'};
 const prepared=prepareAssistantTool(call,snapshot,today,allowCao);
 return prepared?prepared.change(snapshot):{error:'This assistant action is invalid or its target is no longer available.'};
}
