import {applyNoteCommand,plainNoteText,type NoteCommand} from '../classes/note-commands.ts';
import {applyTopicCommand,type TopicCommand} from '../classes/class-topic-commands.ts';
import {applyWordbankCommand,type WordbankCommand} from '../classes/wordbank-commands.ts';
import {applyFolderCommand,readFolders,type FolderCommand} from '../flashcards/folder-commands.ts';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readPlannerData,distinctRecords} from '../planner/backup-planner.ts';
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
 set_subject_target:{description:'Set weekly study target in minutes for subject.',fields:{subject:ref,minutes:integer(0,10080)}},
 set_subject_level:{description:'Set subject level H/O/F/common or empty.',fields:{subject:ref,level:oneOf('H','O','F','common','')}},
 set_subject_colour:{description:'Set subject colour using #RRGGBB.',fields:{subject:ref,color:v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)}},
 set_subject_exam:{description:'Set whether a subject is an exam subject.',fields:{subject:ref,examSubject:bool}},
 create_topic:{description:'Add study topic to subject.',fields:{subject:ref,title:str()}},
 rename_topic:{description:'Rename an existing topic.',fields:{topicRef:ref,title:str()}},
 set_topic_status:{description:'Set topic status learning/paused/done.',fields:{topicRef:ref,status:oneOf('learning','paused','done')}},
 set_topic_rating:{description:'Set confidence on completed topic good/ok/bad.',fields:{topicRef:ref,rating:oneOf('good','ok','bad')}},
 rate_topic_difficulty:{description:'Record student-reported difficulty easy/normal/challenging.',fields:{topicRef:ref,rating:oneOf('easy','normal','challenging')}},
 create_notebook_section:{description:'Create notebook section in subject.',fields:{subject:ref,title:str(70)}},
 rename_notebook_section:{description:'Rename an existing notebook section.',fields:{section:ref,title:str(70)}},
 create_note:{description:'Create new text note in an existing notebook section, or section empty for new subject notebook.',fields:{subject:ref,section:v=>v===''||ref(v),title:str(120),text:str(6000,true)}},
 create_notebook_board:{description:'Create blank maths or whiteboard page in existing section, or section empty for new notebook.',fields:{subject:ref,section:v=>v===''||ref(v),title:str(120),type:oneOf('maths','whiteboard')}},
 rename_note:{description:'Rename a note without editing contents.',fields:{note:ref,title:str(120)}},
 append_note_text:{description:'Append plain text to an existing plain-text document; cannot flatten rich notes.',fields:{note:ref,text:str(6000)}},
 add_vocabulary:{description:'Add one foreign-language phrase and English translation to wordbank.',fields:{subject:ref,phrase:str(500),english:str(500)}},
 add_verb:{description:'Add one foreign-language infinitive and English translation.',fields:{subject:ref,infinitive:str(160),english:str(500)}},
 add_synonyms:{description:'Add word and list of synonyms.',fields:{subject:ref,word:str(160),synonyms:v=>Array.isArray(v)&&v.length>=1&&v.length<=30&&v.every(str(160))}},
 create_flashcard_folder:{description:'Create private flashcard folder in subject.',fields:{subject:ref,title:str(120)}},
 rename_flashcard_folder:{description:'Rename a flashcard folder.',fields:{folder:ref,title:str(120)}},
 assign_flashcard_folder:{description:'Move a deck into same-subject folder; empty folder removes membership.',fields:{deck:ref,folder:v=>v===''||ref(v)}},
 delete_flashcard_deck:{description:'Delete one explicitly requested private deck and all its cards; confirmation required.',fields:{deck:ref}},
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
  decks:editableFlashcardDecks(snapshot),courses:readCourses(snapshot),
  topics:distinctRecords(snapshot.classTopics).filter(x=>typeof x.label==='string'&&typeof x.subjectId==='string'),
  sections:distinctRecords(snapshot.subjectNoteSections).filter(x=>typeof x.name==='string'&&typeof x.subjectId==='string'),
  notes:distinctRecords(snapshot.subjectNotes).filter(x=>typeof x.title==='string'&&typeof x.subjectId==='string'),folders:readFolders(snapshot)??[]};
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
  topics:pick(t.topics,20,x=>short(x.label),(x,i)=>({ref:'p'+(i+1),title:short(x.label),subject:short(t.p.subjects.find(s=>s.id===x.subjectId)?.name),status:short(x.status)})),
  sections:pick(t.sections,15,x=>short(x.name),(x,i)=>({ref:'n'+(i+1),title:short(x.name),subject:short(t.p.subjects.find(s=>s.id===x.subjectId)?.name)})),
  notes:pick(t.notes,20,x=>short(x.title),(x,i)=>({ref:'w'+(i+1),title:short(x.title),subject:short(t.p.subjects.find(s=>s.id===x.subjectId)?.name),type:short(x.type)})),
  folders:pick(t.folders,15,x=>x.name,(x,i)=>({ref:'f'+(i+1),title:short(x.name),subject:short(t.p.subjects.find(s=>s.id===x.subjectId)?.name)})),
  favourites:readFavourites(snapshot).slice(0,30),
  term:t.p.term,planningMode:t.p.planningMode??null,
  counts:{tasks:t.p.tasks.length,events:t.p.events.length,subjects:t.p.subjects.length},
 };
 const lists=[context.tasks,context.events,context.reminders,context.holidays,context.decks,context.courses,context.topics,context.sections,context.notes,context.folders,context.subjects];
 while(JSON.stringify(context).length>6000){const longest=lists.reduce((a,b)=>a.length>=b.length?a:b);if(!longest.length)break;longest.pop();}
 return context;
}
export function toolReferencesVisible(call:AssistantToolCall,context:ReturnType<typeof assistantToolContext>){
 const lists={task:context.tasks,event:context.events,reminder:context.reminders,holiday:context.holidays,deck:context.decks,course:context.courses,subject:context.subjects,topicRef:context.topics,section:context.sections,note:context.notes,folder:context.folders};
 return Object.entries(lists).every(([key,rows])=>!Object.hasOwn(call.args,key)||['subject','section','folder'].includes(key)&&call.args[key]===''||rows.some(row=>row.ref===call.args[key]));
}
function item<T>(rows:readonly T[],prefix:string,value:unknown):T|undefined{
 return typeof value==='string'&&value.startsWith(prefix)?rows[Number(value.slice(1))-1]:undefined;
}
const hiddenArgs=new Set(['task','event','reminder','holiday','deck','course','subject','topicRef','section','note','folder','direction','cards']);
const argLabels:Record<string,string>={title:'Title',notes:'Notes',category:'Type',due:'Deadline',newDue:'New deadline',minutes:'Minutes',online:'Online',important:'Important',done:'Completed',text:'Text',date:'Date',time:'Time',start:'Start',end:'End',type:'Type',days:'Repeats on',location:'Location',inSchool:'In school',supervised:'Supervised',skipped:'Skipped',mode:'Planning mode',topic:'Topic',keepOrder:'Keep card order',code:'Course code',name:'Name',lastYearPoints:'Last year’s points',selected:'Favourite',level:'Level',color:'Colour',examSubject:'Exam subject',status:'Status',rating:'Rating',phrase:'Phrase',english:'English',infinitive:'Verb',word:'Word',synonyms:'Synonyms'};
const weekdayNames=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
/** The exact values being confirmed, in words a student can check. */
export function describeAssistantTool(call:AssistantToolCall):[string,string][]{
 // A blank optional field says nothing about a new record, but on an edit it clears the old value.
 const creating=/^(create|add)_/.test(call.name);
 const rows:[string,string][]=Object.entries(call.args).filter(([key,value])=>!hiddenArgs.has(key)&&!(creating&&(value===''||value===null||Array.isArray(value)&&!value.length))).map(([key,value])=>{
  const words=key==='days'&&Array.isArray(value)?value.map(day=>weekdayNames[day as number]??'').join(', '):Array.isArray(value)?value.join(', '):typeof value==='boolean'?(value?'Yes':'No'):value===null?'':String(value);
  return [argLabels[key]??key,words||'None'];
 });
 if(Array.isArray(call.args.cards))call.args.cards.forEach((card,index)=>{if(isRecord(card))rows.push(['Card '+(index+1),String(card.front)+' — '+String(card.back)]);});
 return rows;
}
type Prepared={label:string;change:StudyMutation};
export function prepareAssistantTool(value:unknown,snapshot:LegacyStudySnapshot,today:string,allowCao=true):Prepared|null{
 const call=decodeAssistantTool(value);if(!call||!readDate(today))return null;
 const a=call.args,t=targets(snapshot);
 const s=(key:string)=>a[key] as string, n=(key:string)=>a[key] as number, b=(key:string)=>a[key] as boolean;
 const task=item(t.tasks,'t',a.task),event=item(t.events,'e',a.event),reminder=item(t.reminders,'r',a.reminder),holiday=item(t.holidays,'h',a.holiday),deck=item(t.decks,'d',a.deck),course=item(t.courses,'c',a.course);
 const topic=item(t.topics,'p',a.topicRef),section=item(t.sections,'n',a.section),note=item(t.notes,'w',a.note),folder=item(t.folders,'f',a.folder);
 const selectedSubject=item(t.subjects,'s',a.subject);
 if(Object.hasOwn(a,'subject')&&a.subject!==''&&!selectedSubject)return null;
 const subjectId=selectedSubject?.id??'';
 const subjectName=selectedSubject?.name??'No subject';
 const planner=(label:string,command:PlannerCommand):Prepared=>({label,change:current=>applyPlannerCommand(current,command)});
 const flash=(label:string,command:FlashcardCommand):Prepared=>({label,change:current=>applyFlashcardCommand(current,command)});
 const notebook=(label:string,command:NoteCommand):Prepared=>({label,change:current=>applyNoteCommand(current,command)});
 const topicAction=(label:string,command:TopicCommand):Prepared=>({label,change:current=>applyTopicCommand(current,command,today)});
 const wordbank=(label:string,command:WordbankCommand):Prepared=>({label,change:current=>applyWordbankCommand(current,command,today)});
 const folderAction=(label:string,command:FolderCommand):Prepared=>({label,change:current=>applyFolderCommand(current,command)});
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
  case 'set_subject_target':case 'set_subject_level':case 'set_subject_colour':case 'set_subject_exam':{
   const profile=t.p.subjectProfiles?.find(p=>p.id===subjectId);if(!profile)return null;
   const {id,...changes}=profile;
   if(call.name==='set_subject_target')changes.target=n('minutes');
   if(call.name==='set_subject_level')changes.level=a.level as typeof changes.level;
   if(call.name==='set_subject_colour')changes.color=s('color');
   if(call.name==='set_subject_exam')changes.examSubject=b('examSubject');
   return planner('Edit subject: '+subjectName,{kind:'edit-subject',id,changes});
  }
  case 'create_topic':return subjectId?topicAction('Create topic in '+subjectName+': '+s('title'),{kind:'add',subjectId,label:s('title')}):null;
  case 'rename_topic':case 'set_topic_status':case 'set_topic_rating':case 'rate_topic_difficulty':{
   if(!topic||typeof topic.subjectId!=='string')return null;
   const identity={subjectId:topic.subjectId,id:topic.id};
   const command:TopicCommand=call.name==='rename_topic'?{kind:'rename',...identity,label:s('title')}:call.name==='set_topic_status'?{kind:'status',...identity,status:a.status as 'learning'|'paused'|'done'}:call.name==='set_topic_rating'?{kind:'rating',...identity,rating:a.rating as 'good'|'ok'|'bad'}:{kind:'difficulty',...identity,rating:a.rating as 'easy'|'normal'|'challenging'};
   return topicAction('Update topic: '+short(topic.label,160)+' — '+short(t.p.subjects.find(x=>x.id===topic.subjectId)?.name),command);
  }
  case 'create_notebook_section':return subjectId?notebook('Create notebook section in '+subjectName,{kind:'add-section',subjectId,name:s('title')}):null;
  case 'rename_notebook_section':return section&&typeof section.subjectId==='string'&&typeof section.name==='string'?notebook('Rename notebook section: '+section.name+' — '+short(t.p.subjects.find(x=>x.id===section.subjectId)?.name),{kind:'rename-section',subjectId:section.subjectId,id:section.id,name:s('title'),expectedName:section.name}):null;
  case 'create_note':case 'create_notebook_board':{
   if(!subjectId||a.section!==''&&(!section||section.subjectId!==subjectId))return null;
   const newSection=a.section==='';
   if(newSection&&(t.sections.some(x=>x.subjectId===subjectId)||t.notes.some(x=>x.subjectId===subjectId)))return null;
   const sectionId=section?.id??crypto.randomUUID();
   const identity={subjectId,sectionId,title:s('title'),...(newSection?{defaultSectionId:sectionId}:{})};
   const command:NoteCommand=call.name==='create_note'?{kind:'add-note',...identity,text:s('text')}:{kind:'add-board',...identity,noteType:a.type as 'maths'|'whiteboard'};
   return notebook('Create page in '+subjectName+' / '+(section?short(section.name):'General'),command);
  }
  case 'rename_note':{
   if(!note||typeof note.subjectId!=='string'||typeof note.title!=='string')return null;
   return notebook('Rename notebook page: '+note.title+' — '+short(t.p.subjects.find(x=>x.id===note.subjectId)?.name),{kind:'edit-page',subjectId:note.subjectId,id:note.id,changes:{title:{expected:note.title,value:s('title')}}});
  }
  case 'append_note_text':{
   if(!note||typeof note.subjectId!=='string'||note.type!=='document'||typeof note.html!=='string')return null;
   const previous=plainNoteText(note.html);if(previous===null)return null;
   return notebook('Append text to '+short(note.title,160)+' — '+short(t.p.subjects.find(x=>x.id===note.subjectId)?.name),{kind:'edit-text',subjectId:note.subjectId,id:note.id,text:previous+(previous?'\n':'')+s('text'),expectedHtml:note.html});
  }
  case 'add_vocabulary':return subjectId?wordbank('Add vocabulary to '+subjectName,{kind:'vocab',subjectId,phrase:s('phrase'),english:s('english')}):null;
  case 'add_verb':return subjectId?wordbank('Add verb to '+subjectName,{kind:'verb',subjectId,infinitive:s('infinitive'),english:s('english')}):null;
  case 'add_synonyms':return subjectId?wordbank('Add synonyms to '+subjectName,{kind:'synonyms',subjectId,word:s('word'),synonyms:a.synonyms as string[]}):null;
  case 'create_flashcard_folder':return subjectId?folderAction('Create flashcard folder in '+subjectName,{kind:'save-folder',subjectId,name:s('title')}):null;
  case 'rename_flashcard_folder':return folder?folderAction('Rename flashcard folder: '+folder.name+' — '+short(t.p.subjects.find(x=>x.id===folder.subjectId)?.name),{kind:'save-folder',id:folder.id,subjectId:folder.subjectId,name:s('title')}):null;
  case 'assign_flashcard_folder':return deck&&(a.folder===''||folder&&folder.subjectId===deck.raw.subjectId)?folderAction('Move '+short(deck.raw.topic)+' to '+(folder?.name??'no folder'),{kind:'assign-folder',deckId:deck.raw.id,folderId:folder?.id??''}):null;
  case 'delete_flashcard_deck':return deck?flash('Delete deck '+short(deck.raw.topic,200)+' and its '+deck.cards.length+' cards — '+short(t.p.subjects.find(x=>x.id===deck.raw.subjectId)?.name),{kind:'delete-deck',deckId:deck.raw.id}):null;
  default:return null;
 }
}
/** Re-resolve the call inside the existing revision-checked writer. No model-supplied snapshot. */
export function applyAssistantTool(snapshot:LegacyStudySnapshot,call:AssistantToolCall,today:string,allowCao=true):ReturnType<StudyMutation>{
 if(['events','subjects','tasks','holidays','exams','reminders'].some(key=>Object.hasOwn(snapshot,key)&&!Array.isArray(snapshot[key])))return {error:'Planner data needs recovery before assistant edits.'};
 const prepared=prepareAssistantTool(call,snapshot,today,allowCao);
 return prepared?prepared.change(snapshot):{error:'This assistant action is invalid or its target is no longer available.'};
}
