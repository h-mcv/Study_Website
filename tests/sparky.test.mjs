import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSparkyRequest, decodeSparkyAnswer, sparkyContext, sparkyTaskCommand, sparkyCompletionCommand, sparkyRescheduleCommand, localStudyDate } from '../preview/src/features/assistant/sparky-model.ts';
import { applyPlannerCommand } from '../preview/src/features/planner/planner-commands.ts';

const today='2026-12-08';
const snapshot={settings:{name:'PRIVATE PROFILE',termStart:'2026-09-01',termEnd:'2026-12-20'},
 subjects:[{id:'secret-subject-id',name:'Maths'}],
 tasks:[{id:'secret-task-id',title:'Algebra questions',subjectId:'secret-subject-id',due:'2026-12-10',type:'homework',minutes:30,details:'PRIVATE TASK NOTES',done:false},{id:'completed',title:'Finished homework',done:true}],
 events:[{id:'secret-event-id',name:'Maths class',type:'class',date:today,teacher:'PRIVATE TEACHER',details:'PRIVATE EVENT NOTES',slots:[{id:'secret-slot-id',start:'09:00',end:'10:00',days:[1]}]}],
 exams:[{id:'secret-exam-id',name:'Winter exams',sittings:[{id:'secret-sitting-id',subjectId:'secret-subject-id',date:'2026-12-14',time:'09:00',notes:'PRIVATE EXAM NOTES'}]}],
 flashcardDecks:[{id:'secret-deck',topic:'PRIVATE DECK'}]};
const task={kind:'create-task',title:'Finish chapter 2',category:'homework',subject:'Maths',due:'2026-12-11',minutes:25,notes:'Questions 1–3',online:false};

test('Sparky planner projection only includes bounded relevant fields',()=>{
 const context=sparkyContext(snapshot,today);
 assert.deepEqual(context.subjects,['Maths']);
 assert.equal(context.openTaskCount,1);
 assert.equal(context.tasks[0].title,'Algebra questions');
 assert.equal(context.exams[0].subject,'Maths');
 assert.equal(context.timetable.length,3);
 assert.equal(context.timetable[0].events[0].title,'Maths class');
 assert.doesNotMatch(JSON.stringify(context),/PRIVATE|secret-|Finished homework/);
 const large={...snapshot,tasks:Array.from({length:35},(_,i)=>({id:String(i),title:'Task '+i,due:today,done:false}))};
 assert.equal(sparkyContext(large,today).tasks.length,20);
 assert.equal(sparkyContext(large,today).openTaskCount,35);
 assert.equal(localStudyDate(new Date(2026,11,8)),today);
});
test('Sparky shares no planner context by default and excludes formerly grounded replies after opt-out',()=>{
 const history=[{question:'General',answer:{reply:'Study tips',proposal:null}},{question:'What is next?',answer:{reply:'Private upcoming task',proposal:null},sharedContext:true}];
 const general=buildSparkyRequest('Hello',today,history);
 assert.equal(JSON.parse(general.text).studyContext,undefined);
 assert.deepEqual(JSON.parse(general.text).recent,[{question:'General',reply:'Study tips'}]);
 assert.match(general.system,/read-only/);
 const contextual=buildSparkyRequest('What is due?',today,history,sparkyContext(snapshot,today),true);
 assert.equal(JSON.parse(contextual.text).recent.length,2);
 assert.equal(JSON.parse(contextual.text).studyContext.openTaskCount,1);
 assert.match(contextual.system,/confirmation is mandatory/);
 assert.throws(()=>buildSparkyRequest('x'.repeat(5001),today,[]));
});
test('Sparky only accepts a typed new-task proposal and resolves an exact existing subject',()=>{
 assert.deepEqual(decodeSparkyAnswer({reply:'Ready to review',proposal:task}),{reply:'Ready to review',proposal:task});
 for(const proposal of [{...task,kind:'delete-deck'},{...task,category:'test'},{...task,due:'2026-02-31'},{...task,minutes:-1},{...task,online:'true'}])assert.equal(decodeSparkyAnswer({reply:'Bad proposal',proposal}),undefined);
 const command=sparkyTaskCommand(task,snapshot);
 assert.equal(command.kind,'save-task');assert.equal(command.subjectId,'secret-subject-id');
 assert.equal(command.id,undefined);
 assert.equal(sparkyTaskCommand({...task,subject:'Invented subject'},snapshot),null);
 assert.equal(sparkyTaskCommand(task,{...snapshot,subjects:[...snapshot.subjects,{id:'different',name:'MATHS'}]}),null);
 const result=applyPlannerCommand(snapshot,command);
 assert.ok('snapshot' in result);
 assert.equal(result.snapshot.tasks.length,snapshot.tasks.length+1);
 assert.equal(result.snapshot.tasks.at(-1).title,task.title);
 assert.deepEqual(result.snapshot.tasks.slice(0,-1),snapshot.tasks);
 assert.deepEqual(result.snapshot.flashcardDecks,snapshot.flashcardDecks);
 assert.deepEqual(result.snapshot.settings,snapshot.settings);
});

