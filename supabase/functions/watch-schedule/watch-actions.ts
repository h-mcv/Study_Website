type Row = Record<string, unknown>;
const isRow = (x:unknown): x is Row => !!x && typeof x==="object"&&!Array.isArray(x);
const rows = (x:unknown):Row[] => Array.isArray(x)?x.filter(isRow):[];
export function taskCanComplete(state:Row, task:Row):boolean {
 const id=task.id;
 return typeof id==="string"&&id.length>0&&id.length<=200&&typeof task.subjectId==="string"&&task.subjectId.length>0
   &&Array.isArray(state.tasks)&&rows(state.tasks).filter(t=>t.id===id).length===1
   &&["homework","project","other"].includes(String(task.type))
   &&!rows(state.examTasks).some(t=>rows(t.milestones).some(m=>m.taskId===id));
}
export function completeTask(state:Row, id:string, subjectId:string):{state:Row;changed:boolean}|null {
 if(!Array.isArray(state.tasks)||!Array.isArray(state.subjects)||rows(state.subjects).filter(s=>s.id===subjectId).length!==1||!rows(state.subjects).some(s=>s.id===subjectId&&s.active!==false))return null;
 const matches=rows(state.tasks).filter(t=>t.id===id);
 const task=matches.length===1?matches[0]:null;
 if(!task||task.subjectId!==subjectId||!taskCanComplete(state,task))return null;
 if(task.done===true)return {state,changed:false};
 return {state:{...state,tasks:state.tasks.map(t=>t===task?{...task,done:true}:t)},changed:true};
}
// Separate from planner tasks and existing task-linked reminders. A future
// authoring UI can populate watchReminders; nothing currently creates them.
export function watchReminders(state:Row,date:string){
 const all=rows(state.watchReminders);
 return all.filter(r=>typeof r.id==="string"&&r.id.length>0&&r.id.length<=100&&all.filter(x=>x.id===r.id).length===1&&r.date===date&&r.enabled!==false&&r.dismissed!==true&&typeof r.text==="string"&&r.text.trim()&&typeof r.time==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))
 .map(r=>({id:r.id as string,text:(r.text as string).trim().slice(0,100),date,time:r.time as string,minute:Number((r.time as string).slice(0,2))*60+Number((r.time as string).slice(3,5))}))
 .sort((a,b)=>a.minute-b.minute).slice(0,20);
}
