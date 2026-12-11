import {addDays,type PlannerTask} from './planner-model.ts';

export function groupPlannerTasks(tasks:PlannerTask[],today:string){
 const end=addDays(today,7);
 const groups=[
  {id:'overdue',title:'Overdue',tasks:[] as PlannerTask[]},
  {id:'today',title:'Due today',tasks:[] as PlannerTask[]},
  {id:'week',title:'Next 7 days',tasks:[] as PlannerTask[]},
  {id:'later',title:'Later',tasks:[] as PlannerTask[]},
  {id:'undated',title:'No deadline',tasks:[] as PlannerTask[]},
  {id:'done',title:'Completed',tasks:[] as PlannerTask[]},
 ];
 for(const task of tasks){
  const index=task.done?5:!task.due?4:task.due<today?0:task.due===today?1:task.due<=end?2:3;
  groups[index]!.tasks.push(task);
 }
 for(const group of groups)group.tasks.sort((a,b)=>(a.due??'9999-12-31').localeCompare(b.due??'9999-12-31'));
 return groups;
}