test('Sparky completion resolves exactly one open homework or project and preserves all other data',()=>{
 const proposal={kind:'complete-task',title:'Algebra questions',subject:'Maths',due:'2026-12-10'};
 const answer=decodeSparkyAnswer({reply:'Review completion',proposal:{...proposal,id:'untrusted-id'}});
 assert.deepEqual(answer.proposal,proposal);
 const command=sparkyCompletionCommand(proposal,snapshot);
 assert.deepEqual(command,{kind:'complete-task',id:'secret-task-id',done:true});
 const result=applyPlannerCommand(snapshot,command);
 assert.ok('snapshot' in result);
 assert.deepEqual(result.snapshot,{...snapshot,tasks:[{...snapshot.tasks[0],done:true},snapshot.tasks[1]]});
 assert.equal(sparkyCompletionCommand(proposal,result.snapshot),null);
 assert.equal(sparkyCompletionCommand({...proposal,title:'Algebra'},snapshot),null);
 assert.equal(sparkyCompletionCommand({...proposal,subject:'Other'},snapshot),null);
 assert.equal(sparkyCompletionCommand({...proposal,due:null},snapshot),null);
 assert.equal(sparkyCompletionCommand(proposal,{...snapshot,tasks:[...snapshot.tasks,{...snapshot.tasks[0],id:'duplicate-title'}]}),null);
 assert.equal(sparkyCompletionCommand(proposal,{...snapshot,tasks:[{...snapshot.tasks[0],type:'test'}]}),null);
 assert.equal(decodeSparkyAnswer({reply:'Bad',proposal:{...proposal,due:'2026-02-31'}}),undefined);
 assert.match(buildSparkyRequest('Complete it',today,[],undefined,true).system,/Do not propose completing existing tasks/);
 assert.match(buildSparkyRequest('Complete it',today,[],sparkyContext(snapshot,today),true).system,/propose completion of exactly one task/);
});

test('Sparky reschedules a uniquely matched open task without rewriting other fields',()=>{
 const proposal={kind:'reschedule-task',title:'Algebra questions',subject:'Maths',due:'2026-12-10',newDue:'2026-12-15'};
 const withExtras={...snapshot,tasks:[{...snapshot.tasks[0],custom:{keep:true},online:true},snapshot.tasks[1]]};
 const decoded=decodeSparkyAnswer({reply:'Review deadline',proposal:{...proposal,id:'untrusted-id'}});
 assert.deepEqual(decoded.proposal,proposal);
 const command=sparkyRescheduleCommand(proposal,withExtras);
 assert.deepEqual(command,{kind:'reschedule-task',id:'secret-task-id',due:'2026-12-15'});
 const result=applyPlannerCommand(withExtras,command);
 assert.ok('snapshot' in result);
 assert.deepEqual(result.snapshot,{...withExtras,tasks:[{...withExtras.tasks[0],due:'2026-12-15'},withExtras.tasks[1]]});
 assert.equal(sparkyRescheduleCommand(proposal,result.snapshot),null);
 assert.equal(sparkyRescheduleCommand(proposal,{...withExtras,tasks:[{...withExtras.tasks[0],done:true}]}),null);
 assert.equal(sparkyRescheduleCommand(proposal,{...withExtras,tasks:[...withExtras.tasks,{...withExtras.tasks[0],id:'another'}]}),null);
 for(const newDue of ['2026-12-10','2026-02-31',null])assert.equal(decodeSparkyAnswer({reply:'Bad',proposal:{...proposal,newDue}}),undefined);
 for(const old of [{...withExtras.tasks[0],done:true},{...withExtras.tasks[0],type:'test'}])assert.ok('error' in applyPlannerCommand({...withExtras,tasks:[old]},command));
 assert.match(buildSparkyRequest('Change deadline',today,[],sparkyContext(snapshot,today),true).system,/propose reschedule-task/);
 assert.match(buildSparkyRequest('Change deadline',today,[],undefined,true).system,/Do not propose deadline changes/);
});
