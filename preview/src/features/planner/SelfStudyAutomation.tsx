import {useEffect,useState} from 'react';
import {Button} from '../../ui/controls';
import {dayLabel,timeLabel,type PlannerData} from './planner-model';
import {selfStudyFingerprint} from './self-study-automation';
import type {SavePlanner} from './PlannerWorkspace';

export function SelfStudyAutomation({data,save,refresh}:{data:PlannerData;save:SavePlanner|undefined;refresh?:()=>Promise<boolean>}){
 const [refreshing,setRefreshing]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{if(!refresh)return;const interval=window.setInterval(()=>{void refresh();},3600000);return ()=>window.clearInterval(interval);},[refresh]);
 const proposal=data.selfStudyPreview;
 if(!proposal)return null;
 return <details className="sl-card sl-disclosure"><summary>Weekly self-study automation</summary><div className="sl-stack">
 {refresh&&<div className="sl-row"><Button variant="outline" disabled={refreshing} onClick={async()=>{setRefreshing(true);try{setStatus(await refresh()?'Proposal refreshed.':'Could not refresh this revision. Reload the planner if the saved data changed.');}finally{setRefreshing(false);}}}>Refresh weekly proposal</Button>{status&&<span role="status">{status}</span>}</div>}
 <p className="sl-help">Review your weekly self-study target and proposed timetable changes. Supervised sessions, manually scheduled study and existing saved study items are never changed by this action.</p>
 {'error' in proposal?<p>{proposal.error}</p>:<>
 <p>{dayLabel(proposal.week)} · {proposal.currentMinutes} min scheduled · core {proposal.coreMinutes} min · stretch {proposal.stretchMinutes} min</p>
 <progress className="sl-progress" aria-label="Weekly self-study target" max={proposal.stretchMinutes} value={Math.min(proposal.currentMinutes,proposal.stretchMinutes)}/>
 <p className="sl-help">Proposal checked for {dayLabel(proposal.date)} from {timeLabel(proposal.cutoffMinute)}. It is refreshed hourly while this view is open.</p>
 <ul>{proposal.notes.map(note=><li key={note}>{note}</li>)}</ul>
 {proposal.futureWeeks?.map(week=><p key={week.week}>Week of {dayLabel(week.week)}: {week.currentMinutes} min already scheduled + {week.addedMinutes} min proposed (core {week.coreMinutes}, stretch {week.stretchMinutes}).</p>)}
 {proposal.pressureReasons&&proposal.pressureReasons.length>0&&<section className="sl-card sl-stack" aria-label="Study workload check-in"><h4>Study workload check-in</h4><p>Several scheduling signals suggest reviewing your workload. This does not diagnose burnout or change your schedule.</p><ul>{proposal.pressureReasons.map(reason=><li key={reason}>{reason}</li>)}</ul><p>Consider a lighter study target and adequate breaks and sleep before adding extra study.</p></section>}
 {proposal.changes.length>0&&<><h4>Proposed timetable changes</h4><ul className="planner-list">{proposal.changes.map((change,index)=><li key={index}><strong>{change.kind==='add'?'Add':change.kind==='extend'?'Extend':'Remove'} {change.subject}</strong><span>{dayLabel(change.date)} · {timeLabel(change.start)}–{timeLabel(change.end)} · {change.minutes} min {change.kind==='remove'?'removed':'added'}</span></li>)}</ul>
 {save&&<Button onClick={()=>{if(window.confirm('Apply exactly these self-study timetable changes?'))void save({kind:'apply-self-study-preview',date:proposal.date,cutoffMinute:proposal.cutoffMinute,fingerprint:selfStudyFingerprint(proposal)});}}>Apply reviewed self-study plan</Button>}
 </>}
 </>}
 </div></details>;
}
