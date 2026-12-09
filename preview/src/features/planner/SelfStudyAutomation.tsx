import {Button} from '../../ui/controls';
import {dayLabel,timeLabel,type PlannerData} from './planner-model';
import {selfStudyFingerprint} from './self-study-automation';
import type {SavePlanner} from './PlannerWorkspace';

export function SelfStudyAutomation({data,save}:{data:PlannerData;save:SavePlanner|undefined}){
 const proposal=data.selfStudyPreview;
 if(!proposal)return null;
 return <details className="sl-card sl-disclosure"><summary>Weekly self-study automation</summary><div className="sl-stack">
 <p className="sl-help">Review your weekly self-study target and proposed timetable changes. Supervised sessions, manually scheduled study and existing saved study items are never changed by this action.</p>
 {'error' in proposal?<p>{proposal.error}</p>:<>
 <p>{dayLabel(proposal.week)} · {proposal.currentMinutes} min scheduled · core {proposal.coreMinutes} min · stretch {proposal.stretchMinutes} min</p>
 <progress className="sl-progress" aria-label="Weekly self-study target" max={proposal.stretchMinutes} value={Math.min(proposal.currentMinutes,proposal.stretchMinutes)}/>
 <ul>{proposal.notes.map(note=><li key={note}>{note}</li>)}</ul>
 {proposal.changes.length>0&&<><h4>Proposed timetable changes</h4><ul className="planner-list">{proposal.changes.map((change,index)=><li key={index}><strong>{change.kind==='add'?'Add':change.kind==='extend'?'Extend':'Remove'} {change.subject}</strong><span>{dayLabel(change.date)} · {timeLabel(change.start)}–{timeLabel(change.end)} · {change.minutes} min {change.kind==='remove'?'removed':'added'}</span></li>)}</ul>
 {save&&<Button onClick={()=>{if(window.confirm('Apply exactly these self-study timetable changes?'))void save({kind:'apply-self-study-preview',date:proposal.date,cutoffMinute:proposal.cutoffMinute,fingerprint:selfStudyFingerprint(proposal)});}}>Apply reviewed self-study plan</Button>}
 </>}
 </>}
 </div></details>;
}
