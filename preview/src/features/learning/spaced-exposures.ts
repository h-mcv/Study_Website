import {DAY} from './engine.ts';

export type SpacedExposure={at:number;session:string;id:string;eligible:boolean};
/** Replay in chronological order. Every validated exposure consumes the
 * session and resets the spacing clock, including assisted/self checks
 * and retries. A later successful restart cannot replace an earlier
 * failure. Callers must validate question/source identity before replay. */
export function spacedFirstExposures<T extends SpacedExposure>(rows:readonly T[]){
 const ordered=[...rows].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
 const accepted:T[]=[],seen=new Set<string>();
 let last:number|null=null;
 for(const row of ordered){
  if(!Number.isSafeInteger(row.at)||row.at<0||!row.session||!row.id)continue;
  const first=!seen.has(row.session),spaced=last===null||row.at-last>=DAY;
  seen.add(row.session);last=row.at;
  if(first&&spaced&&row.eligible)accepted.push(row);
 }
 return accepted;
}
