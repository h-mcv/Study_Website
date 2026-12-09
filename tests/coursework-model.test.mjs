import test from 'node:test';
import assert from 'node:assert/strict';
import {applyCourseworkCommand,readCoursework} from '../preview/src/features/assessments/coursework-model.ts';
const base={settings:{},subjects:[{id:'p',name:'Physics',taxonomyId:'physics'},{id:'m',name:'Maths'}],tasks:[{id:'unrelated',title:'Keep',type:'project',subjectId:'p'}],extra:{keep:true}};
test('coursework create, edit, completion and linked milestones preserve legacy structure',()=>{
 const created=applyCourseworkCommand(base,{kind:'save',subjectId:'p',title:'Investigation',dueDate:'2027-01-15',notes:'Draft'}).snapshot;
 const id=created.examTasks[0].id;
 assert.equal(created.examTasks[0].type,'ongoing');
 const added=applyCourseworkCommand(created,{kind:'add-milestone',id,label:'Collect data',dueDate:'2027-01-05'}).snapshot;
 const m=added.examTasks[0].milestones[0],task=added.tasks[1];
 assert.equal(m.taskId,task.id);assert.equal(task.minutes,45);assert.equal(task.title,'Investigation: Collect data');
 assert.equal(readCoursework(added)[0].milestones[0].label,'Collect data');
 const done=applyCourseworkCommand(added,{kind:'complete-milestone',id,milestoneId:m.id,done:true}).snapshot;
 assert.equal(done.tasks[1].done,true);assert.equal(done.examTasks[0].milestones[0].done,true);
 const edited=applyCourseworkCommand(done,{kind:'save',id,subjectId:'p',title:'Investigation revised',dueDate:'2027-01-16',notes:'New'}).snapshot;
 assert.deepEqual(edited.examTasks[0].milestones,done.examTasks[0].milestones);
 assert.deepEqual(edited.tasks,done.tasks);
 assert.ok('error' in applyCourseworkCommand(edited,{kind:'save',id,subjectId:'m',title:'Wrong',dueDate:'',notes:''}));
 const completed=applyCourseworkCommand(edited,{kind:'complete',id,done:true}).snapshot;
 assert.equal(completed.examTasks[0].done,true);
 const removed=applyCourseworkCommand(completed,{kind:'delete-milestone',id,milestoneId:m.id}).snapshot;
 assert.deepEqual(removed.tasks,base.tasks);assert.deepEqual(removed.examTasks[0].milestones,[]);
 assert.deepEqual(applyCourseworkCommand(completed,{kind:'delete',id}).snapshot,{...base,examTasks:[]});
 assert.deepEqual(base.tasks,[{id:'unrelated',title:'Keep',type:'project',subjectId:'p'}]);
});
test('ambiguous and malformed links reject completion or deletion without changing data',()=>{
 const milestone={id:'m',label:'Draft',taskId:'linked',done:false},course={id:'c',subjectId:'p',title:'Project',milestones:[milestone]},task={id:'linked',subjectId:'p',type:'project',done:false};
 const valid={...base,examTasks:[course],tasks:[...base.tasks,task]};
 const command={kind:'delete-milestone',id:'c',milestoneId:'m'};
 for(const candidate of [{...valid,tasks:[task,task]},{...valid,tasks:[]},{...valid,tasks:[{...task,subjectId:'m'}]},{...valid,examTasks:[course,{...course,id:'c2'}]},{...valid,examTasks:[{...course,milestones:[milestone,milestone]}]},{...valid,examTasks:[{...course,milestones:{}}]}]){
  assert.ok('error' in applyCourseworkCommand(candidate,command));
  assert.ok('error' in applyCourseworkCommand(candidate,{kind:'delete',id:'c'}));
 }
 assert.ok('error' in applyCourseworkCommand(valid,{kind:'add-milestone',id:'c',label:'Draft',dueDate:'2027-02-31'}));
 assert.equal(valid.tasks.length,2);
});
