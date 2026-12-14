import {NativeButton} from '../../ui/native-controls';
import {readDate,type PlannerTask} from './planner-model';

const shortDate=new Intl.DateTimeFormat('en-IE',{day:'numeric',month:'short',timeZone:'UTC'});
function duration(minutes:number){
 const hours=Math.floor(minutes/60),remaining=minutes%60;
 return hours?hours+'h'+(remaining?' '+remaining+'m':''):remaining+'m';
}
export function LegacyTaskRow({task,cushion,disabled,onOpen,onToggle}:{task:PlannerTask;cushion:number|undefined;disabled:boolean;onOpen:()=>void;onToggle:()=>void}){
 const date=readDate(task.due);
 const day=date?shortDate.format(new Date(date+'T00:00:00Z')):'No deadline';
 const estimate=task.minutes===null?'No estimate':duration(task.minutes);
 const pill=task.done?'good':task.type==='test'||task.minutes===null||cushion===undefined?'neutral':cushion<0?'bad':cushion<120?'warn':'good';
 const status=task.done?'Done':task.type==='test'?'Test':task.minutes===null||cushion===undefined?'No estimate':duration(Math.abs(cushion))+(cushion<0?' short':' cushion');
 const description=task.type==='test'?'Test':task.type==='project'?'Project':'Homework';
 return <div className={'task-row legacy-task-row'+(task.done?' done':'')}>
  <NativeButton type="button" className={'check'+(task.done?' done':'')} disabled={disabled} aria-label={'Mark '+task.title+(task.done?' incomplete':' complete')} onClick={onToggle}>{task.done?'✓':''}</NativeButton>
  <NativeButton type="button" className="button ghost task-main" disabled={disabled} onClick={onOpen}>
   <span className="task-name"><i className={'task-indicator '+(task.important?'important':task.type==='test'?'test':'homework')} aria-hidden="true" title={(task.important?'Important ':'')+description}/>{task.title}</span>
   <span className="task-meta">{[task.subject,day,task.type==='test'?'test':estimate].filter(Boolean).join(' · ')}</span>
  </NativeButton>
  <NativeButton type="button" className="button ghost" disabled={disabled} aria-label={'Edit '+task.title} onClick={onOpen}>Edit</NativeButton>
  <span className={'pill '+pill}>{status}</span>
 </div>;
}
