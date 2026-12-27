/** Spaced follow-up of saved mistakes. `due` and `step` are optional fields on
 * existing mistake rows; rows saved without them fall due the next day. */
import {dateKey} from './prep-model.ts';
import {addDays,readDate} from '../planner/planner-model.ts';

export const followUpDays=[1,3,7,14,30] as const;
export function followUpDue(row:{due?:unknown;at:number}):string{
 return readDate(row.due)??addDays(dateKey(new Date(row.at)),1);
}
export function followUpStep(row:{step?:unknown}):number{
 return typeof row.step==='number'&&Number.isInteger(row.step)&&row.step>=0&&row.step<followUpDays.length?row.step:0;
}
/** A mistake made again starts over: tomorrow, at the first interval. */
export function withoutSchedule(row:Readonly<Record<string,unknown>>){
 const {due:_due,step:_step,...rest}=row;void _due;void _step;
 return rest;
}
/** The next state after a retry: further apart when right, tomorrow when not. */
export function scheduleFollowUp(row:{step?:unknown},got:boolean,today:string){
 if(!got)return {step:0,due:addDays(today,followUpDays[0]),resolved:false};
 const step=followUpStep(row)+1;
 return step>=followUpDays.length?{step:followUpDays.length-1,due:today,resolved:true}:{step,due:addDays(today,followUpDays[step]!),resolved:false};
}
